import { Injectable } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { RedisService } from './redis.service.js';

// `@nestjs/throttler` doesn't re-export this type from its package root (only the
// `ThrottlerStorage` interface that references it) — declared locally to avoid importing from the
// package's internal `dist/` path.
interface ThrottlerStorageRecord {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}

/**
 * @description Redis-backed `ThrottlerStorage` for `@nestjs/throttler`, replacing its default
 * in-memory storage so rate-limit counters survive a restart and are shared across instances
 * (docs/ARCHITECTURE.md §5 — Redis holds rate-limit counters, ephemeral by design). Reproduces
 * the same hit-count/block semantics as the library's own `ThrottlerStorageService`
 * (`@nestjs/throttler/dist/throttler.service.js`): a per-throttler hit counter within `ttl`, and
 * a separate block flag (TTL = `blockDuration`) once `limit` is exceeded.
 */
@Injectable()
export class ThrottlerStorageRedisService implements ThrottlerStorage {
  constructor(private readonly redis: RedisService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const blockKey = `throttle:blocked:${throttlerName}:${key}`;
    const blocked = await this.redis.get(blockKey);

    if (blocked !== null) {
      const hitsKey = `throttle:hits:${throttlerName}:${key}`;
      const totalHits = Number((await this.redis.get(hitsKey)) ?? limit + 1);
      const timeToBlockExpire = Math.max(0, Math.ceil((Number(blocked) - Date.now()) / 1000));
      return { totalHits, timeToExpire: 0, isBlocked: true, timeToBlockExpire };
    }

    const hitsKey = `throttle:hits:${throttlerName}:${key}`;
    const { count: totalHits, ttlMs } = await this.redis.incrementWithExpiry(hitsKey, ttl);
    const timeToExpire = Math.ceil(ttlMs / 1000);

    if (totalHits > limit) {
      const blockExpiresAtMs = Date.now() + blockDuration;
      await this.redis.setWithTtl(blockKey, String(blockExpiresAtMs), blockDuration / 1000);
      return {
        totalHits,
        timeToExpire,
        isBlocked: true,
        timeToBlockExpire: Math.ceil(blockDuration / 1000),
      };
    }

    return { totalHits, timeToExpire, isBlocked: false, timeToBlockExpire: 0 };
  }
}
