function errorCode(run: () => void): string {
  try {
    run();
  } catch (error) {
    if (error instanceof DomainError) {
      return error.code;
    }
    throw error;
  }
  throw new Error('expected DomainError');
}

import { computeOverview } from './analytics';
import { assertCouponApplicable } from './coupons';
import { matchDeliveryZone, normalizePostalCode } from './delivery';
import { DomainError } from './errors';
import { isRestaurantOpen } from './hours';
import { divRoundHalfUp } from './money';
import { validateModifierSelection } from './modifiers';
import { assertTransition, refundStatusForCancellation } from './order-state';
import { permissionsForRole, roleHasPermission } from './permissions';
import { discountCents, quotePrice } from './pricing';
import { signWebhook, verifyWebhookSignature } from './webhooks';

describe('money and pricing', () => {
  it('rounds half up with integer arithmetic', () => {
    expect(divRoundHalfUp(199_000, 10_000)).toBe(20);
    expect(divRoundHalfUp(15_000, 10_000)).toBe(2);
    expect(discountCents(199, { type: 'PERCENT', percentBps: 1000 })).toBe(20);
  });

  it('caps discounts at the subtotal and keeps the platform fee out of the customer total', () => {
    const quote = quotePrice({
      fulfillmentMode: 'DELIVERY',
      deliveryFeeCents: 500,
      takeRateBps: 500,
      coupon: { type: 'FIXED', amountCents: 10_000 },
      lines: [
        {
          productId: 'p1',
          name: 'Burger',
          basePriceCents: 2000,
          quantity: 2,
          options: [{ optionId: 'o1', groupName: 'Size', name: 'Large', priceDeltaCents: 300, quantity: 1 }],
        },
      ],
    });
    expect(quote.subtotalCents).toBe(4600);
    expect(quote.discountCents).toBe(4600);
    expect(quote.platformFeeCents).toBe(230);
    expect(quote.totalCents).toBe(500);
  });

  it('zeroes the delivery fee for pickup', () => {
    const quote = quotePrice({
      fulfillmentMode: 'PICKUP',
      deliveryFeeCents: 900,
      takeRateBps: 0,
      lines: [
        { productId: 'p1', name: 'Juice', basePriceCents: 800, quantity: 1, options: [] },
      ],
    });
    expect(quote.deliveryFeeCents).toBe(0);
    expect(quote.totalCents).toBe(800);
  });
});

describe('coupons', () => {
  const base = {
    active: true,
    startsAt: new Date('2026-01-01T00:00:00Z'),
    endsAt: new Date('2026-12-31T23:59:59Z'),
    maxRedemptions: 2,
    redeemedCount: 1,
    maxPerCustomer: 1,
    customerRedemptions: 0,
    minSubtotalCents: 1000,
    restaurantId: 'r1',
  };

  it('accepts an eligible coupon', () => {
    expect(() =>
      assertCouponApplicable(base, {
        now: new Date('2026-06-01T00:00:00Z'),
        restaurantId: 'r1',
        subtotalCents: 1500,
      }),
    ).not.toThrow();
  });

  it('rejects exhausted, foreign and below-minimum coupons', () => {
    expect(() =>
      assertCouponApplicable(
        { ...base, redeemedCount: 2 },
        { now: new Date('2026-06-01T00:00:00Z'), restaurantId: 'r1', subtotalCents: 2000 },
      ),
    ).toThrow(DomainError);
    expect(errorCode(() =>
      assertCouponApplicable(base, {
        now: new Date('2026-06-01T00:00:00Z'),
        restaurantId: 'r2',
        subtotalCents: 2000,
      }),
    )).toBe('COUPON_WRONG_RESTAURANT');
    expect(errorCode(() =>
      assertCouponApplicable(base, {
        now: new Date('2026-06-01T00:00:00Z'),
        restaurantId: 'r1',
        subtotalCents: 100,
      }),
    )).toBe('COUPON_MIN_SUBTOTAL');
  });
});

describe('modifiers', () => {
  const groups = [
    {
      id: 'g1',
      name: 'Size',
      minSelect: 1,
      maxSelect: 1,
      required: true,
      options: [
        { id: 's', name: 'Large', priceDeltaCents: 200, active: true, maxQuantity: 1 },
      ],
    },
    {
      id: 'g2',
      name: 'Extras',
      minSelect: 0,
      maxSelect: 2,
      required: false,
      options: [
        { id: 'c', name: 'Cheese', priceDeltaCents: 100, active: true, maxQuantity: 2 },
      ],
    },
  ];

  it('requires the size group and prices the extra', () => {
    const resolved = validateModifierSelection(groups, [
      { optionId: 's', quantity: 1 },
      { optionId: 'c', quantity: 2 },
    ]);
    expect(resolved).toHaveLength(2);
  });

  it('rejects a missing required group and an unknown option', () => {
    expect(errorCode(() => validateModifierSelection(groups, []))).toBe('MODIFIER_SELECTION');
    expect(errorCode(() => validateModifierSelection(groups, [{ optionId: 'nope', quantity: 1 }]))).toBe(
      'MODIFIER_UNKNOWN',
    );
  });
});

describe('delivery zones', () => {
  const zones = [
    { id: 'wide', name: 'City', cepStart: 1000000, cepEnd: 19999999, feeCents: 800, etaMinutes: 50, active: true },
    { id: 'near', name: 'Center', cepStart: 1000000, cepEnd: 1099999, feeCents: 400, etaMinutes: 20, active: true },
  ];

  it('normalizes a postal code and picks the narrowest zone', () => {
    expect(normalizePostalCode('01001-000')).toBe(1001000);
    expect(matchDeliveryZone('01001-000', zones).id).toBe('near');
  });

  it('rejects addresses outside every zone', () => {
    expect(errorCode(() => matchDeliveryZone('90000-000', zones))).toBe('DELIVERY_UNAVAILABLE');
  });
});

describe('opening hours', () => {
  const intervals = [{ weekday: 3, openTime: '11:00', closeTime: '23:00' }];

  it('is open inside the local window and closed when forced shut', () => {
    const openNow = new Date('2026-12-09T18:00:00Z');
    expect(
      isRestaurantOpen({
        now: openNow,
        timeZone: 'America/Sao_Paulo',
        status: 'ACTIVE',
        isManuallyClosed: false,
        intervals,
        specialDays: [],
      }),
    ).toBe(true);
    expect(
      isRestaurantOpen({
        now: openNow,
        timeZone: 'America/Sao_Paulo',
        status: 'ACTIVE',
        isManuallyClosed: true,
        intervals,
        specialDays: [],
      }),
    ).toBe(false);
  });

  it('lets a holiday close the restaurant', () => {
    expect(
      isRestaurantOpen({
        now: new Date('2026-12-09T18:00:00Z'),
        timeZone: 'America/Sao_Paulo',
        status: 'ACTIVE',
        isManuallyClosed: false,
        intervals,
        specialDays: [{ date: '2026-12-09', closed: true }],
      }),
    ).toBe(false);
  });
});

describe('order state machine', () => {
  it('allows the operational path and blocks illegal jumps', () => {
    expect(() =>
      assertTransition({
        from: 'AWAITING_CONFIRMATION',
        to: 'CONFIRMED',
        actor: 'operator',
        fulfillmentMode: 'DELIVERY',
      }),
    ).not.toThrow();
    expect(
      errorCode(() =>
        assertTransition({
          from: 'CREATED',
          to: 'DELIVERED',
          actor: 'manager',
          fulfillmentMode: 'DELIVERY',
        }),
      ),
    ).toBe('ORDER_INVALID_TRANSITION');
    expect(
      errorCode(() =>
        assertTransition({
          from: 'READY',
          to: 'DELIVERED',
          actor: 'operator',
          fulfillmentMode: 'DELIVERY',
        }),
      ),
    ).toBe('ORDER_INVALID_TRANSITION');
    expect(() =>
      assertTransition({
        from: 'READY',
        to: 'DELIVERED',
        actor: 'operator',
        fulfillmentMode: 'PICKUP',
      }),
    ).not.toThrow();
  });

  it('refunds in full before preparation and holds the refund afterwards', () => {
    expect(refundStatusForCancellation('CONFIRMED', 'APPROVED')).toBe('REFUNDED');
    expect(refundStatusForCancellation('PREPARING', 'APPROVED')).toBe('REFUND_PENDING');
  });
});

describe('permissions', () => {
  it('keeps operators away from catalog and pricing settings', () => {
    expect(roleHasPermission('OPERATOR', 'orders.confirm')).toBe(true);
    expect(roleHasPermission('OPERATOR', 'catalog.write')).toBe(false);
    expect(permissionsForRole('COURIER')).toEqual(['deliveries.self']);
    expect(roleHasPermission('MANAGER', 'orders.cancel')).toBe(true);
  });
});

describe('analytics', () => {
  it('excludes cancelled and rejected orders from revenue and ignores payment timeouts', () => {
    const overview = computeOverview(
      [
        {
          id: '1',
          customerId: 'c1',
          totalCents: 3000,
          fulfillmentStatus: 'DELIVERED',
          paymentStatus: 'APPROVED',
          cancelReason: null,
          awaitingConfirmationAt: new Date('2026-01-01T00:00:00Z'),
          confirmedAt: new Date('2026-01-01T00:02:00Z'),
          preparingAt: new Date('2026-01-01T00:03:00Z'),
          readyAt: new Date('2026-01-01T00:15:00Z'),
          outForDeliveryAt: new Date('2026-01-01T00:20:00Z'),
          deliveredAt: new Date('2026-01-01T00:40:00Z'),
          items: [{ name: 'Burger', quantity: 2 }],
          couponCode: 'OFF',
        },
        {
          id: '2',
          customerId: 'c1',
          totalCents: 1000,
          fulfillmentStatus: 'CANCELLED',
          paymentStatus: 'APPROVED',
          cancelReason: 'CUSTOMER',
          awaitingConfirmationAt: null,
          confirmedAt: null,
          preparingAt: null,
          readyAt: null,
          outForDeliveryAt: null,
          deliveredAt: null,
          items: [],
          couponCode: null,
        },
        {
          id: '3',
          customerId: 'c2',
          totalCents: 1000,
          fulfillmentStatus: 'CANCELLED',
          paymentStatus: 'APPROVED',
          cancelReason: 'PAYMENT_TIMEOUT',
          awaitingConfirmationAt: null,
          confirmedAt: null,
          preparingAt: null,
          readyAt: null,
          outForDeliveryAt: null,
          deliveredAt: null,
          items: [],
          couponCode: null,
        },
      ],
      [{ rating: 5, visible: true }, { rating: 1, visible: false }],
    );
    expect(overview.grossRevenueCents).toBe(3000);
    expect(overview.orderCount).toBe(1);
    expect(overview.cancelledCount).toBe(1);
    expect(overview.averageTicketCents).toBe(3000);
    expect(overview.recurringCustomers).toBe(0);
    expect(overview.couponsUsed).toBe(1);
    expect(overview.topProducts).toEqual([{ name: 'Burger', quantity: 2 }]);
    expect(overview.averageConfirmationMs).toBe(120_000);
    expect(overview.averageRating).toBe(5);
  });
});

describe('webhooks', () => {
  it('accepts the matching signature and rejects a tampered body', () => {
    const body = '{"eventId":"evt_1"}';
    const signature = signWebhook('secret', body);
    expect(verifyWebhookSignature('secret', body, signature)).toBe(true);
    expect(verifyWebhookSignature('secret', body + ' ', signature)).toBe(false);
    expect(verifyWebhookSignature('secret', body, undefined)).toBe(false);
  });
});
