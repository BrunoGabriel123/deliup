import type { OrderFulfillmentMode } from '@deliup/contracts';
import { assertNonNegativeInt, divRoundHalfUp } from './money';

export interface PricedOption {
  optionId: string;
  groupName: string;
  name: string;
  priceDeltaCents: number;
  quantity: number;
}

export interface PricedLineInput {
  productId: string;
  name: string;
  basePriceCents: number;
  quantity: number;
  options: PricedOption[];
  note?: string | null;
}

export interface PricedLine {
  productId: string;
  name: string;
  quantity: number;
  unitCents: number;
  lineTotalCents: number;
  options: PricedOption[];
  note: string | null;
}

export interface CouponDiscountInput {
  type: 'PERCENT' | 'FIXED';
  percentBps?: number | null;
  amountCents?: number | null;
}

export interface PriceInput {
  lines: PricedLineInput[];
  coupon?: CouponDiscountInput | null;
  deliveryFeeCents: number;
  takeRateBps: number;
  fulfillmentMode: OrderFulfillmentMode;
}

export interface PriceQuote {
  lines: PricedLine[];
  subtotalCents: number;
  discountCents: number;
  deliveryFeeCents: number;
  platformFeeCents: number;
  totalCents: number;
  fulfillmentMode: OrderFulfillmentMode;
}

export function lineUnitCents(basePriceCents: number, options: PricedOption[]): number {
  assertNonNegativeInt(basePriceCents, 'basePriceCents');
  let unit = basePriceCents;
  for (const option of options) {
    assertNonNegativeInt(option.priceDeltaCents, 'priceDeltaCents');
    if (!Number.isInteger(option.quantity) || option.quantity < 1) {
      throw new Error('Option quantity must be a positive integer');
    }
    unit += option.priceDeltaCents * option.quantity;
  }
  return unit;
}

export function discountCents(subtotalCents: number, coupon: CouponDiscountInput | null | undefined): number {
  assertNonNegativeInt(subtotalCents, 'subtotalCents');
  if (!coupon) {
    return 0;
  }
  if (coupon.type === 'PERCENT') {
    const bps = coupon.percentBps ?? 0;
    if (!Number.isInteger(bps) || bps < 1 || bps > 10_000) {
      throw new Error('Percent coupon requires basis points between 1 and 10000');
    }
    return Math.min(subtotalCents, divRoundHalfUp(subtotalCents * bps, 10_000));
  }
  const amount = coupon.amountCents ?? 0;
  assertNonNegativeInt(amount, 'amountCents');
  return Math.min(subtotalCents, amount);
}

export function quotePrice(input: PriceInput): PriceQuote {
  const lines: PricedLine[] = input.lines.map((line) => {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      throw new Error('Line quantity must be a positive integer');
    }
    const unitCents = lineUnitCents(line.basePriceCents, line.options);
    return {
      productId: line.productId,
      name: line.name,
      quantity: line.quantity,
      unitCents,
      lineTotalCents: unitCents * line.quantity,
      options: line.options,
      note: line.note ?? null,
    };
  });
  const subtotalCents = lines.reduce((sum, line) => sum + line.lineTotalCents, 0);
  const discount = discountCents(subtotalCents, input.coupon);
  const deliveryFeeCents = input.fulfillmentMode === 'PICKUP' ? 0 : input.deliveryFeeCents;
  assertNonNegativeInt(deliveryFeeCents, 'deliveryFeeCents');
  const takeRateBps = input.takeRateBps;
  if (!Number.isInteger(takeRateBps) || takeRateBps < 0 || takeRateBps > 10_000) {
    throw new Error('takeRateBps must be between 0 and 10000');
  }
  const platformFeeCents = divRoundHalfUp(subtotalCents * takeRateBps, 10_000);
  const totalCents = subtotalCents - discount + deliveryFeeCents;
  return {
    lines,
    subtotalCents,
    discountCents: discount,
    deliveryFeeCents,
    platformFeeCents,
    totalCents,
    fulfillmentMode: input.fulfillmentMode,
  };
}
