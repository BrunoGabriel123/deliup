import { Injectable } from '@nestjs/common';
import { computeOverview, DomainError } from '@deliup/domain';
import { uuidv7 } from '@deliup/utils';
import { PrismaService } from '../../infrastructure/prisma.service';
import { IdentityService } from '../identity/identity.service';

@Injectable()
export class PlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: IdentityService,
  ) {}

  async overview(userId: string, restaurantId: string | undefined, from: string, to: string) {
    const { restaurant } = await this.identity.restaurantFromHeader(userId, restaurantId, 'analytics.read');
    const range = dayRange(from, to, restaurant.timezone);
    const orders = await this.prisma.db.order.findMany({
      where: { restaurantId: restaurant.id, createdAt: { gte: range.start, lte: range.end } },
      include: { items: true },
    });
    const reviews = await this.prisma.db.review.findMany({
      where: { restaurantId: restaurant.id, createdAt: { gte: range.start, lte: range.end } },
    });
    const computed = computeOverview(
      orders.map((order) => ({
        id: order.id,
        customerId: order.customerId,
        totalCents: order.totalCents,
        fulfillmentStatus: order.fulfillmentStatus,
        paymentStatus: order.paymentStatus,
        cancelReason: order.cancelReason,
        awaitingConfirmationAt: order.awaitingConfirmationAt,
        confirmedAt: order.confirmedAt,
        preparingAt: order.preparingAt,
        readyAt: order.readyAt,
        outForDeliveryAt: order.outForDeliveryAt,
        deliveredAt: order.deliveredAt,
        items: order.items.map((item) => ({ name: item.name, quantity: item.quantity })),
        couponCode: order.couponCode,
      })),
      reviews.map((review) => ({ rating: review.rating, visible: review.status === 'VISIBLE' })),
    );
    const inProgress = orders.filter((order) =>
      ['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY'].includes(order.fulfillmentStatus),
    ).length;
    const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: restaurant.timezone });
    const ordersToday = orders.filter(
      (order) => order.createdAt.toLocaleDateString('en-CA', { timeZone: restaurant.timezone }) === todayKey && order.paymentStatus === 'APPROVED',
    ).length;
    const byDay = new Map<string, number>();
    for (const order of orders) {
      if (order.paymentStatus !== 'APPROVED' || order.fulfillmentStatus === 'CANCELLED' || order.fulfillmentStatus === 'REJECTED') continue;
      const key = order.createdAt.toLocaleDateString('en-CA', { timeZone: restaurant.timezone });
      byDay.set(key, (byDay.get(key) ?? 0) + order.totalCents);
    }
    return {
      grossRevenueCents: computed.grossRevenueCents,
      ordersToday,
      ordersInProgress: inProgress,
      averageTicketCents: computed.averageTicketCents,
      cancellations: computed.cancelledCount,
      averagePrepMinutes: computed.averagePreparationMs === null ? null : Math.round(computed.averagePreparationMs / 60000),
      alerts: [] as Array<{ id: string; message: string }>,
      series: [...byDay.entries()].map(([date, valueCents]) => ({ date, valueCents })),
      topProducts: computed.topProducts.map((product) => ({ productId: product.name, name: product.name, quantity: product.quantity })),
    };
  }

  async adminMetrics() {
    const [restaurants, activeRestaurants, users, orders, revenue, cancellations] = await Promise.all([
      this.prisma.db.restaurant.count(),
      this.prisma.db.restaurant.count({ where: { status: 'ACTIVE' } }),
      this.prisma.db.user.count({ where: { status: { not: 'DELETED' } } }),
      this.prisma.db.order.count({ where: { paymentStatus: 'APPROVED' } }),
      this.prisma.db.order.aggregate({
        where: { paymentStatus: 'APPROVED', fulfillmentStatus: { notIn: ['CANCELLED', 'REJECTED'] } },
        _sum: { totalCents: true },
      }),
      this.prisma.db.order.count({
        where: { fulfillmentStatus: 'CANCELLED', cancelReason: { notIn: ['PAYMENT_TIMEOUT', 'PAYMENT_DECLINED'] } },
      }),
    ]);
    return {
      restaurants,
      activeRestaurants,
      users,
      orders,
      grossRevenueCents: revenue._sum.totalCents ?? 0,
      cancellations,
      growthPercent: null,
    };
  }

  async adminRestaurants() {
    const items = await this.prisma.db.restaurant.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
    return {
      items: items.map((restaurant) => ({
        id: restaurant.id,
        name: restaurant.name,
        slug: restaurant.slug,
        status: restaurant.status.toLowerCase(),
      })),
      nextCursor: null,
    };
  }

  async setRestaurantStatus(actorId: string, restaurantId: string, status: string, ip?: string) {
    const restaurant = await this.prisma.db.restaurant.findUnique({ where: { id: restaurantId } });
    if (!restaurant) throw new DomainError('NOT_FOUND', 'Restaurante não encontrado.');
    const normalized = status.toLowerCase();
    const next =
      normalized === 'active'
        ? 'ACTIVE'
        : normalized === 'suspended'
          ? 'SUSPENDED'
          : normalized === 'rejected'
            ? 'REJECTED'
            : null;
    if (!next) throw new DomainError('VALIDATION', 'Status inválido.');
    await this.prisma.db.restaurant.update({
      where: { id: restaurantId },
      data: {
        status: next,
        approvedAt: next === 'ACTIVE' ? new Date() : restaurant.approvedAt,
        suspendedAt: next === 'SUSPENDED' ? new Date() : null,
      },
    });
    await this.prisma.db.auditLog.create({
      data: {
        id: uuidv7(),
        actorId,
        tenantId: restaurant.tenantId,
        action: 'restaurant.status_changed',
        entityType: 'Restaurant',
        entityId: restaurantId,
        metadata: { from: restaurant.status, to: next },
        ip,
      },
    });
  }

  async adminUsers() {
    const users = await this.prisma.db.user.findMany({
      where: { status: { not: 'DELETED' } },
      include: { memberships: true },
      take: 100,
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        roles: [
          ...(user.isPlatformAdmin ? ['admin'] : []),
          ...user.memberships.map((membership) => membership.role.toLowerCase()),
        ],
        status: user.status === 'SUSPENDED' ? 'suspended' : user.status === 'ACTIVE' ? 'active' : user.status.toLowerCase(),
      })),
      nextCursor: null,
    };
  }

  async setUserStatus(actorId: string, userId: string, status: string, ip?: string) {
    const user = await this.prisma.db.user.findUnique({ where: { id: userId } });
    if (!user || user.isPlatformAdmin) throw new DomainError('NOT_FOUND', 'Usuário não encontrado.');
    const next = status.toLowerCase() === 'suspended' ? 'SUSPENDED' : 'ACTIVE';
    await this.prisma.db.user.update({ where: { id: userId }, data: { status: next } });
    await this.prisma.db.auditLog.create({
      data: {
        id: uuidv7(),
        actorId,
        action: 'user.status_changed',
        entityType: 'User',
        entityId: userId,
        metadata: { to: next },
        ip,
      },
    });
  }

  async audit(tenantId?: string): Promise<{
    items: Array<{ id: string; occurredAt: string; actorName: string; action: string; before: null; after: unknown }>;
    nextCursor: null;
  }> {
    const logs = await this.prisma.db.auditLog.findMany({
      where: tenantId ? { tenantId } : {},
      include: { actor: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return {
      items: logs.map((log) => ({
        id: log.id,
        occurredAt: log.createdAt.toISOString(),
        actorName: log.actor?.name ?? 'sistema',
        action: log.action,
        before: null,
        after: log.metadata as unknown,
      })),
      nextCursor: null,
    };
  }

  async plans() {
    const items = await this.prisma.db.platformPlan.findMany({ where: { active: true } });
    return {
      items: items.map((plan) => ({
        id: plan.id,
        code: plan.code,
        name: plan.name,
        monthlyPriceCents: plan.monthlyPriceCents,
        takeRateBps: plan.takeRateBps,
      })),
    };
  }

  async myReviews(userId: string) {
    const items = await this.prisma.db.review.findMany({
      where: { customerId: userId },
      include: { order: { include: { restaurant: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: items.map((review) => ({
        id: review.id,
        orderId: review.orderId,
        restaurantName: review.order.restaurant.name,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt.toISOString(),
      })),
    };
  }

  async review(userId: string, orderId: string, rating: number, comment?: string) {
    const order = await this.prisma.db.order.findFirst({ where: { id: orderId, customerId: userId } });
    if (!order || order.fulfillmentStatus !== 'DELIVERED') {
      throw new DomainError('REVIEW_NOT_ALLOWED', 'Só pedidos entregues podem ser avaliados.');
    }
    await this.prisma.db.$transaction(async (tx) => {
      await tx.review.create({
        data: {
          id: uuidv7(),
          orderId,
          restaurantId: order.restaurantId,
          customerId: userId,
          rating,
          comment: comment?.trim() ?? '',
        },
      });
      await tx.restaurant.update({
        where: { id: order.restaurantId },
        data: { ratingSum: { increment: rating }, ratingCount: { increment: 1 } },
      });
    });
  }

  async hideReview(reviewId: string, hide: boolean) {
    const review = await this.prisma.db.review.findUnique({ where: { id: reviewId } });
    if (!review) throw new DomainError('NOT_FOUND', 'Avaliação não encontrada.');
    const next = hide ? 'HIDDEN' : 'VISIBLE';
    if (review.status === next) return;
    const delta = next === 'HIDDEN' ? -1 : 1;
    await this.prisma.db.$transaction([
      this.prisma.db.review.update({ where: { id: reviewId }, data: { status: next } }),
      this.prisma.db.restaurant.update({
        where: { id: review.restaurantId },
        data: {
          ratingSum: { increment: delta * review.rating },
          ratingCount: { increment: delta },
        },
      }),
    ]);
  }

  async notifications(userId: string) {
    const items = await this.prisma.db.notification.findMany({
      where: { userId, channel: 'IN_APP' },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return {
      items: items.map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        body: item.body,
        readAt: item.readAt?.toISOString() ?? null,
        createdAt: item.createdAt.toISOString(),
      })),
    };
  }

  async markRead(userId: string, id: string) {
    await this.prisma.db.notification.updateMany({
      where: { id, userId },
      data: { readAt: new Date() },
    });
  }
}

function dayRange(from: string, to: string, timeZone: string) {
  const start = zonedStart(from, timeZone);
  const end = zonedStart(to, timeZone);
  end.setUTCDate(end.getUTCDate() + 1);
  end.setUTCMilliseconds(end.getUTCMilliseconds() - 1);
  return { start, end };
}

function zonedStart(isoDate: string, timeZone: string): Date {
  const utcGuess = new Date(`${isoDate}T00:00:00.000Z`);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const parts = Object.fromEntries(formatter.formatToParts(utcGuess).map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  const offset = asUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offset);
}
