import { Injectable } from '@nestjs/common';
import { DomainError } from '@deliup/domain';
import { uuidv7 } from '@deliup/utils';
import { PrismaService } from '../../infrastructure/prisma.service';
import { IdentityService } from '../identity/identity.service';
import { OrderingService } from '../ordering/ordering.service';

@Injectable()
export class DeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: IdentityService,
    private readonly ordering: OrderingService,
  ) {}

  async profile(userId: string) {
    const profile = await this.prisma.db.courierProfile.findUnique({ where: { userId } });
    return {
      userId,
      phone: profile?.phone ?? null,
      vehicleType: profile?.vehicleType ?? null,
      isAvailable: profile?.isAvailable ?? false,
    };
  }

  async updateProfile(userId: string, input: { phone?: string; vehicleType?: string; available?: boolean }) {
    await this.prisma.db.courierProfile.upsert({
      where: { userId },
      update: {
        phone: input.phone,
        vehicleType: input.vehicleType,
        isAvailable: input.available,
      },
      create: {
        userId,
        phone: input.phone,
        vehicleType: input.vehicleType,
        isAvailable: input.available ?? false,
      },
    });
    return this.profile(userId);
  }

  async listForCourier(userId: string, scope?: string) {
    const deliveries = await this.prisma.db.delivery.findMany({
      where: {
        courierUserId: userId,
        status:
          scope === 'assigned'
            ? { in: ['ASSIGNED'] }
            : scope === 'active'
              ? { in: ['ACCEPTED', 'PICKED_UP'] }
              : { not: 'DECLINED' },
      },
      include: { order: { include: { restaurant: true } }, courier: true },
      orderBy: { createdAt: 'desc' },
    });
    return { items: deliveries.map((delivery) => this.present(delivery)) };
  }

  async history(userId: string) {
    const deliveries = await this.prisma.db.delivery.findMany({
      where: { courierUserId: userId, status: { in: ['DELIVERED', 'FAILED', 'DECLINED'] } },
      include: { order: { include: { restaurant: true } }, courier: true },
      orderBy: { updatedAt: 'desc' },
    });
    return { items: deliveries.map((delivery) => this.present(delivery)) };
  }

  async offers(userId: string) {
    return this.listForCourier(userId, 'assigned');
  }

  async getOne(userId: string, id: string) {
    const delivery = await this.owned(userId, id);
    return this.present(delivery);
  }

  async accept(userId: string, id: string) {
    const delivery = await this.owned(userId, id);
    if (delivery.status !== 'ASSIGNED') throw new DomainError('ORDER_INVALID_TRANSITION', 'Oferta indisponível.');
    await this.prisma.db.delivery.update({
      where: { id },
      data: { status: 'ACCEPTED', acceptedAt: new Date() },
    });
  }

  async decline(userId: string, id: string) {
    await this.owned(userId, id);
    await this.prisma.db.delivery.update({
      where: { id },
      data: { status: 'DECLINED', courierUserId: null },
    });
  }

  async pickup(userId: string, id: string) {
    const delivery = await this.owned(userId, id);
    const order = await this.loadOrder(delivery.orderId);
    await this.ordering.transition(order, 'OUT_FOR_DELIVERY', 'courier', userId);
    await this.prisma.db.delivery.update({
      where: { id },
      data: { status: 'PICKED_UP', pickedUpAt: new Date() },
    });
  }

  async deliver(userId: string, id: string) {
    const delivery = await this.owned(userId, id);
    const order = await this.loadOrder(delivery.orderId);
    await this.ordering.transition(order, 'DELIVERED', 'courier', userId);
    await this.prisma.db.delivery.update({
      where: { id },
      data: { status: 'DELIVERED', deliveredAt: new Date() },
    });
  }

  async fail(userId: string, id: string, reason: string) {
    const delivery = await this.owned(userId, id);
    const order = await this.loadOrder(delivery.orderId);
    await this.ordering.transition(order, 'DELIVERY_FAILED', 'courier', userId, reason);
    await this.prisma.db.delivery.update({
      where: { id },
      data: { status: 'FAILED', failedAt: new Date(), failureReason: reason },
    });
  }

  async merchantList(userId: string, restaurantId?: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'deliveries.assign');
    const deliveries = await this.prisma.db.delivery.findMany({
      where: { order: { restaurantId: restaurant.id } },
      include: { order: { include: { restaurant: true } }, courier: true },
      orderBy: { createdAt: 'desc' },
    });
    const covered = new Set(deliveries.map((delivery) => delivery.orderId));
    const waiting = await this.prisma.db.order.findMany({
      where: {
        restaurantId: restaurant.id,
        fulfillmentMode: 'DELIVERY',
        fulfillmentStatus: { in: ['READY', 'DELIVERY_FAILED'] },
        ...(covered.size > 0 ? { id: { notIn: [...covered] } } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    const pickup = `${restaurant.street}, ${restaurant.number} - ${restaurant.city}`;
    return {
      items: [
        ...waiting.map((order) => ({
          id: order.id,
          restaurantName: restaurant.name,
          status: 'UNASSIGNED',
          pickupAddress: pickup,
          dropoffAddress: `${order.snapshotStreet}, ${order.snapshotNumber} - ${order.snapshotCity}`,
          customerPhone: null,
          courierName: null,
          failureReason: null,
        })),
        ...deliveries.map((delivery) => this.present(delivery)),
      ],
    };
  }

  async assign(userId: string, restaurantId: string | undefined, deliveryOrOrderId: string, courierId: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'deliveries.assign');
    const byUser = await this.prisma.db.membership.findFirst({
      where: { userId: courierId, tenantId: restaurant.tenantId, role: 'COURIER', status: 'ACTIVE' },
    });
    const courierMembership =
      byUser ??
      (await this.prisma.db.membership.findFirst({
        where: { id: courierId, tenantId: restaurant.tenantId, role: 'COURIER', status: 'ACTIVE' },
      }));
    if (!courierMembership) throw new DomainError('NOT_FOUND', 'Entregador não encontrado nesta loja.');
    const courierUserId = courierMembership.userId;
    const existing = await this.prisma.db.delivery.findFirst({
      where: { OR: [{ id: deliveryOrOrderId }, { orderId: deliveryOrOrderId }], order: { restaurantId: restaurant.id } },
      include: { order: true },
    });
    const orderId = existing?.orderId ?? deliveryOrOrderId;
    const order = await this.prisma.db.order.findFirst({ where: { id: orderId, restaurantId: restaurant.id } });
    if (!order || order.fulfillmentMode !== 'DELIVERY') throw new DomainError('NOT_FOUND', 'Entrega não encontrada.');
    if (order.fulfillmentStatus !== 'READY' && order.fulfillmentStatus !== 'DELIVERY_FAILED') {
      throw new DomainError('ORDER_INVALID_TRANSITION', 'O pedido ainda não está pronto para entrega.');
    }
    if (existing) {
      await this.prisma.db.delivery.update({
        where: { id: existing.id },
        data: { courierUserId, status: 'ASSIGNED', assignedAt: new Date(), failureReason: null },
      });
    } else {
      await this.prisma.db.delivery.create({
        data: { id: uuidv7(), orderId: order.id, courierUserId, status: 'ASSIGNED', assignedAt: new Date() },
      });
    }
    await this.prisma.db.outboxMessage.create({
      data: {
        id: uuidv7(),
        tenantId: restaurant.tenantId,
        type: 'delivery.assigned',
        payload: {
          eventId: uuidv7(),
          type: 'delivery.assigned',
          occurredAt: new Date().toISOString(),
          tenantId: restaurant.tenantId,
          version: 1,
          data: { orderId: order.id, restaurantId: restaurant.id, customerId: order.customerId, courierUserId, fulfillmentStatus: order.fulfillmentStatus, paymentStatus: order.paymentStatus },
        },
      },
    });
  }

  private async owned(userId: string, id: string) {
    const delivery = await this.prisma.db.delivery.findFirst({
      where: { id, courierUserId: userId },
      include: { order: { include: { restaurant: true } }, courier: true },
    });
    if (!delivery) throw new DomainError('NOT_FOUND', 'Entrega não encontrada.');
    return delivery;
  }

  private async loadOrder(orderId: string) {
    const order = await this.prisma.db.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        restaurant: true,
        customer: true,
        history: true,
        payment: true,
        review: true,
        redemption: true,
        delivery: { include: { courier: { include: { courierProfile: true } } } },
      },
    });
    if (!order) throw new DomainError('NOT_FOUND', 'Pedido não encontrado.');
    return order;
  }

  private present(delivery: {
    id: string;
    status: string;
    failureReason: string | null;
    order: {
      snapshotStreet: string;
      snapshotNumber: string;
      snapshotCity: string;
      customerId: string;
      restaurant: { name: string; street: string; number: string; city: string; phone: string | null };
    };
    courier: { name: string } | null;
  }) {
    return {
      id: delivery.id,
      restaurantName: delivery.order.restaurant.name,
      status: delivery.status,
      pickupAddress: `${delivery.order.restaurant.street}, ${delivery.order.restaurant.number} - ${delivery.order.restaurant.city}`,
      dropoffAddress: `${delivery.order.snapshotStreet}, ${delivery.order.snapshotNumber} - ${delivery.order.snapshotCity}`,
      customerPhone: null,
      courierName: delivery.courier?.name ?? null,
      failureReason: delivery.failureReason,
    };
  }
}
