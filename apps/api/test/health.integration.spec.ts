import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bootApp, stopRedis } from './boot';

describe('health', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await bootApp();
  });

  afterAll(async () => {
    await app?.close();
    await stopRedis();
  });

  it('answers liveness without the database', async () => {
    const response = await request(app.getHttpServer()).get('/health/live');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('rejects unknown login fields', async () => {
    const response = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email: 'a@b.co',
      password: 'secret',
      extra: true,
    });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });
});
