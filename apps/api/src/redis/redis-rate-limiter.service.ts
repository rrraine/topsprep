import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from './redis.service.js';

export interface RateLimitResult {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}

/**
 * @description Shared Redis fixed-window rate-limit primitive: a per-namespace hit counter within
 * `windowMs`, and a separate block key (TTL = `blockDurationMs`) once `limit` is exceeded, so a
 * tripped caller stays blocked for the full backoff period regardless of when in the counting
 * window it tripped — not just until the counting window happens to expire. Backs both
 * `ThrottlerStorageRedisService` (IP dimension) and `AccountLoginThrottleGuard` (account
 * dimension); the two used to duplicate this logic and had drifted out of sync (the account
 * dimension had no block key at all). One implementation now, so they can't drift again.
 *
 * A rate limiter is an availability/abuse-prevention control, not a deny-by-default security one
 * — `checkAndIncrement()` never throws: a Redis error is logged and treated as "not blocked"
 * rather than letting a Redis outage cascade into blocking every caller.
 */
@Injectable()
export class RedisRateLimiterService {
  private readonly logger = new Logger(RedisRateLimiterService.name);

  constructor(private readonly redis: RedisService) {}

  async checkAndIncrement(
    namespace: string,
    key: string,
    windowMs: number,
    limit: number,
    blockDurationMs: number,
  ): Promise<RateLimitResult> {
    try {
      return await this.checkAndIncrementOrThrow(namespace, key, windowMs, limit, blockDurationMs);
    } catch (error) {
      this.logger.warn(
        `Redis unavailable for rate limiter "${namespace}" (key: ${key}) — failing open: ${(error as Error).message}`,
      );
      return {
        totalHits: 1,
        timeToExpire: Math.ceil(windowMs / 1000),
        isBlocked: false,
        timeToBlockExpire: 0,
      };
    }
  }

  private async checkAndIncrementOrThrow(
    namespace: string,
    key: string,
    windowMs: number,
    limit: number,
    blockDurationMs: number,
  ): Promise<RateLimitResult> {
    const blockKey = `throttle:blocked:${namespace}:${key}`;
    const blocked = await this.redis.get(blockKey);

    if (blocked !== null) {
      const hitsKey = `throttle:hits:${namespace}:${key}`;
      const totalHits = Number((await this.redis.get(hitsKey)) ?? limit + 1);
      const timeToBlockExpire = Math.max(0, Math.ceil((Number(blocked) - Date.now()) / 1000));
      return { totalHits, timeToExpire: 0, isBlocked: true, timeToBlockExpire };
    }

    const hitsKey = `throttle:hits:${namespace}:${key}`;
    const { count: totalHits, ttlMs } = await this.redis.incrementWithExpiry(hitsKey, windowMs);
    const timeToExpire = Math.ceil(ttlMs / 1000);

    if (totalHits > limit) {
      const blockExpiresAtMs = Date.now() + blockDurationMs;
      await this.redis.setWithTtl(blockKey, String(blockExpiresAtMs), blockDurationMs / 1000);
      return {
        totalHits,
        timeToExpire,
        isBlocked: true,
        timeToBlockExpire: Math.ceil(blockDurationMs / 1000),
      };
    }

    return { totalHits, timeToExpire, isBlocked: false, timeToBlockExpire: 0 };
  }
}
