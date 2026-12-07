import { Injectable } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { RedisService } from './redis.service';

@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly redis: RedisService) {}

  async increment(key: string, ttl: number, limit: number, blockDuration: number, throttlerName: string) {
    const hits = await this.redis.client.incr(key);
    if (hits === 1) await this.redis.client.pexpire(key, ttl);
    const pttl = await this.redis.client.pttl(key);
    const timeToExpire = Math.max(Math.ceil(pttl / 1000), 0);
    const isBlocked = hits > limit;
    if (isBlocked && blockDuration > 0) {
      await this.redis.client.set(`${throttlerName}:block:${key}`, '1', 'PX', blockDuration, 'NX');
    }
    return {
      totalHits: hits,
      timeToExpire,
      isBlocked,
      timeToBlockExpire: isBlocked ? Math.ceil(blockDuration / 1000) : 0,
    };
  }
}
