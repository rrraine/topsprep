import { Injectable } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { RedisRateLimiterService } from './redis-rate-limiter.service.js';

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
 * (docs/ARCHITECTURE.md §5 — Redis holds rate-limit counters, ephemeral by design). Thin adapter
 * over `RedisRateLimiterService` — the actual counter/block/fail-open logic lives there, shared
 * with `AccountLoginThrottleGuard`'s account dimension, so the two can't drift out of sync on
 * backoff behavior the way they previously did.
 */
@Injectable()
export class ThrottlerStorageRedisService implements ThrottlerStorage {
  constructor(private readonly rateLimiter: RedisRateLimiterService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    return this.rateLimiter.checkAndIncrement(throttlerName, key, ttl, limit, blockDuration);
  }
}
