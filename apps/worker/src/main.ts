import './load-root-env.js';
import 'reflect-metadata';
import { loadEnv } from '@deliup/config';
import { createPrismaClient } from '@deliup/database';
import { createQueue, publishPendingOutbox, startOutboxWorker } from '@deliup/api/jobs';

async function main() {
  const env = loadEnv();
  const prisma = createPrismaClient(env.DATABASE_URL);
  const queue = createQueue(env.REDIS_URL);
  const worker = startOutboxWorker(prisma, env.REDIS_URL);
  const timer = setInterval(() => {
    void publishPendingOutbox(prisma, queue).catch((error: unknown) => {
      console.error('outbox publish failed', error);
    });
  }, 1000);
  const shutdown = async () => {
    clearInterval(timer);
    await worker.close();
    await queue.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

void main();
