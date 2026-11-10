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
 * The check-and-increment itself is a single atomic Redis round trip (`RedisService.checkRateLimit`,
 * one Lua script), so concurrent callers can't race between the block check and the increment.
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
      const hitsKey = `throttle:hits:${namespace}:${key}`;
      const blockKey = `throttle:blocked:${namespace}:${key}`;
      const { count, ttlMs, isBlocked, blockTtlMs } = await this.redis.checkRateLimit(
        hitsKey,
        blockKey,
        windowMs,
        limit,
        blockDurationMs,
      );

      return {
        totalHits: count,
        timeToExpire: isBlocked ? 0 : Math.ceil(ttlMs / 1000),
        isBlocked,
        timeToBlockExpire: isBlocked ? Math.ceil(blockTtlMs / 1000) : 0,
      };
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

  /**
   * @description Read-only peek at a namespace/key's current hit count, without incrementing —
   * for a display-only budget indicator (e.g. the AI tokens-left bar) that must never itself
   * spend the quota it's reporting on. Never throws: a Redis error reads as "full budget" (zero
   * hits) rather than alarming the student with a false "no AI uses left" during an outage.
   */
  async peek(namespace: string, key: string): Promise<{ totalHits: number; timeToExpire: number }> {
    try {
      const hitsKey = `throttle:hits:${namespace}:${key}`;
      const { count, ttlMs } = await this.redis.peekHits(hitsKey);
      return { totalHits: count, timeToExpire: Math.ceil(ttlMs / 1000) };
    } catch (error) {
      this.logger.warn(
        `Redis unavailable for rate-limit peek "${namespace}" (key: ${key}) — reporting full budget: ${(error as Error).message}`,
      );
      return { totalHits: 0, timeToExpire: 0 };
    }
  }
}
