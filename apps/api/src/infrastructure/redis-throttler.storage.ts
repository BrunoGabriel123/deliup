import type { ThrottlerStorage } from '@nestjs/throttler';
import Redis from 'ioredis';

export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly redis: Redis) {}

  async increment(key: string, ttl: number, limit: number, blockDuration: number, throttlerName: string) {
    const hits = await this.redis.incr(key);
    if (hits === 1) await this.redis.pexpire(key, ttl);
    const pttl = await this.redis.pttl(key);
    const timeToExpire = Math.max(Math.ceil(pttl / 1000), 0);
    const isBlocked = hits > limit;
    if (isBlocked && blockDuration > 0) {
      await this.redis.set(`${throttlerName}:block:${key}`, '1', 'PX', blockDuration, 'NX');
    }
    return {
      totalHits: hits,
      timeToExpire,
      isBlocked,
      timeToBlockExpire: isBlocked ? Math.ceil(blockDuration / 1000) : 0,
    };
  }
}
