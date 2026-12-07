import { Inject, Injectable } from '@nestjs/common';
import type { AppEnv } from '@deliup/config';
import type { FulfillmentStatus, OrderFulfillmentMode, PaymentStatus } from '@deliup/contracts';
import { Prisma } from '@deliup/database';
import {
  DomainError,
  actorForMembership,
  assertCouponApplicable,
  assertTransition,
  isRestaurantOpen,
  matchDeliveryZone,
  quotePrice,
  refundStatusForCancellation,
  timestampFieldForStatus,
  validateModifierSelection,
  type OrderActor,
} from '@deliup/domain';
import { sha256, stableStringify, uuidv7 } from '@deliup/utils';
import { ENV } from '../../env.token';
import { PrismaService } from '../../infrastructure/prisma.service';
import { IdentityService } from '../identity/identity.service';

interface IncomingItem {
  productId: string;
  quantity: number;
  note?: string | null;
  modifiers?: Array<{ groupId?: string; optionId: string; quantity?: number }>;
}

interface QuoteBody {
  restaurantId?: string;
  fulfillment?: string;
  fulfillmentMode?: string;
  addressId?: string | null;
  couponCode?: string | null;
  items?: IncomingItem[];
}

@Injectable()
export class OrderingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: IdentityService,
    @Inject(ENV) private readonly env: AppEnv,
  ) {}

  async getCart(userId: string) {
    const cart = await this.prisma.db.cart.findUnique({
      where: { userId },
      include: { items: { include: { options: true } }, coupon: true, restaurant: true },
    });
    if (!cart) return { restaurantId: null, items: [] };
    return {
      id: cart.id,
      restaurantId: cart.restaurantId,
      restaurantName: cart.restaurant.name,
      couponCode: cart.coupon?.code ?? null,
      items: cart.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        quantity: item.quantity,
        note: item.note,
        modifiers: item.options.map((option) => ({ optionId: option.modifierOptionId, quantity: option.quantity })),
      })),
    };
  }

  async clearCart(userId: string) {
    await this.prisma.db.cart.deleteMany({ where: { userId } });
  }

  async addItem(userId: string, input: { restaurantId: string; item: IncomingItem; replaceCart?: boolean }) {
    const restaurant = await this.prisma.db.restaurant.findUnique({ where: { id: input.restaurantId } });
    if (!restaurant || restaurant.status !== 'ACTIVE') throw new DomainError('NOT_FOUND', 'Restaurante não encontrado.');
    const existing = await this.prisma.db.cart.findUnique({ where: { userId } });
    if (existing && existing.restaurantId !== restaurant.id && !input.replaceCart) {
      throw new DomainError('CART_RESTAURANT_CONFLICT', 'O carrinho já contém outro restaurante.');
    }
    await this.priceLines(restaurant.id, [input.item]);
    await this.prisma.db.$transaction(async (tx) => {
      if (existing && existing.restaurantId !== restaurant.id) {
        await tx.cartItem.deleteMany({ where: { cartId: existing.id } });
      }
      const cart = existing
        ? await tx.cart.update({
            where: { id: existing.id },
            data: { restaurantId: restaurant.id, tenantId: restaurant.tenantId, couponId: existing.restaurantId === restaurant.id ? existing.couponId : null },
          })
        : await tx.cart.create({
            data: { id: uuidv7(), userId, restaurantId: restaurant.id, tenantId: restaurant.tenantId },
          });
      const item = await tx.cartItem.create({
        data: {
          id: uuidv7(),
          cartId: cart.id,
          productId: input.item.productId,
          quantity: input.item.quantity,
          note: input.item.note,
        },
      });
      if (input.item.modifiers?.length) {
        await tx.cartItemOption.createMany({
          data: input.item.modifiers.map((modifier) => ({
            id: uuidv7(),
            cartItemId: item.id,
            modifierOptionId: modifier.optionId,
            quantity: modifier.quantity ?? 1,
          })),
        });
      }
    });
    return this.getCart(userId);
  }

  async updateItem(userId: string, itemId: string, quantity: number) {
    const item = await this.ownItem(userId, itemId);
    if (quantity < 1) {
      await this.prisma.db.cartItem.delete({ where: { id: item.id } });
      return this.getCart(userId);
    }
    await this.prisma.db.cartItem.update({ where: { id: item.id }, data: { quantity } });
    return this.getCart(userId);
  }

  async removeItem(userId: string, itemId: string) {
    const item = await this.ownItem(userId, itemId);
    await this.prisma.db.cartItem.delete({ where: { id: item.id } });
  }

  async setCoupon(userId: string, code: string | null) {
    const cart = await this.prisma.db.cart.findUnique({ where: { userId } });
    if (!cart) throw new DomainError('NOT_FOUND', 'Carrinho vazio.');
    if (!code) {
      await this.prisma.db.cart.update({ where: { id: cart.id }, data: { couponId: null } });
      return;
    }
    const coupon = await this.prisma.db.coupon.findFirst({
      where: { restaurantId: cart.restaurantId, code: code.trim().toUpperCase(), deletedAt: null },
    });
    if (!coupon) throw new DomainError('COUPON_INVALID', 'Cupom inválido.');
    await this.prisma.db.cart.update({ where: { id: cart.id }, data: { couponId: coupon.id } });
  }

  async merge(userId: string, input: { restaurantId: string; items: IncomingItem[] }) {
    await this.clearCart(userId);
    for (const item of input.items) {
      await this.addItem(userId, { restaurantId: input.restaurantId, item, replaceCart: false });
    }
    return this.getCart(userId);
  }

  async quote(userId: string, body: QuoteBody) {
    const built = await this.buildQuote(userId, body, false);
    return {
      subtotalCents: built.quote.subtotalCents,
      discountCents: built.quote.discountCents,
      deliveryFeeCents: built.quote.deliveryFeeCents,
      platformFeeCents: built.quote.platformFeeCents,
      totalCents: built.quote.totalCents,
      minimumMet: built.minimumMet,
      unavailableReason: built.unavailableReason,
    };
  }

  async place(
    userId: string,
    body: QuoteBody & { payment?: { method?: string; outcome?: string }; paymentMethod?: string },
    idempotencyKey: string | undefined,
  ): Promise<{ status: number; body: unknown }> {
    if (!idempotencyKey) throw new DomainError('IDEMPOTENCY_KEY_REQUIRED', 'Informe Idempotency-Key.');
    const requestHash = sha256(stableStringify(body));
    const path = '/api/v1/orders';
    const existing = await this.prisma.db.idempotencyRecord.findUnique({
      where: { userId_key_method_path: { userId, key: idempotencyKey, method: 'POST', path } },
    });
    if (existing?.responseBody) {
      if (existing.requestHash !== requestHash) throw new DomainError('IDEMPOTENCY_CONFLICT', 'A chave já foi usada com outro corpo.');
      return { status: existing.responseStatus ?? 200, body: existing.responseBody };
    }
    const user = await this.prisma.db.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== 'ACTIVE' || !user.emailVerifiedAt) {
      throw new DomainError('EMAIL_UNVERIFIED', 'Confirme o e-mail antes de finalizar o pedido.');
    }
    const outcome = (body.payment?.outcome ?? 'APPROVED').toUpperCase();
    if (!['APPROVED', 'DECLINED', 'PENDING'].includes(outcome)) {
      throw new DomainError('VALIDATION', 'Resultado de pagamento inválido.');
    }
    if (this.env.PAYMENTS_MODE !== 'simulated') {
      throw new DomainError('VALIDATION', 'Pagamento real ainda não está habilitado.');
    }
    try {
      const result = await this.prisma.db.$transaction(async (tx) => {
        const again = await tx.idempotencyRecord.findUnique({
          where: { userId_key_method_path: { userId, key: idempotencyKey, method: 'POST', path } },
        });
        if (again?.responseBody) {
          return { status: again.responseStatus ?? 200, body: again.responseBody };
        }
        const built = await this.buildQuote(userId, body, true, tx);
        if (built.unavailableReason || !built.minimumMet) {
          throw new DomainError('CHECKOUT_REJECTED', built.unavailableReason ?? 'Pedido abaixo do mínimo.');
        }
        if (outcome === 'DECLINED') {
          await tx.checkoutAttempt.create({
            data: {
              id: uuidv7(),
              userId,
              restaurantId: built.restaurant.id,
              reason: 'PAYMENT_DECLINED',
              amounts: {
                subtotalCents: built.quote.subtotalCents,
                totalCents: built.quote.totalCents,
              },
            },
          });
          const response = { order: null, payment: { status: 'declined' } };
          await tx.idempotencyRecord.create({
            data: {
              id: uuidv7(),
              userId,
              key: idempotencyKey,
              method: 'POST',
              path,
              requestHash,
              responseStatus: 402,
              responseBody: response,
              expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          });
          return { status: 402, body: response };
        }
        const orderId = uuidv7();
        const fulfillmentStatus: FulfillmentStatus = outcome === 'PENDING' ? 'CREATED' : 'AWAITING_CONFIRMATION';
        const paymentStatus: PaymentStatus = outcome === 'PENDING' ? 'PENDING' : 'APPROVED';
        const address = built.address;
        await tx.order.create({
          data: {
            id: orderId,
            customerId: userId,
            restaurantId: built.restaurant.id,
            tenantId: built.restaurant.tenantId,
            fulfillmentStatus,
            paymentStatus,
            fulfillmentMode: built.quote.fulfillmentMode,
            subtotalCents: built.quote.subtotalCents,
            discountCents: built.quote.discountCents,
            deliveryFeeCents: built.quote.deliveryFeeCents,
            platformFeeCents: built.quote.platformFeeCents,
            totalCents: built.quote.totalCents,
            estimatedMinutes: built.etaMinutes,
            couponId: built.coupon?.id,
            couponCode: built.coupon?.code,
            customerNote: null,
            idempotencyKey,
            snapshotStreet: address.street,
            snapshotNumber: address.number,
            snapshotComplement: address.complement,
            snapshotNeighborhood: address.neighborhood,
            snapshotCity: address.city,
            snapshotState: address.state,
            snapshotPostalCode: address.postalCode,
            snapshotReference: address.reference,
            awaitingConfirmationAt: fulfillmentStatus === 'AWAITING_CONFIRMATION' ? new Date() : null,
            items: {
              create: built.quote.lines.map((line) => ({
                id: uuidv7(),
                productId: line.productId,
                name: line.name,
                priceCents: line.unitCents,
                quantity: line.quantity,
                lineTotalCents: line.lineTotalCents,
                note: line.note,
                options: {
                  create: line.options.map((option) => ({
                    id: uuidv7(),
                    groupName: option.groupName,
                    optionName: option.name,
                    priceDeltaCents: option.priceDeltaCents,
                    quantity: option.quantity,
                  })),
                },
              })),
            },
            history: {
              create: {
                id: uuidv7(),
                fromStatus: null,
                toStatus: fulfillmentStatus,
                actorId: userId,
                actorRole: 'customer',
              },
            },
            payment: {
              create: {
                id: uuidv7(),
                provider: 'SIMULATED',
                status: paymentStatus,
                amountCents: built.quote.totalCents,
                idempotencyKey,
                approvedAt: paymentStatus === 'APPROVED' ? new Date() : null,
              },
            },
          },
        });
        if (built.coupon && built.quote.discountCents > 0) {
          await tx.$queryRaw`SELECT id FROM "Coupon" WHERE id = ${built.coupon.id}::uuid FOR UPDATE`;
          const count = await tx.couponRedemption.count({ where: { couponId: built.coupon.id } });
          if (built.coupon.maxRedemptions !== null && count >= built.coupon.maxRedemptions) {
            throw new DomainError('COUPON_EXHAUSTED', 'Cupom esgotado.');
          }
          await tx.couponRedemption.create({
            data: {
              id: uuidv7(),
              couponId: built.coupon.id,
              orderId,
              userId,
              amountCents: built.quote.discountCents,
            },
          });
        }
        if (fulfillmentStatus === 'AWAITING_CONFIRMATION') {
          await this.enqueue(tx, built.restaurant.tenantId, 'order.created', {
            orderId,
            restaurantId: built.restaurant.id,
            customerId: userId,
            fulfillmentStatus,
            paymentStatus,
          });
          await this.enqueue(tx, built.restaurant.tenantId, 'payment.approved', {
            orderId,
            restaurantId: built.restaurant.id,
            customerId: userId,
            fulfillmentStatus,
            paymentStatus,
          });
        } else {
          await this.enqueue(tx, built.restaurant.tenantId, 'payment.pending', {
            orderId,
            restaurantId: built.restaurant.id,
            customerId: userId,
            fulfillmentStatus,
            paymentStatus,
          });
        }
        await tx.cart.deleteMany({ where: { userId } });
        const response = {
          order: { id: orderId },
          payment: { status: paymentStatus === 'APPROVED' ? 'approved' : 'processing' },
        };
        await tx.idempotencyRecord.create({
          data: {
            id: uuidv7(),
            userId,
            key: idempotencyKey,
            method: 'POST',
            path,
            requestHash,
            responseStatus: 201,
            responseBody: response,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
        return { status: 201, body: response };
      });
      return result;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const replay = await this.prisma.db.idempotencyRecord.findUnique({
          where: { userId_key_method_path: { userId, key: idempotencyKey, method: 'POST', path } },
        });
        if (replay?.responseBody && replay.requestHash === requestHash) {
          return { status: replay.responseStatus ?? 200, body: replay.responseBody };
        }
        throw new DomainError('IDEMPOTENCY_CONFLICT', 'Pedido duplicado.');
      }
      throw error;
    }
  }

  async resolveSimulated(userId: string, orderId: string, outcome: string) {
    if (this.env.PAYMENTS_MODE !== 'simulated') throw new DomainError('FORBIDDEN', 'Indisponível.');
    const order = await this.ownOrder(userId, orderId);
    if (order.paymentStatus !== 'PENDING' || order.fulfillmentStatus !== 'CREATED') {
      throw new DomainError('ORDER_INVALID_TRANSITION', 'Pagamento já resolvido.');
    }
    const approved = outcome.toUpperCase() === 'APPROVED';
    await this.prisma.db.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: approved
          ? { fulfillmentStatus: 'AWAITING_CONFIRMATION', paymentStatus: 'APPROVED', awaitingConfirmationAt: new Date() }
          : { paymentStatus: 'DECLINED' },
      });
      await tx.payment.update({
        where: { orderId: order.id },
        data: { status: approved ? 'APPROVED' : 'DECLINED', approvedAt: approved ? new Date() : null },
      });
      if (!approved && order.couponId) {
        await tx.couponRedemption.deleteMany({ where: { orderId: order.id } });
      }
      await this.enqueue(tx, order.tenantId, approved ? 'order.created' : 'payment.declined', {
        orderId: order.id,
        restaurantId: order.restaurantId,
        customerId: userId,
        fulfillmentStatus: approved ? 'AWAITING_CONFIRMATION' : order.fulfillmentStatus,
        paymentStatus: approved ? 'APPROVED' : 'DECLINED',
      });
    });
  }

  async listCustomer(userId: string) {
    const orders = await this.prisma.db.order.findMany({
      where: { customerId: userId },
      include: this.orderInclude(),
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { items: orders.map((order) => this.present(order)), nextCursor: null };
  }

  async getCustomer(userId: string, orderId: string) {
    return this.present(await this.ownOrder(userId, orderId));
  }

  async cancelCustomer(userId: string, orderId: string, reason?: string) {
    const order = await this.ownOrder(userId, orderId);
    await this.transition(order, 'CANCELLED', 'customer', userId, reason ?? 'CUSTOMER');
  }

  async merchantOrders(userId: string, restaurantId: string | undefined, scope?: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'orders.read');
    const done = ['DELIVERED', 'REJECTED', 'CANCELLED', 'DELIVERY_FAILED'] as FulfillmentStatus[];
    const orders = await this.prisma.db.order.findMany({
      where: {
        restaurantId: restaurant.id,
        paymentStatus: 'APPROVED',
        fulfillmentStatus: scope === 'done' ? { in: done } : { notIn: ['CREATED', ...(scope === 'active' ? done : [])] },
      },
      include: this.orderInclude(),
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { items: orders.map((order) => this.present(order)), nextCursor: null };
  }

  async merchantStatus(
    userId: string,
    restaurantId: string | undefined,
    orderId: string,
    status: string,
    reason?: string,
    prepMinutes?: number,
  ) {
    const { restaurant, membership } = await this.identity.restaurantFromHeader(userId, restaurantId, 'orders.read');
    const order = await this.prisma.db.order.findFirst({
      where: { id: orderId, restaurantId: restaurant.id },
      include: this.orderInclude(),
    });
    if (!order) throw new DomainError('NOT_FOUND', 'Pedido não encontrado.');
    const target = status.toUpperCase() as FulfillmentStatus;
    const actor = actorForMembership(membership.role);
    const mapped = target === 'REJECTED' && order.fulfillmentStatus !== 'AWAITING_CONFIRMATION' ? 'CANCELLED' : target;
    if (prepMinutes && prepMinutes > 0) {
      await this.prisma.db.order.update({ where: { id: order.id }, data: { estimatedMinutes: prepMinutes } });
    }
    await this.transition(order, mapped, actor, userId, reason);
  }

  async reorder(userId: string, orderId: string) {
    const order = await this.ownOrder(userId, orderId);
    if (order.fulfillmentStatus !== 'DELIVERED') {
      throw new DomainError('ORDER_INVALID_TRANSITION', 'Só pedidos entregues podem ser repetidos.');
    }
    await this.clearCart(userId);
    for (const item of order.items) {
      await this.addItem(userId, {
        restaurantId: order.restaurantId,
        item: { productId: item.productId, quantity: item.quantity, note: item.note ?? undefined },
      });
    }
    return this.getCart(userId);
  }

  async listAll(restaurantId?: string) {
    const orders = await this.prisma.db.order.findMany({
      where: restaurantId ? { restaurantId } : {},
      include: this.orderInclude(),
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { items: orders.map((order) => this.present(order)), nextCursor: null };
  }

  async transition(
    order: OrderWithRelations,
    to: FulfillmentStatus,
    actor: OrderActor,
    actorId: string | null,
    reason?: string,
  ) {
    assertTransition({
      from: order.fulfillmentStatus,
      to,
      actor,
      fulfillmentMode: order.fulfillmentMode,
    });
    const refund = to === 'CANCELLED' ? refundStatusForCancellation(order.fulfillmentStatus, order.paymentStatus) : null;
    const stamp = timestampFieldForStatus(to);
    const updated = await this.prisma.db.order.updateMany({
      where: { id: order.id, version: order.version, fulfillmentStatus: order.fulfillmentStatus },
      data: {
        fulfillmentStatus: to,
        version: { increment: 1 },
        paymentStatus: ledgerPayment(refund),
        cancelReason: to === 'CANCELLED' ? (reason ?? 'CANCELLED') : undefined,
        rejectReason: to === 'REJECTED' ? (reason ?? 'REJECTED') : undefined,
        ...(stamp ? { [stamp]: new Date() } : {}),
      },
    });
    if (updated.count !== 1) throw new DomainError('ORDER_CONFLICT', 'O pedido foi atualizado por outra operação.');
    await this.prisma.db.$transaction(async (tx) => {
      await tx.orderStatusHistory.create({
        data: {
          id: uuidv7(),
          orderId: order.id,
          fromStatus: order.fulfillmentStatus,
          toStatus: to,
          actorId,
          actorRole: actor,
          reason,
        },
      });
      if (refund && order.payment) {
        const nextPayment = ledgerPayment(refund);
        if (nextPayment) {
          await tx.payment.update({ where: { id: order.payment.id }, data: { status: nextPayment } });
        }
      }
      if ((to === 'CANCELLED' || to === 'REJECTED') && order.redemption) {
        await tx.couponRedemption.delete({ where: { id: order.redemption.id } });
      }
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId,
          tenantId: order.tenantId,
          action: 'order.status_changed',
          entityType: 'Order',
          entityId: order.id,
          metadata: { from: order.fulfillmentStatus, to, reason: reason ?? null },
        },
      });
      const event = eventFor(to);
      if (event) {
        await this.enqueue(tx, order.tenantId, event, {
          orderId: order.id,
          restaurantId: order.restaurantId,
          customerId: order.customerId,
          fulfillmentStatus: to,
          paymentStatus: refund ?? order.paymentStatus,
        });
      }
    });
  }

  async expirePendingPayments() {
    const limit = new Date(Date.now() - this.env.PAYMENT_PENDING_TIMEOUT_MINUTES * 60 * 1000);
    const stale = await this.prisma.db.order.findMany({
      where: { fulfillmentStatus: 'CREATED', paymentStatus: 'PENDING', createdAt: { lt: limit } },
      include: this.orderInclude(),
    });
    for (const order of stale) {
      await this.transition(order, 'CANCELLED', 'system', null, 'PAYMENT_TIMEOUT');
    }
    return stale.length;
  }

  private async buildQuote(userId: string, body: QuoteBody, strict: boolean, tx?: Prisma.TransactionClient) {
    const db = tx ?? this.prisma.db;
    const mode = normalizeMode(body.fulfillment ?? body.fulfillmentMode);
    let items = body.items;
    let restaurantId = body.restaurantId;
    if (!items?.length) {
      const cart = await db.cart.findUnique({
        where: { userId },
        include: { items: { include: { options: true } }, coupon: true },
      });
      if (!cart || cart.items.length === 0) throw new DomainError('CART_EMPTY', 'Carrinho vazio.');
      restaurantId = cart.restaurantId;
      items = cart.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        note: item.note,
        modifiers: item.options.map((option) => ({ optionId: option.modifierOptionId, quantity: option.quantity })),
      }));
      body.couponCode = body.couponCode ?? cart.coupon?.code ?? null;
      body.addressId = body.addressId ?? cart.addressId;
    }
    if (!restaurantId) throw new DomainError('VALIDATION', 'Restaurante obrigatório.');
    const restaurant = await db.restaurant.findUnique({
      where: { id: restaurantId },
      include: { schedules: true, specialDays: true, zones: true, plan: true },
    });
    if (!restaurant || restaurant.status !== 'ACTIVE') throw new DomainError('NOT_FOUND', 'Restaurante não encontrado.');
    if (restaurant.fulfillmentMode !== 'BOTH' && restaurant.fulfillmentMode !== mode) {
      throw new DomainError('FULFILLMENT_UNAVAILABLE', 'Modalidade indisponível.');
    }
    const open = isRestaurantOpen({
      now: new Date(),
      timeZone: restaurant.timezone,
      status: restaurant.status,
      isManuallyClosed: restaurant.isManuallyClosed,
      intervals: restaurant.schedules,
      specialDays: restaurant.specialDays.map((day) => ({
        date: day.date.toISOString().slice(0, 10),
        closed: day.closed,
        openTime: day.openTime,
        closeTime: day.closeTime,
      })),
    });
    const priced = await this.priceLines(restaurant.id, items, db);
    let deliveryFee = 0;
    let eta = restaurant.prepTimeMinutes;
    let address = {
      street: restaurant.street,
      number: restaurant.number,
      complement: restaurant.complement,
      neighborhood: restaurant.neighborhood,
      city: restaurant.city,
      state: restaurant.state,
      postalCode: restaurant.postalCode,
      reference: null as string | null,
    };
    let unavailable: string | null = open ? null : 'Restaurante fechado.';
    if (mode === 'DELIVERY') {
      if (!body.addressId) {
        unavailable = unavailable ?? 'Endereço obrigatório.';
      } else {
        const saved = await db.address.findFirst({ where: { id: body.addressId, userId, deletedAt: null } });
        if (!saved) throw new DomainError('NOT_FOUND', 'Endereço não encontrado.');
        address = saved;
        try {
          const zone = matchDeliveryZone(saved.postalCode, restaurant.zones);
          deliveryFee = zone.feeCents;
          eta += zone.etaMinutes;
        } catch (error) {
          if (strict) throw error;
          unavailable = error instanceof DomainError ? error.message : 'Entrega indisponível.';
        }
      }
    }
    let coupon: Awaited<ReturnType<typeof db.coupon.findFirst>> = null;
    if (body.couponCode) {
      coupon = await db.coupon.findFirst({
        where: { restaurantId: restaurant.id, code: body.couponCode.trim().toUpperCase(), deletedAt: null },
      });
      if (!coupon) {
        if (strict) throw new DomainError('COUPON_INVALID', 'Cupom inválido.');
        unavailable = unavailable ?? 'Cupom inválido.';
      }
    }
    const subtotal = priced.reduce((sum, line) => sum + (line.basePriceCents + line.options.reduce((s, option) => s + option.priceDeltaCents * option.quantity, 0)) * line.quantity, 0);
    if (coupon && strict) {
      const [redeemedCount, customerRedemptions] = await Promise.all([
        db.couponRedemption.count({ where: { couponId: coupon.id } }),
        db.couponRedemption.count({ where: { couponId: coupon.id, userId } }),
      ]);
      assertCouponApplicable(
        {
          active: coupon.active,
          startsAt: coupon.startsAt,
          endsAt: coupon.endsAt,
          maxRedemptions: coupon.maxRedemptions,
          redeemedCount,
          maxPerCustomer: coupon.maxPerCustomer,
          customerRedemptions,
          minSubtotalCents: coupon.minSubtotalCents,
          restaurantId: coupon.restaurantId,
        },
        { now: new Date(), restaurantId: restaurant.id, subtotalCents: subtotal },
      );
    }
    const quote = quotePrice({
      lines: priced,
      coupon: coupon ? { type: coupon.type, percentBps: coupon.percentBps, amountCents: coupon.amountCents } : null,
      deliveryFeeCents: deliveryFee,
      takeRateBps: restaurant.plan?.takeRateBps ?? 0,
      fulfillmentMode: mode,
    });
    const minimumMet = quote.subtotalCents >= restaurant.minOrderCents && !unavailable;
    return {
      restaurant,
      quote,
      coupon,
      address,
      etaMinutes: eta,
      minimumMet: quote.subtotalCents >= restaurant.minOrderCents && !unavailable,
      unavailableReason: unavailable ?? (quote.subtotalCents < restaurant.minOrderCents ? 'Pedido abaixo do mínimo.' : null),
    };
  }

  private async priceLines(restaurantId: string, items: IncomingItem[], db: Prisma.TransactionClient | PrismaService['db'] = this.prisma.db) {
    const products = await db.product.findMany({
      where: { restaurantId, id: { in: items.map((item) => item.productId) }, deletedAt: null, active: true },
      include: { groups: { include: { options: true } } },
    });
    return items.map((item) => {
      const product = products.find((candidate) => candidate.id === item.productId);
      if (!product) throw new DomainError('PRODUCT_UNAVAILABLE', 'Produto indisponível.');
      const resolved = validateModifierSelection(
        product.groups.map((group) => ({
          id: group.id,
          name: group.name,
          minSelect: group.minSelect,
          maxSelect: group.maxSelect,
          required: group.required,
          options: group.options.map((option) => ({
            id: option.id,
            name: option.name,
            priceDeltaCents: option.priceDeltaCents,
            active: option.active,
            maxQuantity: option.maxQuantity,
          })),
        })),
        (item.modifiers ?? []).map((modifier) => ({ optionId: modifier.optionId, quantity: modifier.quantity ?? 1 })),
      );
      return {
        productId: product.id,
        name: product.name,
        basePriceCents: product.priceCents,
        quantity: item.quantity,
        note: item.note,
        options: resolved,
      };
    });
  }

  private async ownItem(userId: string, itemId: string) {
    const item = await this.prisma.db.cartItem.findFirst({ where: { id: itemId, cart: { userId } } });
    if (!item) throw new DomainError('NOT_FOUND', 'Item não encontrado.');
    return item;
  }

  private async ownOrder(userId: string, orderId: string) {
    const order = await this.prisma.db.order.findFirst({
      where: { id: orderId, customerId: userId },
      include: this.orderInclude(),
    });
    if (!order) throw new DomainError('NOT_FOUND', 'Pedido não encontrado.');
    return order;
  }

  private orderInclude() {
    return {
      items: true,
      restaurant: true,
      customer: true,
      history: { orderBy: { createdAt: 'asc' as const } },
      payment: true,
      review: true,
      redemption: true,
      delivery: { include: { courier: { include: { courierProfile: true } } } },
    };
  }

  present(order: OrderWithRelations) {
    return {
      id: order.id,
      number: order.id.slice(0, 8),
      restaurantId: order.restaurantId,
      restaurantName: order.restaurant.name,
      customerName: order.customer.name,
      createdAt: order.createdAt.toISOString(),
      status: order.fulfillmentStatus,
      paymentStatus: order.paymentStatus,
      fulfillment: order.fulfillmentMode === 'PICKUP' ? 'pickup' as const : 'delivery' as const,
      items: order.items.map((item) => ({
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        totalCents: item.lineTotalCents,
      })),
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      deliveryFeeCents: order.deliveryFeeCents,
      totalCents: order.totalCents,
      addressLine: `${order.snapshotStreet}, ${order.snapshotNumber} - ${order.snapshotNeighborhood}, ${order.snapshotCity}`,
      supportPhone: order.restaurant.phone,
      canReview: order.fulfillmentStatus === 'DELIVERED' && !order.review,
      canReorder: order.fulfillmentStatus === 'DELIVERED',
      courier: order.delivery?.courier
        ? { name: order.delivery.courier.name, phone: order.delivery.courier.courierProfile?.phone ?? null }
        : null,
      timeline: order.history.map((event) => ({
        id: event.id,
        status: event.toStatus,
        occurredAt: event.createdAt.toISOString(),
        note: event.reason,
      })),
    };
  }

  private async enqueue(
    tx: Prisma.TransactionClient,
    tenantId: string,
    type: string,
    data: Record<string, unknown>,
  ) {
    await tx.outboxMessage.create({
      data: {
        id: uuidv7(),
        type,
        tenantId,
        payload: {
          eventId: uuidv7(),
          type,
          occurredAt: new Date().toISOString(),
          tenantId,
          version: 1,
          data,
        } as Prisma.InputJsonValue,
      },
    });
  }
}

function ledgerPayment(
  status: string | null | undefined,
): 'PENDING' | 'APPROVED' | 'DECLINED' | 'REFUNDED' | 'REFUND_PENDING' | undefined {
  if (!status) return undefined;
  const upper = status.toUpperCase();
  if (upper === 'PENDING' || upper === 'APPROVED' || upper === 'DECLINED' || upper === 'REFUNDED' || upper === 'REFUND_PENDING') {
    return upper;
  }
  if (upper === 'PROCESSING' || upper === 'FAILED') return 'PENDING';
  return undefined;
}

function normalizeMode(value?: string): OrderFulfillmentMode {
  const mode = (value ?? 'DELIVERY').toUpperCase();
  if (mode === 'PICKUP') return 'PICKUP';
  if (mode === 'DELIVERY') return 'DELIVERY';
  throw new DomainError('VALIDATION', 'Modalidade inválida.');
}

function eventFor(status: FulfillmentStatus): string | null {
  const map: Partial<Record<FulfillmentStatus, string>> = {
    CONFIRMED: 'order.confirmed',
    REJECTED: 'order.rejected',
    PREPARING: 'order.preparing',
    READY: 'order.ready',
    OUT_FOR_DELIVERY: 'order.out_for_delivery',
    DELIVERED: 'order.delivered',
    CANCELLED: 'order.cancelled',
    DELIVERY_FAILED: 'order.delivery_failed',
  };
  return map[status] ?? null;
}

type OrderWithRelations = Prisma.OrderGetPayload<{
  include: {
    items: true;
    restaurant: true;
    customer: true;
    history: true;
    payment: true;
    review: true;
    redemption: true;
    delivery: { include: { courier: { include: { courierProfile: true } } } };
  };
}>;
