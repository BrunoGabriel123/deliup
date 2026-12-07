import type { FulfillmentStatus, PaymentStatus } from '@deliup/contracts';

export interface AnalyticsOrder {
  id: string;
  customerId: string;
  totalCents: number;
  fulfillmentStatus: FulfillmentStatus;
  paymentStatus: PaymentStatus;
  cancelReason: string | null;
  awaitingConfirmationAt: Date | null;
  confirmedAt: Date | null;
  preparingAt: Date | null;
  readyAt: Date | null;
  outForDeliveryAt: Date | null;
  deliveredAt: Date | null;
  items: { name: string; quantity: number }[];
  couponCode: string | null;
}

export interface AnalyticsReview {
  rating: number;
  visible: boolean;
}

export interface AnalyticsOverview {
  orderCount: number;
  grossRevenueCents: number;
  averageTicketCents: number;
  cancelledCount: number;
  cancellationRate: number;
  averageConfirmationMs: number | null;
  averagePreparationMs: number | null;
  averageDeliveryMs: number | null;
  topProducts: { name: string; quantity: number }[];
  recurringCustomers: number;
  couponsUsed: number;
  reviewCount: number;
  averageRating: number | null;
}

const REVENUE_EXCLUDED: FulfillmentStatus[] = ['CANCELLED', 'REJECTED'];

const ACCEPTED_OR_LATER: FulfillmentStatus[] = [
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
];

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function diff(later: Date | null, earlier: Date | null): number | null {
  if (!later || !earlier) {
    return null;
  }
  const delta = later.getTime() - earlier.getTime();
  return delta >= 0 ? delta : null;
}

export function computeOverview(orders: AnalyticsOrder[], reviews: AnalyticsReview[]): AnalyticsOverview {
  const approved = orders.filter((order) => order.paymentStatus === 'APPROVED');
  const revenueOrders = approved.filter((order) => !REVENUE_EXCLUDED.includes(order.fulfillmentStatus));
  const grossRevenueCents = revenueOrders.reduce((sum, order) => sum + order.totalCents, 0);
  const operationalCancels = approved.filter(
    (order) =>
      order.fulfillmentStatus === 'CANCELLED' &&
      order.cancelReason !== 'PAYMENT_TIMEOUT' &&
      order.cancelReason !== 'PAYMENT_DECLINED',
  );
  const rejected = approved.filter((order) => order.fulfillmentStatus === 'REJECTED');
  const accepted = approved.filter((order) => ACCEPTED_OR_LATER.includes(order.fulfillmentStatus));
  const denominator = accepted.length + operationalCancels.length + rejected.length;
  const cancellationRate = denominator === 0 ? 0 : operationalCancels.length / denominator;

  const confirmation = revenueOrders
    .map((order) => diff(order.confirmedAt, order.awaitingConfirmationAt))
    .filter((value): value is number => value !== null);
  const preparation = revenueOrders
    .map((order) => diff(order.readyAt, order.preparingAt ?? order.confirmedAt))
    .filter((value): value is number => value !== null);
  const delivery = revenueOrders
    .map((order) => diff(order.deliveredAt, order.outForDeliveryAt))
    .filter((value): value is number => value !== null);

  const productTotals = new Map<string, number>();
  for (const order of revenueOrders) {
    for (const item of order.items) {
      productTotals.set(item.name, (productTotals.get(item.name) ?? 0) + item.quantity);
    }
  }
  const topProducts = [...productTotals.entries()]
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
    .slice(0, 10);

  const customerCounts = new Map<string, number>();
  for (const order of revenueOrders) {
    customerCounts.set(order.customerId, (customerCounts.get(order.customerId) ?? 0) + 1);
  }
  const recurringCustomers = [...customerCounts.values()].filter((count) => count >= 2).length;
  const couponsUsed = revenueOrders.filter((order) => order.couponCode).length;
  const visibleReviews = reviews.filter((review) => review.visible);
  const averageRating =
    visibleReviews.length === 0
      ? null
      : Math.round((visibleReviews.reduce((sum, review) => sum + review.rating, 0) / visibleReviews.length) * 100) /
        100;

  return {
    orderCount: revenueOrders.length,
    grossRevenueCents,
    averageTicketCents:
      revenueOrders.length === 0 ? 0 : Math.round(grossRevenueCents / revenueOrders.length),
    cancelledCount: operationalCancels.length,
    cancellationRate,
    averageConfirmationMs: average(confirmation),
    averagePreparationMs: average(preparation),
    averageDeliveryMs: average(delivery),
    topProducts,
    recurringCustomers,
    couponsUsed,
    reviewCount: visibleReviews.length,
    averageRating,
  };
}
