import { z } from 'zod';

export const analyticsPointSchema = z.object({
  date: z.string(),
  valueCents: z.number().int().optional(),
  count: z.number().int().optional(),
});

export const analyticsOverviewSchema = z.object({
  grossRevenueCents: z.number().int(),
  ordersToday: z.number().int(),
  ordersInProgress: z.number().int(),
  averageTicketCents: z.number().int(),
  cancellations: z.number().int(),
  averagePrepMinutes: z.number().nullable(),
  topProducts: z.array(z.object({ productId: z.string(), name: z.string(), quantity: z.number().int() })),
  series: z.array(analyticsPointSchema).optional(),
  alerts: z
    .array(z.object({ id: z.string(), message: z.string(), tone: z.enum(['info', 'warning', 'danger']) }))
    .default([]),
});

export const menuCategorySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
});

export const categoryWriteSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  active: z.boolean(),
});

export const productWriteSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  priceCents: z.number().int().nonnegative(),
  categoryId: z.string().min(1),
  available: z.boolean(),
  featured: z.boolean().optional(),
});

export const couponSchema = z.object({
  id: z.string(),
  code: z.string(),
  type: z.enum(['percent', 'fixed']),
  value: z.number().int(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  maxUses: z.number().int().nullable().optional(),
  usedCount: z.number().int().optional(),
  minSubtotalCents: z.number().int().nullable().optional(),
  active: z.boolean(),
});

export const couponWriteSchema = couponSchema.omit({ id: true, usedCount: true });

export const scheduleSchema = z.object({
  days: z.array(
    z.object({
      weekday: z.string(),
      closed: z.boolean(),
      intervals: z.array(z.object({ start: z.string(), end: z.string() })),
    }),
  ),
  closures: z.array(z.object({ date: z.string(), reason: z.string().optional() })).default([]),
  manuallyClosed: z.boolean().optional(),
});

export const teamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.string(),
  permissions: z.array(z.string()).default([]),
  status: z.enum(['active', 'invited', 'suspended']),
});

export const deliverySchema = z.object({
  id: z.string(),
  orderId: z.string(),
  orderNumber: z.string().optional(),
  status: z.string(),
  restaurantName: z.string(),
  pickupAddress: z.string(),
  dropoffAddress: z.string(),
  customerPhone: z.string().nullable().optional(),
  courierName: z.string().nullable().optional(),
  courierId: z.string().nullable().optional(),
  failureReason: z.string().nullable().optional(),
});

export const adminMetricsSchema = z.object({
  restaurants: z.number().int(),
  activeRestaurants: z.number().int(),
  users: z.number().int(),
  orders: z.number().int(),
  grossRevenueCents: z.number().int(),
  cancellations: z.number().int(),
  growthPercent: z.number().nullable().optional(),
});

export const adminRestaurantSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  status: z.enum(['pending', 'active', 'suspended']),
  city: z.string().optional(),
  createdAt: z.string(),
});

export const adminUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  roles: z.array(z.string()).default([]),
  status: z.enum(['active', 'suspended']),
  createdAt: z.string(),
});

export const auditEventSchema = z.object({
  id: z.string(),
  actorName: z.string(),
  action: z.string(),
  occurredAt: z.string(),
  target: z.string().optional(),
  before: z.unknown().optional(),
  after: z.unknown().optional(),
});
