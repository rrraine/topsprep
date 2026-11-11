import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppConfigService } from '../config/app-config.service.js';

declare module 'ioredis' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- must match RedisCommander's own arity for declaration merging
  interface RedisCommander<Context> {
    checkRateLimit(
      hitsKey: string,
      blockKey: string,
      windowMs: number,
      limit: number,
      blockDurationMs: number,
    ): Promise<[count: number, ttlMs: number, isBlocked: 0 | 1, blockTtlMs: number]>;
  }
}

// Fixed-window rate limiter, atomic in one round trip — the block check, the hit increment, and
// the block write all happen inside one Lua script, so concurrent requests right at the limit
// boundary can't race between "am I blocked?" and "increment my count" the way two separate
// commands would let them. Relies on Redis's own TTL tracking (PTTL) rather than timestamps
// computed in Node, so there's no clock-skew concern between this process and Redis.
const CHECK_RATE_LIMIT_SCRIPT = `
local hitsKey = KEYS[1]
local blockKey = KEYS[2]
local windowMs = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local blockDurationMs = tonumber(ARGV[3])

local blockTtl = redis.call('PTTL', blockKey)
if blockTtl and blockTtl > 0 then
  local hits = tonumber(redis.call('GET', hitsKey) or -1)
  if hits == -1 then hits = limit + 1 end
  return { hits, 0, 1, blockTtl }
end

local count = redis.call('INCR', hitsKey)
if count == 1 then
  redis.call('PEXPIRE', hitsKey, windowMs)
end
local ttl = redis.call('PTTL', hitsKey)

if count > limit then
  redis.call('SET', blockKey, '1', 'PX', blockDurationMs)
  return { count, ttl, 1, blockDurationMs }
end

return { count, ttl, 0, 0 }
`;

/**
 * @description Thin lifecycle-managed wrapper around a single shared `ioredis` connection.
 * Everything Redis-backed in this backend is ephemeral by design (docs/ARCHITECTURE.md §5 —
 * JWT revocation lists, rate-limit counters, session state; never a source of truth), so this
 * service deliberately exposes only the handful of string/TTL primitives those use cases need
 * rather than the full client surface.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;

  constructor(appConfig: AppConfigService) {
    // `lazyConnect` so construction never throws on an unreachable Redis — the connection is
    // opened explicitly in `onModuleInit`, where a failure is logged against this service
    // instead of surfacing as an opaque unhandled rejection during DI wiring.
    this.client = new Redis(appConfig.redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
    });
    this.client.on('error', (error: Error) =>
      this.logger.error(`Redis connection error: ${error.message}`),
    );
    this.client.defineCommand('checkRateLimit', {
      numberOfKeys: 2,
      lua: CHECK_RATE_LIMIT_SCRIPT,
    });
  }

  async onModuleInit(): Promise<void> {
    await this.client.connect();
    this.logger.log('Redis connection established');
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit();
  }

  /** @description Liveness probe — resolves `'PONG'` when the connection is healthy. */
  async ping(): Promise<string> {
    return this.client.ping();
  }

  /**
   * @description Sets `key` to `value` with a mandatory expiry, so a caller can never
   * accidentally write a key that outlives its purpose (every Redis key here is meant to
   * self-evict). A `ttlSeconds` of `0` or less is clamped to `1`.
   * @param key - Redis key.
   * @param value - String value to store.
   * @param ttlSeconds - Time to live in seconds; the key is gone once it elapses.
   */
  async setWithTtl(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.client.set(key, value, 'EX', Math.max(1, Math.ceil(ttlSeconds)));
  }

  /** @description Returns the value at `key`, or `null` if it is unset or has expired. */
  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  /** @description Returns `true` if `key` currently exists (i.e. is set and unexpired). */
  async exists(key: string): Promise<boolean> {
    return (await this.client.exists(key)) === 1;
  }

  /**
   * @description Atomically sets `key` to `value` (with TTL) and returns whatever value was
   * there immediately before, in one round trip (Redis `SET key value EX ttl GET`, Redis ≥ 6.2).
   * The read-and-swap primitive a caller needs when two concurrent writers must not both observe
   * "nothing to invalidate" the way a separate `get()` then `setWithTtl()` pair could race —
   * Redis serializes every command, so whichever `SET ... GET` reaches it second is guaranteed to
   * see the first one's write. Used by `PasswordResetService` to invalidate a superseded reset
   * token without a TOCTOU gap between reading the previous token and writing the new one.
   * @param key - Redis key.
   * @param value - String value to store.
   * @param ttlSeconds - Time to live in seconds; the key is gone once it elapses.
   */
  async setAndGetPrevious(key: string, value: string, ttlSeconds: number): Promise<string | null> {
    return this.client.set(key, value, 'EX', Math.max(1, Math.ceil(ttlSeconds)), 'GET');
  }

  /**
   * @description Sets `key` (with TTL) only if it doesn't already exist (Redis `SET NX EX`), in
   * one round trip. Returns `true` if this call wrote it, `false` if the key was already there.
   * The claim-once primitive for single-use tokens: two concurrent callers racing the same key
   * can't both get `true`, unlike a separate `exists()` then `setWithTtl()` pair.
   * @param key - Redis key.
   * @param value - String value to store.
   * @param ttlSeconds - Time to live in seconds; the key is gone once it elapses.
   */
  async setIfAbsent(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    const result = await this.client.set(
      key,
      value,
      'EX',
      Math.max(1, Math.ceil(ttlSeconds)),
      'NX',
    );
    return result === 'OK';
  }

  /**
   * @description Atomically reads and deletes `key` (Redis `GETDEL`), returning its value or
   * `null` if it was already unset/expired. For one-time-use tokens (e.g. an OAuth exchange
   * code) — a second call for the same key always returns `null`, so a code can't be replayed.
   */
  async takeOnce(key: string): Promise<string | null> {
    return this.client.getdel(key);
  }

  /**
   * @description Atomic fixed-window rate-limit check: increments `hitsKey` within `windowMs`
   * and, once `limit` is exceeded, sets `blockKey` for `blockDurationMs` — the primitive
   * `RedisRateLimiterService` builds on. The whole check-and-increment happens in a single Redis
   * round trip, so it can't race the way separate `get`/increment/`setWithTtl` calls could.
   * @param hitsKey - Redis key for the hit counter.
   * @param blockKey - Redis key marking an active block.
   * @param windowMs - Counting window in milliseconds, applied when the counter is first created.
   * @param limit - Hits allowed within the window before blocking.
   * @param blockDurationMs - How long a block lasts once triggered, in milliseconds.
   */
  async checkRateLimit(
    hitsKey: string,
    blockKey: string,
    windowMs: number,
    limit: number,
    blockDurationMs: number,
  ): Promise<{ count: number; ttlMs: number; isBlocked: boolean; blockTtlMs: number }> {
    const [count, ttlMs, isBlockedFlag, blockTtlMs] = await this.client.checkRateLimit(
      hitsKey,
      blockKey,
      Math.max(1, Math.ceil(windowMs)),
      limit,
      Math.max(1, Math.ceil(blockDurationMs)),
    );
    return { count, ttlMs, isBlocked: isBlockedFlag === 1, blockTtlMs };
  }

  /**
   * @description Read-only counterpart to `checkRateLimit` — returns `hitsKey`'s current count
   * and remaining TTL without incrementing anything. For a display-only caller (e.g. an AI-budget
   * indicator) that must never itself spend the quota it's reporting on.
   * @param hitsKey - The same hit-counter key `checkRateLimit` increments.
   */
  async peekHits(hitsKey: string): Promise<{ count: number; ttlMs: number }> {
    const [count, ttlMs] = await Promise.all([this.client.get(hitsKey), this.client.pttl(hitsKey)]);
    return { count: count ? Number(count) : 0, ttlMs: Math.max(0, ttlMs) };
  }
}
