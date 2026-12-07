import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RedisMemoryServer } from 'redis-memory-server';
import cookieParser from 'cookie-parser';
import { ProblemDetailsFilter } from '../src/common/problem.filter';
import { requestIdMiddleware } from '../src/common/request-id';

let redis: RedisMemoryServer | undefined;

export async function bootApp(): Promise<INestApplication> {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-must-be-32-characters';
  process.env.JWT_ACCESS_TTL = '15m';
  process.env.COOKIE_SECRET = 'test-cookie-secret';
  process.env.PAYMENTS_MODE = 'simulated';
  process.env.WEBHOOKS_ENABLED = 'false';
  process.env.WEBHOOK_SECRET = 'test-webhook-secret';
  process.env.MAIL_DRIVER = 'capture';
  process.env.EMBED_WORKER = 'false';
  process.env.SWAGGER_ENABLED = 'false';
  process.env.APP_URL = 'http://localhost:4000';
  process.env.CORS_ORIGINS = 'http://localhost:3000';
  process.env.DATABASE_URL ??= 'postgresql://deliup@127.0.0.1:5433/deliup_test';
  if (!process.env.REDIS_URL) {
    redis = await RedisMemoryServer.create();
    process.env.REDIS_URL = `redis://${await redis.getHost()}:${await redis.getPort()}`;
  }
  const { AppModule } = await import('../src/app.module');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.use(requestIdMiddleware);
  app.use(cookieParser('test-cookie-secret'));
  app.setGlobalPrefix('api/v1', { exclude: ['health/live', 'health/ready'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new ProblemDetailsFilter());
  await app.init();
  return app;
}

export async function stopRedis(): Promise<void> {
  await redis?.stop();
  redis = undefined;
}
