import { z } from 'zod';

const password = z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres');

export const registerBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password,
});

export const loginBodySchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password,
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  password,
});

export const profilePatchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
});

export const addressInputSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Casa'),
  street: z.string().trim().min(1).max(160),
  number: z.string().trim().min(1).max(20),
  complement: z.string().trim().max(80).optional().or(z.literal('')),
  neighborhood: z.string().trim().min(1).max(80),
  city: z.string().trim().min(1).max(80),
  state: z.string().trim().min(2).max(2),
  postalCode: z.string().trim().min(8).max(9),
  reference: z.string().trim().max(160).optional().or(z.literal('')),
  isPrimary: z.boolean().optional(),
});

export const addressSchema = addressInputSchema.extend({
  id: z.string(),
  isPrimary: z.boolean(),
});

export type AddressInput = z.infer<typeof addressInputSchema>;
export type Address = z.infer<typeof addressSchema>;

export const authTokensSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresIn: z.number().int().positive().optional(),
});

export const apiErrorSchema = z
  .object({
    code: z.string(),
    message: z.string().optional(),
    detail: z.string().optional(),
    requestId: z.string().optional(),
    details: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
  })
  .passthrough();

export const membershipSchema = z.object({
  restaurantId: z.string(),
  restaurantName: z.string(),
  role: z.string(),
  permissions: z.array(z.string()),
});

export const meSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable().optional(),
  status: z.string(),
  emailVerified: z.boolean(),
  isPlatformAdmin: z.boolean(),
  permissions: z.array(z.string()),
  memberships: z.array(membershipSchema),
});

export type Me = z.infer<typeof meSchema>;

export const restaurantSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  isOpen: z.boolean(),
  ratingAverage: z.number().nullable(),
  ratingCount: z.number().int(),
  etaMinMinutes: z.number().int().nullable().optional(),
  etaMaxMinutes: z.number().int().nullable().optional(),
  deliveryFeeCents: z.number().int().nullable().optional(),
  promotionLabel: z.string().nullable().optional(),
  minOrderCents: z.number().int().optional(),
});

export type RestaurantSummary = z.infer<typeof restaurantSummarySchema>;

export const restaurantListSchema = z.object({
  items: z.array(restaurantSummarySchema),
  nextCursor: z.string().nullable().optional(),
  facets: z
    .object({
      categories: z.array(z.object({ slug: z.string(), name: z.string() })).optional(),
    })
    .optional(),
});

const modifierOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  priceDeltaCents: z.number().int(),
  available: z.boolean(),
});

const modifierGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  required: z.boolean(),
  min: z.number().int(),
  max: z.number().int(),
  options: z.array(modifierOptionSchema),
});

export const menuProductSchema = z.object({
  id: z.string(),
  categoryId: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  priceCents: z.number().int(),
  available: z.boolean(),
  imageUrl: z.string().nullable().optional(),
  modifierGroups: z.array(modifierGroupSchema),
});

export type MenuProduct = z.infer<typeof menuProductSchema>;

export const menuSchema = z.object({
  restaurant: restaurantSummarySchema.extend({
    logoUrl: z.string().nullable().optional(),
    addressLine: z.string().nullable().optional(),
    categories: z.array(z.string()).optional(),
  }),
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      products: z.array(menuProductSchema),
    }),
  ),
});

export type Menu = z.infer<typeof menuSchema>;

export const quoteSchema = z.object({
  subtotalCents: z.number().int(),
  discountCents: z.number().int(),
  deliveryFeeCents: z.number().int(),
  platformFeeCents: z.number().int().optional(),
  totalCents: z.number().int(),
  minimumMet: z.boolean(),
  unavailableReason: z.string().nullable().optional(),
});

export type Quote = z.infer<typeof quoteSchema>;

export const checkoutPaymentStatusSchema = z.enum([
  'approved',
  'declined',
  'processing',
  'pending',
  'failed',
]);

export const createOrderResponseSchema = z.object({
  order: z.object({ id: z.string() }),
  payment: z.object({ status: checkoutPaymentStatusSchema }),
});

export const orderSchema = z.object({
  id: z.string(),
  number: z.string().nullable().optional(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  customerName: z.string().nullable().optional(),
  createdAt: z.string().optional(),
  status: z.string(),
  paymentStatus: z.string(),
  fulfillment: z.enum(['delivery', 'pickup']),
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      quantity: z.number().int(),
      totalCents: z.number().int(),
    }),
  ),
  subtotalCents: z.number().int(),
  discountCents: z.number().int(),
  deliveryFeeCents: z.number().int(),
  totalCents: z.number().int(),
  addressLine: z.string().nullable().optional(),
  supportPhone: z.string().nullable().optional(),
  canReview: z.boolean().optional(),
  canReorder: z.boolean().optional(),
  courier: z
    .object({
      name: z.string(),
      phone: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  timeline: z
    .array(
      z.object({
        id: z.string(),
        status: z.string(),
        occurredAt: z.string(),
        note: z.string().nullable().optional(),
      }),
    )
    .optional(),
});

export type Order = z.infer<typeof orderSchema>;

export const reviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().or(z.literal('')),
});

export const reviewSchema = reviewInputSchema.extend({
  id: z.string(),
  orderId: z.string(),
  restaurantName: z.string().optional(),
  createdAt: z.string(),
});

export const realtimeTicketSchema = z.object({
  ticket: z.string(),
  url: z.string(),
});

export const realtimeEventSchema = z.object({
  id: z.string(),
  orderId: z.string(),
  type: z.string(),
  status: z.string().optional(),
});

export const cartModifierSchema = z.object({
  groupId: z.string(),
  optionId: z.string(),
  name: z.string(),
  priceDeltaCents: z.number().int(),
});

export type CartModifier = z.infer<typeof cartModifierSchema>;

export const menuCategorySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  active: z.boolean().optional(),
  productCount: z.number().int().optional(),
});

export const categoryWriteSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(280).optional(),
  active: z.boolean().optional(),
});

export const productWriteSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
  priceCents: z.number().int().nonnegative(),
  categoryId: z.string().min(1),
  available: z.boolean(),
});

export const couponSchema = z.object({
  id: z.string(),
  code: z.string(),
  type: z.enum(['percent', 'fixed']),
  value: z.number(),
  active: z.boolean(),
  usedCount: z.number().int().optional(),
});

export const couponWriteSchema = z.object({
  code: z.string().trim().min(2).max(40),
  type: z.enum(['percent', 'fixed']),
  value: z.number().positive(),
  active: z.boolean().optional(),
});

export const scheduleSchema = z.object({
  days: z.array(
    z.object({
      weekday: z.union([z.string(), z.number()]),
      closed: z.boolean(),
      intervals: z.array(z.object({ start: z.string(), end: z.string() })),
    }),
  ),
});

export const teamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().optional(),
  role: z.string(),
  status: z.string(),
});

export const deliverySchema = z.object({
  id: z.string(),
  restaurantName: z.string(),
  status: z.string(),
  pickupAddress: z.string(),
  dropoffAddress: z.string(),
  customerPhone: z.string().nullable().optional(),
  courierName: z.string().nullable().optional(),
  failureReason: z.string().nullable().optional(),
});

export const analyticsOverviewSchema = z.object({
  grossRevenueCents: z.number().int(),
  ordersToday: z.number().int(),
  ordersInProgress: z.number().int(),
  averageTicketCents: z.number().int(),
  cancellations: z.number().int(),
  averagePrepMinutes: z.number().nullable(),
  alerts: z.array(z.object({ id: z.string(), message: z.string() })),
  series: z.array(z.object({ date: z.string(), valueCents: z.number().int().optional(), count: z.number().int().optional() })).optional(),
  topProducts: z.array(z.object({ productId: z.string(), name: z.string(), quantity: z.number().int() })),
});

export const adminMetricsSchema = z.object({
  restaurants: z.number().int(),
  activeRestaurants: z.number().int(),
  users: z.number().int(),
  orders: z.number().int(),
  grossRevenueCents: z.number().int(),
  cancellations: z.number().int(),
  growthPercent: z.number().nullable(),
});

export const adminRestaurantSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string().optional(),
  status: z.string(),
});

export const adminUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  roles: z.array(z.string()),
  status: z.string(),
});

export const auditEventSchema = z.object({
  id: z.string(),
  occurredAt: z.string(),
  actorName: z.string(),
  action: z.string(),
  before: z.unknown().nullable().optional(),
  after: z.unknown().nullable().optional(),
});
