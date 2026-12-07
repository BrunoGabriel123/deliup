import { fail } from './errors';

export interface CouponRule {
  active: boolean;
  startsAt: Date;
  endsAt: Date;
  maxRedemptions: number | null;
  redeemedCount: number;
  maxPerCustomer: number | null;
  customerRedemptions: number;
  minSubtotalCents: number;
  restaurantId: string;
}

export function assertCouponApplicable(
  coupon: CouponRule,
  context: { now: Date; restaurantId: string; subtotalCents: number },
): void {
  if (!coupon.active) {
    fail('COUPON_INACTIVE', 'Coupon is not active');
  }
  if (coupon.restaurantId !== context.restaurantId) {
    fail('COUPON_WRONG_RESTAURANT', 'Coupon does not apply to this restaurant');
  }
  if (context.now < coupon.startsAt || context.now > coupon.endsAt) {
    fail('COUPON_OUT_OF_WINDOW', 'Coupon is outside its validity window');
  }
  if (context.subtotalCents < coupon.minSubtotalCents) {
    fail('COUPON_MIN_SUBTOTAL', 'Order subtotal is below the coupon minimum');
  }
  if (coupon.maxRedemptions !== null && coupon.redeemedCount >= coupon.maxRedemptions) {
    fail('COUPON_EXHAUSTED', 'Coupon has reached its redemption limit');
  }
  if (coupon.maxPerCustomer !== null && coupon.customerRedemptions >= coupon.maxPerCustomer) {
    fail('COUPON_CUSTOMER_LIMIT', 'Coupon usage limit for this customer was reached');
  }
}
