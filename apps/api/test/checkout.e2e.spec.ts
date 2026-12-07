import type { INestApplication } from '@nestjs/common';
import { createPrismaClient } from '@deliup/database';
import { uuidv7 } from '@deliup/utils';
import * as argon2 from 'argon2';
import request from 'supertest';
import { MailerService } from '../src/infrastructure/mailer.service';
import { bootApp, stopRedis } from './boot';

const password = 'senha-segura';

describe('checkout', () => {
  let app: INestApplication;
  const db = createPrismaClient(process.env.DATABASE_URL ?? 'postgresql://deliup@127.0.0.1:5433/deliup_test');

  beforeAll(async () => {
    app = await bootApp();
    await db.$executeRawUnsafe(`
      DO $$ DECLARE r RECORD; BEGIN
        FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations') LOOP
          EXECUTE 'TRUNCATE TABLE ' || quote_ident(r.tablename) || ' CASCADE';
        END LOOP;
      END $$;
    `);
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
    await stopRedis();
  });

  it('recalculates price, replays idempotency, declines without an order, and hides other tenants', async () => {
    const hash = await argon2.hash(password);
    const plan = await db.platformPlan.create({
      data: { id: uuidv7(), code: 'STARTER', name: 'Starter', monthlyPriceCents: 0, takeRateBps: 800 },
    });
    const left = await store('padaria', plan.id, 'maria@padaria.test', hash);
    const right = await store('pizzaria', plan.id, 'joao@pizzaria.test', hash);
    const registered = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      name: 'Cliente',
      email: 'cliente@deliup.test',
      password,
    });
    expect(registered.status).toBe(201);
    const mail = MailerService.inbox.find((item) => item.to === 'cliente@deliup.test');
    const token = mail?.text.match(/Token: (\S+)/)?.[1];
    expect(token).toBeTruthy();
    await request(app.getHttpServer()).post('/api/v1/auth/verify-email').send({ token }).expect(201);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'cliente@deliup.test',
      password,
    });
    expect(login.status).toBe(201);
    const access = login.body.accessToken as string;
    expect(login.body.refreshToken).toEqual(expect.any(String));

    const address = await request(app.getHttpServer())
      .post('/api/v1/me/addresses')
      .set('Authorization', `Bearer ${access}`)
      .send({
        street: 'Av Paulista',
        number: '1000',
        neighborhood: 'Bela Vista',
        city: 'São Paulo',
        state: 'SP',
        postalCode: '01310100',
      });
    expect(address.status).toBe(201);

    const quote = await request(app.getHttpServer())
      .post('/api/v1/checkout/quote')
      .set('Authorization', `Bearer ${access}`)
      .send({
        restaurantId: left.restaurantId,
        fulfillment: 'delivery',
        addressId: address.body.id,
        items: [{ productId: left.productId, quantity: 2 }],
      });
    expect(quote.status).toBe(201);
    expect(quote.body.subtotalCents).toBe(1600);
    expect(quote.body.deliveryFeeCents).toBe(500);
    expect(quote.body.totalCents).toBe(2100);

    const key = uuidv7();
    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${access}`)
      .set('Idempotency-Key', key)
      .send({
        restaurantId: left.restaurantId,
        fulfillment: 'delivery',
        addressId: address.body.id,
        paymentMethod: 'simulated',
        items: [{ productId: left.productId, quantity: 2 }],
      });
    expect(created.status).toBe(201);
    expect(created.body.payment.status).toBe('approved');
    const replay = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${access}`)
      .set('Idempotency-Key', key)
      .send({
        restaurantId: left.restaurantId,
        fulfillment: 'delivery',
        addressId: address.body.id,
        paymentMethod: 'simulated',
        items: [{ productId: left.productId, quantity: 2 }],
      });
    expect(replay.status).toBe(201);
    expect(replay.body).toEqual(created.body);
    expect(await db.order.count()).toBe(1);

    const declined = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${access}`)
      .set('Idempotency-Key', uuidv7())
      .send({
        restaurantId: left.restaurantId,
        fulfillment: 'pickup',
        payment: { outcome: 'DECLINED' },
        items: [{ productId: left.productId, quantity: 1 }],
      });
    expect(declined.status).toBe(402);
    expect(await db.order.count()).toBe(1);
    expect(await db.checkoutAttempt.count()).toBe(1);

    const otherOwner = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'joao@pizzaria.test',
      password,
    });
    const hidden = await request(app.getHttpServer())
      .get(`/api/v1/orders/${created.body.order.id}`)
      .set('Authorization', `Bearer ${otherOwner.body.accessToken}`);
    expect(hidden.status).toBe(404);
    const foreignQueue = await request(app.getHttpServer())
      .patch(`/api/v1/merchant/orders/${created.body.order.id}/status`)
      .set('Authorization', `Bearer ${otherOwner.body.accessToken}`)
      .set('X-Restaurant-Id', right.restaurantId)
      .send({ status: 'CONFIRMED' });
    expect(foreignQueue.status).toBe(404);

    const owner = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'maria@padaria.test',
      password,
    });
    const illegal = await request(app.getHttpServer())
      .patch(`/api/v1/merchant/orders/${created.body.order.id}/status`)
      .set('Authorization', `Bearer ${owner.body.accessToken}`)
      .set('X-Restaurant-Id', left.restaurantId)
      .send({ status: 'DELIVERED' });
    expect(illegal.status).toBe(409);

    const conflict = await request(app.getHttpServer())
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${access}`)
      .send({ restaurantId: left.restaurantId, item: { productId: left.productId, quantity: 1 } });
    expect(conflict.status).toBe(201);
    const other = await request(app.getHttpServer())
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${access}`)
      .send({ restaurantId: right.restaurantId, item: { productId: right.productId, quantity: 1 } });
    expect(other.status).toBe(409);
    expect(other.body.code).toBe('CART_RESTAURANT_CONFLICT');
  });

  async function store(slug: string, planId: string, email: string, passwordHash: string) {
    const user = await db.user.create({
      data: { id: uuidv7(), name: slug, email, passwordHash, status: 'ACTIVE', emailVerifiedAt: new Date() },
    });
    const tenantId = uuidv7();
    const restaurantId = uuidv7();
    await db.tenant.create({ data: { id: tenantId, name: slug } });
    await db.membership.create({
      data: { id: uuidv7(), tenantId, userId: user.id, role: 'OWNER', status: 'ACTIVE' },
    });
    await db.restaurant.create({
      data: {
        id: restaurantId,
        tenantId,
        planId,
        slug,
        name: slug,
        status: 'ACTIVE',
        street: 'Rua 1',
        number: '10',
        neighborhood: 'Centro',
        city: 'São Paulo',
        state: 'SP',
        postalCode: '01310100',
        approvedAt: new Date(),
      },
    });
    await db.restaurantSchedule.createMany({
      data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
        id: uuidv7(),
        restaurantId,
        weekday,
        openTime: '00:00',
        closeTime: '23:59',
      })),
    });
    await db.deliveryZone.create({
      data: {
        id: uuidv7(),
        restaurantId,
        name: 'Centro',
        cepStart: '01000000',
        cepEnd: '05999999',
        feeCents: 500,
        etaMinutes: 30,
      },
    });
    const category = await db.category.create({
      data: { id: uuidv7(), tenantId, restaurantId, name: 'Cardápio' },
    });
    const product = await db.product.create({
      data: { id: uuidv7(), tenantId, restaurantId, categoryId: category.id, name: 'Item', priceCents: 800 },
    });
    return { restaurantId, productId: product.id };
  }
});
