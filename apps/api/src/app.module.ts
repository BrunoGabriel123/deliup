import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { loadEnv } from '@deliup/config';
import { AdminGuard, JwtAuthGuard } from './common/guards';
import { ENV } from './env.token';
import { ApiController } from './http/api.controller';
import { JobsRunner } from './infrastructure/jobs.runner';
import { MailerService } from './infrastructure/mailer.service';
import { PrismaService } from './infrastructure/prisma.service';
import { RedisService } from './infrastructure/redis.service';
import { RedisThrottlerStorage } from './infrastructure/redis-throttler.storage';
import Redis from 'ioredis';
import { JwtStrategy } from './modules/auth/jwt.strategy';
import { CatalogService } from './modules/catalog/catalog.service';
import { DeliveryService } from './modules/delivery/delivery.service';
import { HealthController } from './modules/health/health.controller';
import { IdentityService } from './modules/identity/identity.service';
import { OrderingService } from './modules/ordering/ordering.service';
import { PlatformService } from './modules/platform/platform.service';
import { RealtimeGateway } from './modules/realtime/realtime.gateway';

const env = loadEnv();

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: env.JWT_ACCESS_SECRET,
      signOptions: { expiresIn: 900 },
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
      storage: new RedisThrottlerStorage(new Redis(env.REDIS_URL, { maxRetriesPerRequest: null })),
    }),
  ],
  controllers: [ApiController, HealthController],
  providers: [
    { provide: ENV, useValue: env },
    PrismaService,
    RedisService,
    MailerService,
    IdentityService,
    CatalogService,
    OrderingService,
    DeliveryService,
    PlatformService,
    RealtimeGateway,
    JwtStrategy,
    JobsRunner,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AdminGuard },
  ],
})
export class AppModule {}
