import { config as loadEnv } from 'dotenv';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createPrismaClient } from './index';
import { EXTRA_SHOWCASE, MENU_ADDITIONS } from './seed-catalog';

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
    description: 'Pães de fermentação lenta, salgados e café passado na hora.',
    city: 'São Paulo',
    postalCode: '01310100',
    street: 'Avenida Paulista',
    number: '1000',
    neighborhood: 'Bela Vista',
    phone: '1133334444',
    minOrderCents: 0,
    prepTimeMinutes: 15,
    feeCents: 500,
    etaMinutes: 25,
  });
  const pizzaria = await restaurant(db, plan.id, pizzariaOwner.id, {
    slug: 'pizzaria-da-esquina',
    name: 'Pizzaria da Esquina',
    description: 'Pizza assada no forno a lenha, com massa fina e borda recheada.',
    city: 'São Paulo',
    postalCode: '04547000',
    street: 'Rua Gomes de Carvalho',
    number: '250',
    neighborhood: 'Vila Olímpia',
    phone: '1133335555',
    minOrderCents: 2000,
    prepTimeMinutes: 30,
    feeCents: 700,
    etaMinutes: 40,
  });
  await membership(db, padaria.tenantId, operator.id, 'OPERATOR');
  await membership(db, padaria.tenantId, courier.id, 'COURIER');
  await db.courierProfile.upsert({
    where: { userId: courier.id },
    update: { phone: '11999990000', vehicleType: 'bike', isAvailable: true },
    create: { userId: courier.id, phone: '11999990000', vehicleType: 'bike', isAvailable: true },
  });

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

  const ana = await upsertUser(db, {
    email: 'ana@deliup.test',
    name: 'Ana Souza',
    passwordHash,
    status: 'ACTIVE',
  });
  const pedro = await upsertUser(db, {
    email: 'pedro@deliup.test',
    name: 'Pedro Lima',
    passwordHash,
    status: 'ACTIVE',
  });
  const stores = await seedStorefront(db, plan.id, {
    padaria,
    pizzaria,
    padariaOwnerId: padariaOwner.id,
    pizzariaOwnerId: pizzariaOwner.id,
    passwordHash,
  });
  await seedCustomerHome(db, customer.id, stores.padaria.id, stores.pizzaria.id);
  await seedSampleOrders(db, {
    customerId: customer.id,
    anaId: ana.id,
    pedroId: pedro.id,
    courierId: courier.id,
    stores,
  });
  await seedCrowd(db, passwordHash, customer.id);
  await seedPhotos(db);

  const [restaurantCount, productCount, orderCount, reviewCount] = await Promise.all([
    db.restaurant.count(),
    db.product.count({ where: { deletedAt: null } }),
    db.order.count(),
    db.review.count(),
  ]);
  console.log('Semente de demonstração aplicada. Senha fictícia:', DEMO_PASSWORD);
  console.log('Admin:', admin.email);
  console.log('Cliente:', customer.email);
  console.log(`Catálogo: ${restaurantCount} lojas, ${productCount} produtos, ${orderCount} pedidos, ${reviewCount} avaliações.`);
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

type StoreProfile = {
  slug: string;
  name: string;
  city: string;
  postalCode: string;
  description?: string;
  street?: string;
  number?: string;
  neighborhood?: string;
  phone?: string;
  minOrderCents?: number;
  prepTimeMinutes?: number;
  feeCents?: number;
  etaMinutes?: number;
};

async function restaurant(db: ReturnType<typeof createPrismaClient>, planId: string, ownerId: string, input: StoreProfile) {
  const presentation = {
    description: input.description ?? '',
    street: input.street ?? 'Rua Demo',
    number: input.number ?? '100',
    neighborhood: input.neighborhood ?? 'Centro',
    city: input.city,
    state: 'SP',
    postalCode: input.postalCode,
    phone: input.phone ?? '1133334444',
    minOrderCents: input.minOrderCents ?? 0,
    prepTimeMinutes: input.prepTimeMinutes ?? 30,
  };
  const existing = await db.restaurant.findUnique({ where: { slug: input.slug } });
  const store = existing
    ? await db.restaurant.update({ where: { id: existing.id }, data: presentation })
    : await createRestaurant(db, planId, ownerId, input, presentation);
  await ensureCityZone(db, store.id, input.feeCents ?? 500, input.etaMinutes ?? 40);
  return store;
}

async function createRestaurant(
  db: ReturnType<typeof createPrismaClient>,
  planId: string,
  ownerId: string,
  input: StoreProfile,
  presentation: {
    description: string;
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: string;
    postalCode: string;
    phone: string;
    minOrderCents: number;
    prepTimeMinutes: number;
  },
) {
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
      approvedAt: new Date(),
      ...presentation,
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
  return created;
}

async function ensureCityZone(
  db: ReturnType<typeof createPrismaClient>,
  restaurantId: string,
  feeCents: number,
  etaMinutes: number,
) {
  const zone = await db.deliveryZone.findFirst({ where: { restaurantId, name: 'Cidade' } });
  if (zone) {
    await db.deliveryZone.update({ where: { id: zone.id }, data: { feeCents, etaMinutes, active: true } });
    return;
  }
  await db.deliveryZone.create({
    data: {
      id: id(),
      restaurantId,
      name: 'Cidade',
      cepStart: 1_000_000,
      cepEnd: 5_999_999,
      feeCents,
      etaMinutes,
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

type StoreRecord = { id: string; tenantId: string; slug: string };

type CatalogProduct = {
  name: string;
  description: string;
  priceCents: number;
  featured?: boolean;
  modifiers?: Array<{ name: string; priceDeltaCents: number }>;
};

const SHOWCASE: Array<StoreProfile & { ownerEmail: string; ownerName: string; categories: Array<{ name: string; products: CatalogProduct[] }> }> = [
  {
    slug: 'padaria-do-bairro',
    name: 'Padaria do Bairro',
    ownerEmail: 'maria@padaria.test',
    ownerName: 'Maria Padaria',
    description: 'Pães de fermentação lenta, salgados e café passado na hora.',
    city: 'São Paulo',
    postalCode: '01310100',
    street: 'Avenida Paulista',
    number: '1000',
    neighborhood: 'Bela Vista',
    minOrderCents: 0,
    prepTimeMinutes: 15,
    feeCents: 500,
    etaMinutes: 25,
    categories: [
      {
        name: 'Pães e salgados',
        products: [
          { name: 'Pão na chapa', description: 'Pão francês na chapa com manteiga.', priceCents: 800, featured: true },
          { name: 'Misto quente', description: 'Pão, queijo e presunto na chapa.', priceCents: 1400 },
          { name: 'Coxinha', description: 'Coxinha de frango com catupiry.', priceCents: 900 },
          { name: 'Pão de queijo', description: 'Porção com seis unidades.', priceCents: 1200 },
        ],
      },
      {
        name: 'Doces',
        products: [
          { name: 'Sonho', description: 'Massa fofa com creme de baunilha.', priceCents: 1000 },
          { name: 'Pudim', description: 'Fatia de pudim de leite condensado.', priceCents: 1400 },
        ],
      },
      {
        name: 'Bebidas',
        products: [
          { name: 'Café coado', description: 'Xícara de café passado na hora.', priceCents: 500 },
          { name: 'Suco de laranja', description: 'Suco natural, 300 ml.', priceCents: 900 },
        ],
      },
    ],
  },
  {
    slug: 'pizzaria-da-esquina',
    name: 'Pizzaria da Esquina',
    ownerEmail: 'joao@pizzaria.test',
    ownerName: 'João Pizzaria',
    description: 'Pizza assada no forno a lenha, com massa fina e borda recheada.',
    city: 'São Paulo',
    postalCode: '04547000',
    street: 'Rua Gomes de Carvalho',
    number: '250',
    neighborhood: 'Vila Olímpia',
    minOrderCents: 2000,
    prepTimeMinutes: 30,
    feeCents: 700,
    etaMinutes: 40,
    categories: [
      {
        name: 'Pizzas',
        products: [
          {
            name: 'Pizza mussarela',
            description: 'Molho de tomate, mussarela e orégano.',
            priceCents: 4500,
            featured: true,
            modifiers: [
              { name: 'Broto', priceDeltaCents: -1000 },
              { name: 'Grande', priceDeltaCents: 0 },
              { name: 'Família', priceDeltaCents: 1800 },
            ],
          },
          { name: 'Pizza calabresa', description: 'Calabresa, cebola e mussarela.', priceCents: 4800 },
          { name: 'Pizza portuguesa', description: 'Presunto, ovo, ervilha, cebola e mussarela.', priceCents: 5200 },
        ],
      },
      {
        name: 'Bebidas',
        products: [
          { name: 'Refrigerante lata', description: 'Lata de 350 ml.', priceCents: 800 },
          { name: 'Suco de uva', description: 'Jarra de 500 ml.', priceCents: 1400 },
        ],
      },
    ],
  },
  {
    slug: 'hamburgueria-do-largo',
    name: 'Hamburgueria do Largo',
    ownerEmail: 'carla@hamburgueria.test',
    ownerName: 'Carla Hambúrguer',
    description: 'Smash burgers, batata rústica e molhos da casa.',
    city: 'São Paulo',
    postalCode: '01310200',
    street: 'Rua Augusta',
    number: '420',
    neighborhood: 'Consolação',
    phone: '11988887777',
    minOrderCents: 2500,
    prepTimeMinutes: 20,
    feeCents: 900,
    etaMinutes: 35,
    categories: [
      {
        name: 'Burgers',
        products: [
          { name: 'Smash clássico', description: 'Blend 160 g, queijo e pão brioche.', priceCents: 3200, featured: true },
          { name: 'Smash duplo', description: 'Dois blends, cheddar e picles.', priceCents: 3900 },
          { name: 'Batata rústica', description: 'Porção com alecrim e maionese.', priceCents: 1800 },
        ],
      },
      {
        name: 'Bebidas',
        products: [{ name: 'Milk-shake', description: 'Chocolate, 400 ml.', priceCents: 1600 }],
      },
    ],
  },
  {
    slug: 'sushi-da-vila',
    name: 'Sushi da Vila',
    ownerEmail: 'kenji@sushi.test',
    ownerName: 'Kenji Nakamura',
    description: 'Combinados, temakis e sunomono feitos na hora.',
    city: 'São Paulo',
    postalCode: '04001000',
    street: 'Rua da Consolação',
    number: '1800',
    neighborhood: 'Cerqueira César',
    phone: '11977776666',
    minOrderCents: 4000,
    prepTimeMinutes: 35,
    feeCents: 1200,
    etaMinutes: 50,
    categories: [
      {
        name: 'Combinados',
        products: [
          { name: 'Combinado 16 peças', description: 'Niguiri, uramaki e hot.', priceCents: 6200, featured: true },
          { name: 'Temaki salmão', description: 'Salmão, cream cheese e cebolinha.', priceCents: 2800 },
          { name: 'Sunomono', description: 'Salada de pepino agridoce.', priceCents: 1600 },
        ],
      },
    ],
  },
  {
    slug: 'acai-da-praca',
    name: 'Açaí da Praça',
    ownerEmail: 'bia@acai.test',
    ownerName: 'Bia Açaí',
    description: 'Açaí batido na hora, com frutas e granola.',
    city: 'São Paulo',
    postalCode: '01311000',
    street: 'Rua Haddock Lobo',
    number: '90',
    neighborhood: 'Cerqueira César',
    phone: '11966665555',
    minOrderCents: 1500,
    prepTimeMinutes: 10,
    feeCents: 400,
    etaMinutes: 20,
    categories: [
      {
        name: 'Tigelas',
        products: [
          { name: 'Açaí 300 ml', description: 'Açaí, granola e banana.', priceCents: 1600, featured: true },
          { name: 'Açaí 500 ml', description: 'Açaí, morango, leite ninho e granola.', priceCents: 2200 },
          { name: 'Vitamina de banana', description: 'Banana, leite e aveia.', priceCents: 1400 },
        ],
      },
    ],
  },
  {
    slug: 'cantina-da-nona',
    name: 'Cantina da Nona',
    ownerEmail: 'lucia@cantina.test',
    ownerName: 'Lúcia Romano',
    description: 'Massas frescas, molho de tomate e lasanha de domingo.',
    city: 'São Paulo',
    postalCode: '01414001',
    street: 'Alameda Santos',
    number: '700',
    neighborhood: 'Jardim Paulista',
    phone: '1132140000',
    minOrderCents: 3000,
    prepTimeMinutes: 25,
    feeCents: 800,
    etaMinutes: 45,
    categories: [
      {
        name: 'Massas',
        products: [
          { name: 'Espaguete à bolonhesa', description: 'Molho de tomate e carne moída.', priceCents: 3600, featured: true },
          { name: 'Lasanha bolonhesa', description: 'Camadas de massa, molho e queijo.', priceCents: 4200 },
          { name: 'Nhoque ao sugo', description: 'Nhoque de batata com molho de tomate.', priceCents: 3400 },
        ],
      },
    ],
  },
];

async function seedStorefront(
  db: ReturnType<typeof createPrismaClient>,
  planId: string,
  current: {
    padaria: StoreRecord;
    pizzaria: StoreRecord;
    padariaOwnerId: string;
    pizzariaOwnerId: string;
    passwordHash: string;
  },
) {
  const knownOwners = new Map<string, string>([
    ['maria@padaria.test', current.padariaOwnerId],
    ['joao@pizzaria.test', current.pizzariaOwnerId],
  ]);
  const stores: Record<string, StoreRecord> = {
    'padaria-do-bairro': current.padaria,
    'pizzaria-da-esquina': current.pizzaria,
  };
  for (const store of [...SHOWCASE, ...EXTRA_SHOWCASE]) {
    let ownerId = knownOwners.get(store.ownerEmail);
    if (!ownerId) {
      const owner = await upsertUser(db, {
        email: store.ownerEmail,
        name: store.ownerName,
        passwordHash: current.passwordHash,
        status: 'ACTIVE',
      });
      ownerId = owner.id;
      knownOwners.set(store.ownerEmail, ownerId);
    }
    const saved = await restaurant(db, planId, ownerId, store);
    stores[saved.slug] = saved;
    let sort = 0;
    for (const category of store.categories) {
      if (sort === 0) await renamePlaceholderCategory(db, saved.id, category.name);
      const savedCategory = await ensureCategory(db, saved, category.name, sort);
      let productSort = 0;
      for (const item of category.products) {
        await ensureProduct(db, saved, savedCategory.id, item, productSort);
        productSort += 1;
      }
      sort += 1;
    }
  }
  for (const [slug, categories] of Object.entries(MENU_ADDITIONS)) {
    const saved = stores[slug];
    if (!saved) continue;
    let sort = 10;
    for (const category of categories) {
      const savedCategory = await ensureCategory(db, saved, category.name, sort);
      let productSort = 0;
      for (const item of category.products) {
        await ensureProduct(db, saved, savedCategory.id, item, productSort);
        productSort += 1;
      }
      sort += 1;
    }
  }
  return {
    padaria: stores['padaria-do-bairro']!,
    pizzaria: stores['pizzaria-da-esquina']!,
    hamburgueria: stores['hamburgueria-do-largo']!,
    sushi: stores['sushi-da-vila']!,
    acai: stores['acai-da-praca']!,
    cantina: stores['cantina-da-nona']!,
  };
}

async function renamePlaceholderCategory(db: ReturnType<typeof createPrismaClient>, restaurantId: string, nextName: string) {
  const placeholder = await db.category.findFirst({ where: { restaurantId, name: 'Destaques', deletedAt: null } });
  if (!placeholder) return;
  const target = await db.category.findFirst({ where: { restaurantId, name: nextName, deletedAt: null } });
  if (target) return;
  await db.category.update({ where: { id: placeholder.id }, data: { name: nextName, sortOrder: 0 } });
}

async function ensureCategory(
  db: ReturnType<typeof createPrismaClient>,
  store: StoreRecord,
  name: string,
  sortOrder: number,
) {
  const existing = await db.category.findFirst({ where: { restaurantId: store.id, name, deletedAt: null } });
  if (existing) {
    return db.category.update({ where: { id: existing.id }, data: { sortOrder, active: true } });
  }
  return db.category.create({
    data: { id: id(), tenantId: store.tenantId, restaurantId: store.id, name, sortOrder, active: true },
  });
}

async function ensureProduct(
  db: ReturnType<typeof createPrismaClient>,
  store: StoreRecord,
  categoryId: string,
  item: CatalogProduct,
  sortOrder: number,
) {
  const existing = await db.product.findFirst({ where: { restaurantId: store.id, name: item.name, deletedAt: null } });
  const saved = existing
    ? await db.product.update({
        where: { id: existing.id },
        data: {
          categoryId,
          description: item.description,
          priceCents: item.priceCents,
          featured: item.featured ?? false,
          sortOrder,
          active: true,
        },
      })
    : await db.product.create({
        data: {
          id: id(),
          tenantId: store.tenantId,
          restaurantId: store.id,
          categoryId,
          name: item.name,
          description: item.description,
          priceCents: item.priceCents,
          featured: item.featured ?? false,
          sortOrder,
          active: true,
        },
      });
  if (item.modifiers?.length) await ensureSizeGroup(db, store.tenantId, saved.id, item.modifiers);
  return saved;
}

async function ensureSizeGroup(
  db: ReturnType<typeof createPrismaClient>,
  tenantId: string,
  productId: string,
  options: Array<{ name: string; priceDeltaCents: number }>,
) {
  const existing = await db.modifierGroup.findFirst({ where: { productId, name: 'Tamanho' } });
  const group =
    existing ??
    (await db.modifierGroup.create({
      data: { id: id(), tenantId, productId, name: 'Tamanho', minSelect: 1, maxSelect: 1, required: true, sortOrder: 0 },
    }));
  let sortOrder = 0;
  for (const option of options) {
    const saved = await db.modifierOption.findFirst({ where: { groupId: group.id, name: option.name } });
    if (saved) {
      await db.modifierOption.update({
        where: { id: saved.id },
        data: { priceDeltaCents: option.priceDeltaCents, active: true, sortOrder },
      });
    } else {
      await db.modifierOption.create({
        data: {
          id: id(),
          groupId: group.id,
          name: option.name,
          priceDeltaCents: option.priceDeltaCents,
          active: true,
          sortOrder,
        },
      });
    }
    sortOrder += 1;
  }
}

async function seedCustomerHome(
  db: ReturnType<typeof createPrismaClient>,
  customerId: string,
  padariaId: string,
  pizzariaId: string,
) {
  const address = await db.address.findFirst({ where: { userId: customerId, deletedAt: null, label: 'Casa' } });
  if (!address) {
    await db.address.create({
      data: {
        id: id(),
        userId: customerId,
        label: 'Casa',
        street: 'Avenida Paulista',
        number: '1578',
        neighborhood: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
        postalCode: '01310200',
        reference: 'Portaria da frente',
        isPrimary: true,
      },
    });
  }
  await db.favorite.upsert({
    where: { userId_restaurantId: { userId: customerId, restaurantId: padariaId } },
    update: {},
    create: { userId: customerId, restaurantId: padariaId },
  });
  await db.favorite.upsert({
    where: { userId_restaurantId: { userId: customerId, restaurantId: pizzariaId } },
    update: {},
    create: { userId: customerId, restaurantId: pizzariaId },
  });
}

async function seedSampleOrders(
  db: ReturnType<typeof createPrismaClient>,
  input: {
    customerId: string;
    anaId: string;
    pedroId: string;
    courierId: string;
    stores: {
      padaria: StoreRecord;
      pizzaria: StoreRecord;
      hamburgueria: StoreRecord;
      sushi: StoreRecord;
      acai: StoreRecord;
      cantina: StoreRecord;
    };
  },
) {
  const address = {
    snapshotStreet: 'Avenida Paulista',
    snapshotNumber: '1578',
    snapshotNeighborhood: 'Bela Vista',
    snapshotCity: 'São Paulo',
    snapshotState: 'SP',
    snapshotPostalCode: '01310200',
    snapshotReference: 'Portaria da frente',
  };
  await placeDemoOrder(db, {
    key: 'seed-padaria-entregue',
    customerId: input.customerId,
    store: input.stores.padaria,
    status: 'DELIVERED',
    productName: 'Pão na chapa',
    quantity: 2,
    extraName: 'Café coado',
    deliveryFeeCents: 500,
    hoursAgo: 26,
    review: { rating: 5, comment: 'Pão quentinho e o café veio no ponto.' },
    address,
  });
  await placeDemoOrder(db, {
    key: 'seed-padaria-pedro',
    customerId: input.pedroId,
    store: input.stores.padaria,
    status: 'DELIVERED',
    productName: 'Coxinha',
    quantity: 2,
    deliveryFeeCents: 500,
    hoursAgo: 50,
    review: { rating: 4, comment: 'Salgados bons, chegou um pouco frio.' },
    address,
  });
  await placeDemoOrder(db, {
    key: 'seed-pizzaria-preparo',
    customerId: input.customerId,
    store: input.stores.pizzaria,
    status: 'PREPARING',
    productName: 'Pizza mussarela',
    quantity: 1,
    deliveryFeeCents: 700,
    hoursAgo: 1,
    address,
  });
  await placeDemoOrder(db, {
    key: 'seed-pizzaria-ana',
    customerId: input.anaId,
    store: input.stores.pizzaria,
    status: 'DELIVERED',
    productName: 'Pizza calabresa',
    quantity: 1,
    deliveryFeeCents: 700,
    hoursAgo: 30,
    review: { rating: 5, comment: 'Massa fina e bem assada.' },
    address,
  });
  await placeDemoOrder(db, {
    key: 'seed-burger-rota',
    customerId: input.customerId,
    store: input.stores.hamburgueria,
    status: 'OUT_FOR_DELIVERY',
    productName: 'Smash clássico',
    quantity: 1,
    extraName: 'Batata rústica',
    deliveryFeeCents: 900,
    hoursAgo: 1,
    courierId: input.courierId,
    address,
  });
  await placeDemoOrder(db, {
    key: 'seed-sushi-ana',
    customerId: input.anaId,
    store: input.stores.sushi,
    status: 'DELIVERED',
    productName: 'Combinado 16 peças',
    quantity: 1,
    deliveryFeeCents: 1200,
    hoursAgo: 72,
    review: { rating: 5, comment: 'Peixe fresco e combinado bem montado.' },
    address,
  });
  await placeDemoOrder(db, {
    key: 'seed-acai-pedro',
    customerId: input.pedroId,
    store: input.stores.acai,
    status: 'DELIVERED',
    productName: 'Açaí 500 ml',
    quantity: 1,
    deliveryFeeCents: 400,
    hoursAgo: 12,
    review: { rating: 4, comment: 'Cremoso, com bastante granola.' },
    address,
  });
  await placeDemoOrder(db, {
    key: 'seed-cantina-ana',
    customerId: input.anaId,
    store: input.stores.cantina,
    status: 'CONFIRMED',
    productName: 'Lasanha bolonhesa',
    quantity: 1,
    deliveryFeeCents: 800,
    hoursAgo: 2,
    address,
  });
  for (const store of Object.values(input.stores)) {
    const reviews = await db.review.findMany({ where: { restaurantId: store.id, status: 'VISIBLE' } });
    await db.restaurant.update({
      where: { id: store.id },
      data: {
        ratingSum: reviews.reduce((sum, review) => sum + review.rating, 0),
        ratingCount: reviews.length,
      },
    });
  }
}

async function placeDemoOrder(
  db: ReturnType<typeof createPrismaClient>,
  input: {
    key: string;
    customerId: string;
    store: StoreRecord;
    status: 'DELIVERED' | 'PREPARING' | 'READY' | 'OUT_FOR_DELIVERY' | 'CONFIRMED';
    productName: string;
    quantity: number;
    extraName?: string;
    deliveryFeeCents: number;
    hoursAgo: number;
    review?: { rating: number; comment: string };
    courierId?: string;
    address: {
      snapshotStreet: string;
      snapshotNumber: string;
      snapshotNeighborhood: string;
      snapshotCity: string;
      snapshotState: string;
      snapshotPostalCode: string;
      snapshotReference: string;
    };
  },
) {
  const existing = await db.order.findUnique({
    where: { customerId_idempotencyKey: { customerId: input.customerId, idempotencyKey: input.key } },
  });
  if (existing) return;
  const product = await db.product.findFirst({ where: { restaurantId: input.store.id, name: input.productName, deletedAt: null } });
  if (!product) return;
  const extra = input.extraName
    ? await db.product.findFirst({ where: { restaurantId: input.store.id, name: input.extraName, deletedAt: null } })
    : null;
  const lines = [
    { product, quantity: input.quantity },
    ...(extra ? [{ product: extra, quantity: 1 }] : []),
  ];
  const subtotalCents = lines.reduce((sum, line) => sum + line.product.priceCents * line.quantity, 0);
  const platformFeeCents = Math.round(subtotalCents * 0.08);
  const totalCents = subtotalCents + input.deliveryFeeCents;
  const createdAt = new Date(Date.now() - input.hoursAgo * 60 * 60 * 1000);
  const orderId = id();
  const progress = { CONFIRMED: 1, PREPARING: 2, READY: 3, OUT_FOR_DELIVERY: 4, DELIVERED: 5 }[input.status];
  await db.order.create({
    data: {
      id: orderId,
      customerId: input.customerId,
      restaurantId: input.store.id,
      tenantId: input.store.tenantId,
      fulfillmentStatus: input.status,
      paymentStatus: 'APPROVED',
      fulfillmentMode: 'DELIVERY',
      subtotalCents,
      discountCents: 0,
      deliveryFeeCents: input.deliveryFeeCents,
      platformFeeCents,
      totalCents,
      estimatedMinutes: 40,
      idempotencyKey: input.key,
      ...input.address,
      confirmedAt: createdAt,
      preparingAt: progress >= 2 ? createdAt : null,
      readyAt: progress >= 3 ? createdAt : null,
      outForDeliveryAt: progress >= 4 ? createdAt : null,
      deliveredAt: progress >= 5 ? createdAt : null,
      createdAt,
      items: {
        create: lines.map((line) => ({
          id: id(),
          productId: line.product.id,
          name: line.product.name,
          description: line.product.description,
          priceCents: line.product.priceCents,
          quantity: line.quantity,
          lineTotalCents: line.product.priceCents * line.quantity,
        })),
      },
      history: {
        create: {
          id: id(),
          fromStatus: null,
          toStatus: input.status,
          actorRole: 'SEED',
          createdAt,
        },
      },
      payment: {
        create: {
          id: id(),
          status: 'APPROVED',
          amountCents: totalCents,
          idempotencyKey: input.key,
          approvedAt: createdAt,
          createdAt,
        },
      },
    },
  });
  if (input.courierId && input.status === 'OUT_FOR_DELIVERY') {
    await db.delivery.create({
      data: {
        id: id(),
        orderId,
        courierUserId: input.courierId,
        status: 'PICKED_UP',
        assignedAt: createdAt,
        acceptedAt: createdAt,
        pickedUpAt: createdAt,
      },
    });
  }
  if (input.review && input.status === 'DELIVERED') {
    await db.review.create({
      data: {
        id: id(),
        orderId,
        restaurantId: input.store.id,
        customerId: input.customerId,
        rating: input.review.rating,
        comment: input.review.comment,
        status: 'VISIBLE',
        createdAt,
      },
    });
  }
}

const CROWD_CUSTOMERS = [
  ['lucia.mendes@deliup.test', 'Lúcia Mendes'],
  ['rafael.costa@deliup.test', 'Rafael Costa'],
  ['camila.nunes@deliup.test', 'Camila Nunes'],
  ['diego.alves@deliup.test', 'Diego Alves'],
  ['fernanda.rocha@deliup.test', 'Fernanda Rocha'],
  ['gustavo.pires@deliup.test', 'Gustavo Pires'],
  ['helena.martins@deliup.test', 'Helena Martins'],
  ['igor.santos@deliup.test', 'Igor Santos'],
  ['julia.ferreira@deliup.test', 'Júlia Ferreira'],
  ['marcos.oliveira@deliup.test', 'Marcos Oliveira'],
  ['patricia.dias@deliup.test', 'Patrícia Dias'],
  ['renato.gomes@deliup.test', 'Renato Gomes'],
] as const;

const REVIEW_COMMENTS = [
  'Chegou quente e bem embalado.',
  'Porção generosa, pediria de novo.',
  'Sabor da casa, no ponto.',
  'Entrega rápida e comida caprichada.',
  'Bom custo, repetiria o pedido.',
  'Foto do cardápio bate com o que chegou.',
  'Tempero na medida e embalagem firme.',
  'Atendimento da loja foi atencioso.',
];

async function seedCrowd(db: ReturnType<typeof createPrismaClient>, passwordHash: string, demoCustomerId: string) {
  const customers = [];
  for (const [email, name] of CROWD_CUSTOMERS) {
    customers.push(await upsertUser(db, { email, name, passwordHash, status: 'ACTIVE' }));
  }
  const restaurants = await db.restaurant.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { name: 'asc' },
    include: { products: { where: { deletedAt: null, active: true }, orderBy: { sortOrder: 'asc' }, take: 3 } },
  });
  const address = {
    snapshotStreet: 'Avenida Paulista',
    snapshotNumber: '1578',
    snapshotNeighborhood: 'Bela Vista',
    snapshotCity: 'São Paulo',
    snapshotState: 'SP',
    snapshotPostalCode: '01310200',
    snapshotReference: 'Portaria da frente',
  };
  const statuses = ['DELIVERED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'CONFIRMED'] as const;
  let index = 0;
  for (const restaurant of restaurants) {
    const product = restaurant.products[0];
    const extra = restaurant.products[1];
    if (!product) continue;
    const store = { id: restaurant.id, tenantId: restaurant.tenantId, slug: restaurant.slug };
    const buyer = customers[index % customers.length]!;
    const other = customers[(index + 5) % customers.length]!;
    await placeDemoOrder(db, {
      key: `seed-crowd-${restaurant.slug}-entregue`,
      customerId: buyer.id,
      store,
      status: 'DELIVERED',
      productName: product.name,
      extraName: extra?.name,
      quantity: 1,
      deliveryFeeCents: 700,
      hoursAgo: 6 + (index % 80),
      review: { rating: index % 5 === 0 ? 4 : 5, comment: REVIEW_COMMENTS[index % REVIEW_COMMENTS.length]! },
      address,
    });
    const status = statuses[index % statuses.length]!;
    await placeDemoOrder(db, {
      key: `seed-crowd-${restaurant.slug}-andamento`,
      customerId: other.id,
      store,
      status,
      productName: product.name,
      quantity: 1 + (index % 2),
      deliveryFeeCents: 700,
      hoursAgo: status === 'DELIVERED' ? 30 + (index % 40) : 1,
      review: status === 'DELIVERED' ? { rating: 5, comment: REVIEW_COMMENTS[(index + 3) % REVIEW_COMMENTS.length]! } : undefined,
      address,
    });
    const coupon = await db.coupon.findFirst({ where: { restaurantId: restaurant.id, code: 'PRIMEIRA', deletedAt: null } });
    if (!coupon) {
      await db.coupon.create({
        data: {
          id: id(),
          tenantId: restaurant.tenantId,
          restaurantId: restaurant.id,
          code: 'PRIMEIRA',
          type: 'PERCENT',
          percentBps: 1000,
          startsAt: new Date('2020-01-01'),
          endsAt: new Date('2035-01-01'),
          maxPerCustomer: 1,
          minSubtotalCents: 2000,
          active: true,
        },
      });
    }
    if (index % 3 === 0) {
      await db.favorite.upsert({
        where: { userId_restaurantId: { userId: demoCustomerId, restaurantId: restaurant.id } },
        update: {},
        create: { userId: demoCustomerId, restaurantId: restaurant.id },
      });
    }
    index += 1;
  }
  const all = await db.restaurant.findMany({ select: { id: true } });
  for (const restaurant of all) {
    const reviews = await db.review.findMany({ where: { restaurantId: restaurant.id, status: 'VISIBLE' } });
    await db.restaurant.update({
      where: { id: restaurant.id },
      data: {
        ratingSum: reviews.reduce((sum, review) => sum + review.rating, 0),
        ratingCount: reviews.length,
      },
    });
  }
}

const FOOD_FILES = [
  'Açaí.jpg',
  'Coxinha.jpg',
  'Pão_de_queijo.jpg',
  'Pastel.jpg',
  'Feijoada_01.jpg',
  'Brigadeiro.jpg',
  'Brownie.jpg',
  'Croissant_2.jpg',
  'Yakisoba.jpg',
  'Shawarma.jpg',
  'Eq_it-na_pizza-margherita_sep2005_sml.jpg',
  'Cheeseburger.jpg',
  'Sushi_platter.jpg',
  'Spaghetti_al_pomodoro.jpg',
  'Lasagne.jpg',
  'French_Fries.JPG',
  'Tacos_de_carnitas.jpg',
  'Fried-Chicken-Set.jpg',
  'Shrimp_cocktail.jpg',
  'Churrasco.jpg',
  'Beef_fillet_steak_with_mushrooms.jpg',
  'Rice_and_beans.jpg',
  'A_small_cup_of_coffee.JPG',
  'Orange_juice_1.jpg',
  'Coca-Cola_glass_bottle.jpg',
  'Waffle.jpg',
  'Crêpe.jpg',
  'Donut.jpg',
  'Chicken_tikka_masala.jpg',
  'Tomato_soup.jpg',
  'Salad_platter.jpg',
  'Icecream.jpg',
  'Pound_layer_cake.jpg',
  'Sandwich.jpg',
  'Fresh_made_bread_05.jpg',
] as const;

const PHOTO_RULES: Array<{ keys: string[]; file: (typeof FOOD_FILES)[number] }> = [
  { keys: ['açaí', 'acai'], file: 'Açaí.jpg' },
  { keys: ['coxinha'], file: 'Coxinha.jpg' },
  { keys: ['pão de queijo', 'pao de queijo'], file: 'Pão_de_queijo.jpg' },
  { keys: ['pastel'], file: 'Pastel.jpg' },
  { keys: ['feijoada'], file: 'Feijoada_01.jpg' },
  { keys: ['brigadeiro'], file: 'Brigadeiro.jpg' },
  { keys: ['brownie'], file: 'Brownie.jpg' },
  { keys: ['croissant'], file: 'Croissant_2.jpg' },
  { keys: ['yakisoba', 'lámen', 'lamen', 'ramen', 'guioza', 'sashimi', 'hot roll'], file: 'Yakisoba.jpg' },
  { keys: ['shawarma', 'esfiha', 'kibe', 'homus'], file: 'Shawarma.jpg' },
  { keys: ['falafel'], file: 'Shawarma.jpg' },
  { keys: ['pizza', 'margherita', 'mussarela', 'calabresa', 'portuguesa'], file: 'Eq_it-na_pizza-margherita_sep2005_sml.jpg' },
  { keys: ['smash', 'hambúrguer', 'hamburguer', 'burger', 'cheeseburger'], file: 'Cheeseburger.jpg' },
  { keys: ['sushi', 'temaki', 'niguiri', 'combinado', 'sunomono'], file: 'Sushi_platter.jpg' },
  { keys: ['lasanha', 'lasagne'], file: 'Lasagne.jpg' },
  { keys: ['espaguete', 'bolonhesa', 'nhoque', 'macarrão', 'massa', 'bruschetta'], file: 'Spaghetti_al_pomodoro.jpg' },
  { keys: ['batata', 'fritas', 'onion'], file: 'French_Fries.JPG' },
  { keys: ['taco', 'nacho', 'burrito'], file: 'Tacos_de_carnitas.jpg' },
  { keys: ['frango frito', 'frango crocante', 'balde de frango'], file: 'Fried-Chicken-Set.jpg' },
  { keys: ['camarão', 'camarao', 'moqueca', 'peixe'], file: 'Shrimp_cocktail.jpg' },
  { keys: ['bife', 'ancho', 'filé', 'file'], file: 'Beef_fillet_steak_with_mushrooms.jpg' },
  { keys: ['churrasco', 'picanha', 'costela', 'espetinho', 'alcatra', 'torresmo'], file: 'Churrasco.jpg' },
  { keys: ['arroz', 'feijão', 'feijao', 'marmita', 'bife acebolado'], file: 'Rice_and_beans.jpg' },
  { keys: ['café', 'cafe', 'cappuccino', 'chocolate quente'], file: 'A_small_cup_of_coffee.JPG' },
  { keys: ['suco', 'laranja', 'vitamina', 'água de coco', 'agua de coco', 'chá gelado', 'cha gelado'], file: 'Orange_juice_1.jpg' },
  { keys: ['refrigerante', 'coca', 'água mineral', 'agua mineral', 'água com gás'], file: 'Coca-Cola_glass_bottle.jpg' },
  { keys: ['waffle'], file: 'Waffle.jpg' },
  { keys: ['crepe', 'panqueca'], file: 'Crêpe.jpg' },
  { keys: ['donut', 'rosquinha', 'sonho'], file: 'Donut.jpg' },
  { keys: ['curry', 'tikka', 'masala', 'naan', 'basmati'], file: 'Chicken_tikka_masala.jpg' },
  { keys: ['sopa', 'caldo', 'missoshiro'], file: 'Tomato_soup.jpg' },
  { keys: ['salada'], file: 'Salad_platter.jpg' },
  { keys: ['sorvete', 'gelato', 'milk-shake', 'milk shake'], file: 'Icecream.jpg' },
  { keys: ['bolo', 'torta', 'pudim', 'doce de leite'], file: 'Pound_layer_cake.jpg' },
  { keys: ['pão francês', 'pao frances', 'padaria', 'torrada'], file: 'Fresh_made_bread_05.jpg' },
  { keys: ['pão', 'pao', 'sanduíche', 'sanduiche', 'misto', 'wrap'], file: 'Sandwich.jpg' },
];

async function seedPhotos(db: ReturnType<typeof createPrismaClient>) {
  const storageRoot = resolve(process.cwd(), '../../apps/api/var/storage');
  const library = await loadFoodLibrary(resolve(process.cwd(), '../../apps/api/var/food-library'));
  const restaurants = await db.restaurant.findMany({
    include: { tenant: { include: { memberships: { where: { role: 'OWNER', status: 'ACTIVE' }, take: 1 } } } },
  });
  for (const restaurant of restaurants) {
    const ownerId = restaurant.tenant.memberships[0]?.userId;
    if (!ownerId || !restaurant.tenantId) continue;
    const bytes = matchPhoto(library, `${restaurant.name} ${restaurant.description ?? ''}`) ?? library.get('Sandwich.jpg')!;
    const assetId = await savePhoto(db, storageRoot, {
      assetId: restaurant.coverAssetId,
      tenantId: restaurant.tenantId,
      ownerUserId: ownerId,
      kind: 'COVER',
      bytes,
    });
    if (assetId !== restaurant.coverAssetId) {
      await db.restaurant.update({ where: { id: restaurant.id }, data: { coverAssetId: assetId } });
    }
  }
  const products = await db.product.findMany({
    where: { deletedAt: null },
    include: { restaurant: { include: { tenant: { include: { memberships: { where: { role: 'OWNER', status: 'ACTIVE' }, take: 1 } } } } } },
  });
  for (const product of products) {
    const ownerId = product.restaurant.tenant.memberships[0]?.userId;
    if (!ownerId) continue;
    const bytes =
      matchPhoto(library, `${product.name} ${product.description}`) ??
      matchPhoto(library, `${product.restaurant.name} ${product.restaurant.description ?? ''}`) ??
      library.get('Sandwich.jpg') ??
      library.values().next().value!;
    const assetId = await savePhoto(db, storageRoot, {
      assetId: product.imageAssetId,
      tenantId: product.tenantId,
      ownerUserId: ownerId,
      kind: 'PRODUCT',
      bytes,
    });
    if (assetId !== product.imageAssetId) {
      await db.product.update({ where: { id: product.id }, data: { imageAssetId: assetId } });
    }
  }
}

async function loadFoodLibrary(cacheDir: string) {
  await mkdir(cacheDir, { recursive: true });
  const library = new Map<string, Buffer>();
  for (const file of FOOD_FILES) {
    const path = resolve(cacheDir, file.replace(/[^\w.\-]+/g, '_'));
    try {
      const cached = await readFile(path);
      if (cached[0] === 0xff && cached[1] === 0xd8 && cached.length > 1000) {
        library.set(file, cached);
        continue;
      }
    } catch {
      // cache miss
    }
    const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=800`;
    let response: Response | undefined;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      response = await fetch(url, {
        headers: { 'User-Agent': 'DeliupDemo/1.0 (local development seed)' },
        redirect: 'follow',
      });
      if (response.ok) break;
      if (response.status !== 429 && response.status !== 503) break;
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 1500 * (attempt + 1)));
    }
    if (!response?.ok) throw new Error(`Foto não baixou: ${file} (${response?.status ?? 'sem resposta'})`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error(`Foto não é JPEG: ${file}`);
    await writeFile(path, bytes);
    library.set(file, bytes);
  }
  return library;
}

function matchPhoto(library: Map<string, Buffer>, label: string) {
  const text = label.toLowerCase();
  for (const rule of PHOTO_RULES) {
    if (rule.keys.some((key) => text.includes(key))) return library.get(rule.file);
  }
  return undefined;
}

async function savePhoto(
  db: ReturnType<typeof createPrismaClient>,
  storageRoot: string,
  input: { assetId: string | null; tenantId: string; ownerUserId: string; kind: 'COVER' | 'PRODUCT'; bytes: Buffer },
) {
  if (input.assetId) {
    const asset = await db.fileAsset.findUnique({ where: { id: input.assetId } });
    if (asset) {
      const path = resolve(storageRoot, asset.key);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, input.bytes);
      await db.fileAsset.update({
        where: { id: asset.id },
        data: { mime: 'image/jpeg', sizeBytes: input.bytes.length },
      });
      return asset.id;
    }
  }
  const assetId = id();
  const key = `${input.tenantId}/${assetId}`;
  const path = resolve(storageRoot, key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, input.bytes);
  await db.fileAsset.create({
    data: {
      id: assetId,
      tenantId: input.tenantId,
      ownerUserId: input.ownerUserId,
      kind: input.kind,
      key,
      mime: 'image/jpeg',
      sizeBytes: input.bytes.length,
    },
  });
  return assetId;
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
