import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import type { AppEnv } from '@deliup/config';
import Redis from 'ioredis';
import { ENV } from '../env.token';

@Injectable()
export class RedisService extends Redis implements OnModuleDestroy {
  constructor(@Inject(ENV) env: AppEnv) {
    super(env.REDIS_URL, { maxRetriesPerRequest: null });
  }

  async onModuleDestroy(): Promise<void> {
    await this.quit();
  }
}
