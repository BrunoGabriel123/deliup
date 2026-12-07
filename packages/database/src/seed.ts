import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createPrismaClient } from './index';

loadEnv({ path: resolve(process.cwd(), '../../.env') });
loadEnv({ path: resolve(process.cwd(), '.env') });

const DEMO_PASSWORD = 'Deliup-demo-2026';

async function hashPassword(password: string): Promise<string> {
  const argon2 = await import('argon2');
  return argon2.hash(password);
}

function id(): string {
  const bytes = randomBytes(16);
  bytes[0] = (bytes[0] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('A semente de demonstração recusa NODE_ENV=production.');
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL é obrigatória.');
  }
  const db = createPrismaClient(process.env.DATABASE_URL);
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const planId = id();
  await db.platformPlan.upsert({
    where: { code: 'STARTER' },
    update: { name: 'Starter', monthlyPriceCents: 9900, takeRateBps: 800, active: true },
    create: { id: planId, code: 'STARTER', name: 'Starter', monthlyPriceCents: 9900, takeRateBps: 800 },
  });
  const plan = await db.platformPlan.findUniqueOrThrow({ where: { code: 'STARTER' } });

  const admin = await upsertUser(db, {
    email: 'admin@deliup.test',
    name: 'Admin Deliup',
    passwordHash,
    status: 'ACTIVE',
    isPlatformAdmin: true,
  });
  const customer = await upsertUser(db, {
    email: 'cliente@deliup.test',
    name: 'Cliente Demo',
    passwordHash,
    status: 'ACTIVE',
  });
  const padariaOwner = await upsertUser(db, {
    email: 'maria@padaria.test',
    name: 'Maria Padaria',
    passwordHash,
    status: 'ACTIVE',
  });
  const pizzariaOwner = await upsertUser(db, {
    email: 'joao@pizzaria.test',
    name: 'João Pizzaria',
    passwordHash,
    status: 'ACTIVE',
  });
  const operator = await upsertUser(db, {
    email: 'operador@padaria.test',
    name: 'Operador Demo',
    passwordHash,
    status: 'ACTIVE',
  });
  const courier = await upsertUser(db, {
    email: 'entregador@padaria.test',
    name: 'Entregador Demo',
    passwordHash,
    status: 'ACTIVE',
  });

  const padaria = await restaurant(db, plan.id, padariaOwner.id, {
    slug: 'padaria-do-bairro',
    name: 'Padaria do Bairro',
    city: 'São Paulo',
    postalCode: '01310100',
  });
  const pizzaria = await restaurant(db, plan.id, pizzariaOwner.id, {
    slug: 'pizzaria-da-esquina',
    name: 'Pizzaria da Esquina',
    city: 'São Paulo',
    postalCode: '04547000',
  });
  await membership(db, padaria.tenantId, operator.id, 'OPERATOR');
  await membership(db, padaria.tenantId, courier.id, 'COURIER');
  await db.courierProfile.upsert({
    where: { userId: courier.id },
    update: { phone: '11999990000', vehicleType: 'bike', isAvailable: true },
    create: { userId: courier.id, phone: '11999990000', vehicleType: 'bike', isAvailable: true },
  });

  await product(db, padaria, 'Pão na chapa', 800);
  await product(db, pizzaria, 'Pizza mussarela', 4500);
  const existingCoupon = await db.coupon.findFirst({ where: { restaurantId: padaria.id, code: 'BEMVINDO' } });
  if (!existingCoupon) {
    await db.coupon.create({
      data: {
        id: id(),
        tenantId: padaria.tenantId,
        restaurantId: padaria.id,
        code: 'BEMVINDO',
        type: 'PERCENT',
        percentBps: 1000,
        startsAt: new Date('2020-01-01'),
        endsAt: new Date('2035-01-01'),
        active: true,
      },
    });
  }

  console.log('Semente de demonstração aplicada. Senha fictícia:', DEMO_PASSWORD);
  console.log('Admin:', admin.email);
  console.log('Cliente:', customer.email);
  console.log('Lojas:', padaria.slug, pizzaria.slug);
  await db.$disconnect();
}

async function upsertUser(
  db: ReturnType<typeof createPrismaClient>,
  input: { email: string; name: string; passwordHash: string; status: 'ACTIVE'; isPlatformAdmin?: boolean },
) {
  return db.user.upsert({
    where: { email: input.email },
    update: {
      name: input.name,
      passwordHash: input.passwordHash,
      status: input.status,
      emailVerifiedAt: new Date(),
      isPlatformAdmin: input.isPlatformAdmin ?? false,
    },
    create: {
      id: id(),
      email: input.email,
      name: input.name,
      passwordHash: input.passwordHash,
      status: input.status,
      emailVerifiedAt: new Date(),
      isPlatformAdmin: input.isPlatformAdmin ?? false,
    },
  });
}

async function restaurant(
  db: ReturnType<typeof createPrismaClient>,
  planId: string,
  ownerId: string,
  input: { slug: string; name: string; city: string; postalCode: string },
) {
  const existing = await db.restaurant.findUnique({ where: { slug: input.slug } });
  if (existing) {
    await ensureCityZone(db, existing.id);
    return existing;
  }
  const tenantId = id();
  const restaurantId = id();
  await db.tenant.create({ data: { id: tenantId, name: input.name } });
  await db.membership.create({
    data: { id: id(), tenantId, userId: ownerId, role: 'OWNER', status: 'ACTIVE' },
  });
  const created = await db.restaurant.create({
    data: {
      id: restaurantId,
      tenantId,
      planId,
      slug: input.slug,
      name: input.name,
      status: 'ACTIVE',
      street: 'Rua Demo',
      number: '100',
      neighborhood: 'Centro',
      city: input.city,
      state: 'SP',
      postalCode: input.postalCode,
      phone: '1133334444',
      approvedAt: new Date(),
      minOrderCents: 0,
    },
  });
  await db.restaurantSchedule.createMany({
    data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      id: id(),
      restaurantId,
      weekday,
      openTime: '00:00',
      closeTime: '23:59',
    })),
  });
  await db.deliveryZone.create({
    data: {
      id: id(),
      restaurantId,
      name: 'Cidade',
      cepStart: 1000000,
      cepEnd: 5999999,
      feeCents: 500,
      etaMinutes: 40,
    },
  });
  return created;
}

async function ensureCityZone(db: ReturnType<typeof createPrismaClient>, restaurantId: string) {
  const zone = await db.deliveryZone.findFirst({ where: { restaurantId, name: 'Cidade' } });
  if (zone) return;
  await db.deliveryZone.create({
    data: {
      id: id(),
      restaurantId,
      name: 'Cidade',
      cepStart: 1_000_000,
      cepEnd: 5_999_999,
      feeCents: 500,
      etaMinutes: 40,
    },
  });
}

async function membership(
  db: ReturnType<typeof createPrismaClient>,
  tenantId: string,
  userId: string,
  role: 'OPERATOR' | 'COURIER',
) {
  await db.membership.upsert({
    where: { tenantId_userId: { tenantId, userId } },
    update: { role, status: 'ACTIVE' },
    create: { id: id(), tenantId, userId, role, status: 'ACTIVE' },
  });
}

async function product(db: ReturnType<typeof createPrismaClient>, store: { id: string; tenantId: string }, name: string, priceCents: number) {
  const existing = await db.product.findFirst({ where: { restaurantId: store.id, name } });
  if (existing) return;
  const categoryId = id();
  await db.category.create({
    data: { id: categoryId, tenantId: store.tenantId, restaurantId: store.id, name: 'Destaques' },
  });
  await db.product.create({
    data: {
      id: id(),
      tenantId: store.tenantId,
      restaurantId: store.id,
      categoryId,
      name,
      priceCents,
      active: true,
    },
  });
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
