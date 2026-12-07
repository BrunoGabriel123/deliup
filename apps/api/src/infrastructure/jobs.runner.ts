import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { AppEnv } from '@deliup/config';
import { Queue, Worker } from 'bullmq';
import { ENV } from '../env.token';
import { OrderingService } from '../modules/ordering/ordering.service';
import { PrismaService } from './prisma.service';
import { createQueue, publishPendingOutbox, startOutboxWorker } from './jobs';

@Injectable()
export class JobsRunner implements OnModuleInit, OnModuleDestroy {
  private queue?: Queue;
  private worker?: Worker;
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ordering: OrderingService,
    @Inject(ENV) private readonly env: AppEnv,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.env.EMBED_WORKER) return;
    this.queue = createQueue(this.env.REDIS_URL);
    this.worker = startOutboxWorker(this.prisma.db, this.env.REDIS_URL);
    this.timer = setInterval(() => {
      void publishPendingOutbox(this.prisma.db, this.queue!).catch(() => undefined);
      void this.ordering.expirePendingPayments().catch(() => undefined);
    }, 2000);
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.worker?.close();
    await this.queue?.close();
  }
}
