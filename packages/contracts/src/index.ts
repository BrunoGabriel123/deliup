export const FULFILLMENT_STATUSES = [
  'CREATED',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'REJECTED',
  'CANCELLED',
  'DELIVERY_FAILED',
] as const;

export type FulfillmentStatus = (typeof FULFILLMENT_STATUSES)[number];

export const PAYMENT_STATUSES = [
  'PENDING',
  'APPROVED',
  'DECLINED',
  'REFUND_PENDING',
  'REFUNDED',
] as const;

export type PaymentStatus =
  | (typeof PAYMENT_STATUSES)[number]
  | 'approved'
  | 'declined'
  | 'processing'
  | 'pending'
  | 'failed';

export const SIMULATED_OUTCOMES = ['APPROVED', 'DECLINED', 'PENDING'] as const;
export type SimulatedOutcome = (typeof SIMULATED_OUTCOMES)[number];

export const FULFILLMENT_MODES = ['DELIVERY', 'PICKUP', 'BOTH'] as const;
export type FulfillmentMode = (typeof FULFILLMENT_MODES)[number];

export const ORDER_FULFILLMENT_MODES = ['DELIVERY', 'PICKUP'] as const;
export type OrderFulfillmentMode = (typeof ORDER_FULFILLMENT_MODES)[number];

export const MEMBERSHIP_ROLES = ['OWNER', 'MANAGER', 'OPERATOR', 'COURIER'] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const PERMISSIONS = [
  'orders.read',
  'orders.confirm',
  'orders.reject',
  'orders.prepare',
  'orders.ready',
  'orders.cancel',
  'orders.cancel_early',
  'catalog.write',
  'restaurant.settings',
  'team.manage',
  'coupons.write',
  'analytics.read',
  'deliveries.assign',
  'deliveries.self',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const DOMAIN_EVENTS = [
  'order.created',
  'order.confirmed',
  'order.rejected',
  'order.preparing',
  'order.ready',
  'order.out_for_delivery',
  'order.delivered',
  'order.cancelled',
  'order.delivery_failed',
  'delivery.assigned',
  'payment.approved',
  'payment.declined',
  'payment.pending',
] as const;

export type DomainEventType = (typeof DOMAIN_EVENTS)[number];

export const EVENT_VERSION = 1;

export interface DomainEvent<TData = Record<string, unknown>> {
  eventId: string;
  type: DomainEventType;
  occurredAt: string;
  tenantId: string | null;
  version: number;
  data: TData;
}

export interface OrderEventData {
  orderId: string;
  restaurantId: string;
  customerId: string;
  fulfillmentStatus: FulfillmentStatus;
  paymentStatus: PaymentStatus;
  courierUserId?: string | null;
  attemptId?: string | null;
}

export function orderRoom(orderId: string): string {
  return `order:${orderId}`;
}

export function restaurantRoom(restaurantId: string): string {
  return `restaurant:${restaurantId}`;
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}

export const API_PREFIX = '/api/v1';

export * from './public';
export * from './views';
