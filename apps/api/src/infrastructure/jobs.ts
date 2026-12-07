import { Emitter } from '@socket.io/redis-emitter';
import { orderRoom, restaurantRoom, userRoom } from '@deliup/contracts';
import type { PrismaClient } from '@deliup/database';
import { uuidv7 } from '@deliup/utils';
import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';

interface EventPayload {
  eventId: string;
  type: string;
  occurredAt: string;
  tenantId: string | null;
  version: number;
  data: {
    orderId?: string;
    restaurantId?: string;
    customerId?: string;
    courierUserId?: string | null;
    fulfillmentStatus?: string;
  };
}

const TITLES: Record<string, string> = {
  'order.created': 'Pedido recebido',
  'order.confirmed': 'Pedido confirmado',
  'order.rejected': 'Pedido recusado',
  'order.preparing': 'Pedido em preparo',
  'order.ready': 'Pedido pronto',
  'order.out_for_delivery': 'Pedido saiu para entrega',
  'order.delivered': 'Pedido entregue',
  'order.cancelled': 'Pedido cancelado',
  'order.delivery_failed': 'Falha na entrega',
  'delivery.assigned': 'Entrega atribuída',
  'payment.approved': 'Pagamento aprovado',
  'payment.declined': 'Pagamento recusado',
  'payment.pending': 'Pagamento pendente',
};

export function createQueue(redisUrl: string): Queue {
  return new Queue('outbox', { connection: new Redis(redisUrl, { maxRetriesPerRequest: null }) });
}

export async function publishPendingOutbox(prisma: PrismaClient, queue: Queue): Promise<number> {
  const pending = await prisma.outboxMessage.findMany({
    where: { publishedAt: null, failedAt: null },
    orderBy: { occurredAt: 'asc' },
    take: 50,
  });
  let published = 0;
  for (const message of pending) {
    const claimed = await prisma.outboxMessage.updateMany({
      where: { id: message.id, publishedAt: null },
      data: { publishedAt: new Date(), attempts: { increment: 1 } },
    });
    if (claimed.count !== 1) continue;
    await queue.add('dispatch', { id: message.id }, { jobId: message.id, attempts: 5, backoff: { type: 'exponential', delay: 1000 }, removeOnComplete: 1000 });
    published += 1;
  }
  return published;
}

export async function dispatchOutboxMessage(prisma: PrismaClient, redisUrl: string, messageId: string): Promise<void> {
  const message = await prisma.outboxMessage.findUnique({ where: { id: messageId } });
  if (!message) return;
  const payload = message.payload as unknown as EventPayload;
  const data = payload.data ?? {};
  const recipients = new Set<string>();
  if (data.customerId) recipients.add(data.customerId);
  if (data.courierUserId) recipients.add(data.courierUserId);
  if (data.restaurantId && (payload.type === 'order.created' || payload.type.startsWith('order.'))) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: data.restaurantId },
      include: { tenant: { include: { memberships: true } } },
    });
    for (const membership of restaurant?.tenant.memberships ?? []) {
      if (membership.status === 'ACTIVE' && (membership.role === 'OWNER' || membership.role === 'MANAGER' || membership.role === 'OPERATOR')) {
        recipients.add(membership.userId);
      }
    }
  }
  const title = TITLES[payload.type] ?? 'Atualização do pedido';
  for (const userId of recipients) {
    await prisma.notification.create({
      data: {
        id: uuidv7(),
        userId,
        tenantId: payload.tenantId,
        eventId: payload.eventId,
        channel: 'IN_APP',
        type: payload.type,
        title,
        body: title,
        payload: payload as object,
      },
    }).catch(() => undefined);
  }
  const emitter = new Emitter(new Redis(redisUrl));
  const event = { id: payload.eventId, orderId: data.orderId, type: payload.type, status: data.fulfillmentStatus };
  if (data.orderId) emitter.to(orderRoom(data.orderId)).emit('order.event', event);
  if (data.restaurantId) {
    emitter.to(restaurantRoom(data.restaurantId)).emit('order.event', event);
  }
  for (const userId of recipients) emitter.to(userRoom(userId)).emit('order.event', event);
}

export function startOutboxWorker(prisma: PrismaClient, redisUrl: string): Worker {
  return new Worker(
    'outbox',
    async (job) => {
      const data = job.data as { id: string };
      await dispatchOutboxMessage(prisma, redisUrl, data.id);
    },
    { connection: new Redis(redisUrl, { maxRetriesPerRequest: null }) },
  );
}
