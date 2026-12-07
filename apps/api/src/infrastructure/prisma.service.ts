import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import type { AppEnv } from '@deliup/config';
import { createPrismaClient, PrismaClient } from '@deliup/database';
import { ENV } from '../env.token';

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly db: PrismaClient;

  constructor(@Inject(ENV) env: AppEnv) {
    this.db = createPrismaClient(env.DATABASE_URL);
  }

  async onModuleDestroy(): Promise<void> {
    await this.db.$disconnect();
  }
}
