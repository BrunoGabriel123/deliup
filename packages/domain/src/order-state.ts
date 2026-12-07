import type { FulfillmentStatus, OrderFulfillmentMode, PaymentStatus } from '@deliup/contracts';
import { fail } from './errors';

export type OrderActor = 'system' | 'customer' | 'operator' | 'manager' | 'courier' | 'admin';

interface Transition {
  from: FulfillmentStatus;
  to: FulfillmentStatus;
  actors: OrderActor[];
  when?: (mode: OrderFulfillmentMode) => boolean;
}

const TRANSITIONS: Transition[] = [
  { from: 'CREATED', to: 'AWAITING_CONFIRMATION', actors: ['system'] },
  { from: 'CREATED', to: 'CANCELLED', actors: ['system', 'customer', 'admin'] },
  { from: 'AWAITING_CONFIRMATION', to: 'CONFIRMED', actors: ['operator', 'manager', 'admin'] },
  { from: 'AWAITING_CONFIRMATION', to: 'REJECTED', actors: ['operator', 'manager', 'admin'] },
  {
    from: 'AWAITING_CONFIRMATION',
    to: 'CANCELLED',
    actors: ['customer', 'manager', 'admin', 'system'],
  },
  { from: 'CONFIRMED', to: 'PREPARING', actors: ['operator', 'manager', 'admin'] },
  { from: 'CONFIRMED', to: 'CANCELLED', actors: ['manager', 'admin'] },
  { from: 'PREPARING', to: 'READY', actors: ['operator', 'manager', 'admin'] },
  { from: 'PREPARING', to: 'CANCELLED', actors: ['manager', 'admin'] },
  {
    from: 'READY',
    to: 'OUT_FOR_DELIVERY',
    actors: ['courier', 'admin'],
    when: (mode) => mode === 'DELIVERY',
  },
  {
    from: 'READY',
    to: 'DELIVERED',
    actors: ['operator', 'manager', 'admin'],
    when: (mode) => mode === 'PICKUP',
  },
  { from: 'READY', to: 'CANCELLED', actors: ['manager', 'admin'] },
  { from: 'OUT_FOR_DELIVERY', to: 'DELIVERED', actors: ['courier', 'admin'] },
  { from: 'OUT_FOR_DELIVERY', to: 'DELIVERY_FAILED', actors: ['courier', 'admin'] },
  { from: 'OUT_FOR_DELIVERY', to: 'CANCELLED', actors: ['manager', 'admin'] },
  { from: 'DELIVERY_FAILED', to: 'OUT_FOR_DELIVERY', actors: ['courier', 'admin'] },
  { from: 'DELIVERY_FAILED', to: 'CANCELLED', actors: ['manager', 'admin'] },
];

export function assertTransition(input: {
  from: FulfillmentStatus;
  to: FulfillmentStatus;
  actor: OrderActor;
  fulfillmentMode: OrderFulfillmentMode;
}): void {
  const allowed = TRANSITIONS.find(
    (transition) =>
      transition.from === input.from &&
      transition.to === input.to &&
      transition.actors.includes(input.actor) &&
      (transition.when ? transition.when(input.fulfillmentMode) : true),
  );
  if (!allowed) {
    fail(
      'ORDER_INVALID_TRANSITION',
      `Transition ${input.from} -> ${input.to} is not allowed for ${input.actor}`,
    );
  }
}

export function refundStatusForCancellation(
  from: FulfillmentStatus,
  paymentStatus: PaymentStatus,
): PaymentStatus | null {
  if (paymentStatus !== 'APPROVED' && paymentStatus !== 'REFUND_PENDING') {
    return paymentStatus === 'PENDING' || paymentStatus === 'DECLINED' ? paymentStatus : null;
  }
  if (from === 'CREATED' || from === 'AWAITING_CONFIRMATION' || from === 'CONFIRMED') {
    return 'REFUNDED';
  }
  if (from === 'PREPARING' || from === 'READY' || from === 'OUT_FOR_DELIVERY' || from === 'DELIVERY_FAILED') {
    return 'REFUND_PENDING';
  }
  return null;
}

export function timestampFieldForStatus(
  status: FulfillmentStatus,
):
  | 'awaitingConfirmationAt'
  | 'confirmedAt'
  | 'preparingAt'
  | 'readyAt'
  | 'outForDeliveryAt'
  | 'deliveredAt'
  | 'cancelledAt'
  | 'rejectedAt'
  | null {
  switch (status) {
    case 'AWAITING_CONFIRMATION':
      return 'awaitingConfirmationAt';
    case 'CONFIRMED':
      return 'confirmedAt';
    case 'PREPARING':
      return 'preparingAt';
    case 'READY':
      return 'readyAt';
    case 'OUT_FOR_DELIVERY':
      return 'outForDeliveryAt';
    case 'DELIVERED':
      return 'deliveredAt';
    case 'CANCELLED':
      return 'cancelledAt';
    case 'REJECTED':
      return 'rejectedAt';
    default:
      return null;
  }
}
