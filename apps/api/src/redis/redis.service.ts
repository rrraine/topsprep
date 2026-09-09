import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppConfigService } from '../config/app-config.service.js';

declare module 'ioredis' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- must match RedisCommander's own arity for declaration merging
  interface RedisCommander<Context> {
    incrementWithExpiry(key: string, windowMs: number): Promise<[count: number, ttlMs: number]>;
  }
}

// INCRs `key` and sets its expiry only on the request that creates it (count === 1), atomically —
// separate INCR then PEXPIRE calls would let a concurrent request land in between and either
// reset a counter's window it shouldn't, or leave a key with no expiry at all.
const INCREMENT_WITH_EXPIRY_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
return { count, ttl }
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
    this.client.defineCommand('incrementWithExpiry', {
      numberOfKeys: 1,
      lua: INCREMENT_WITH_EXPIRY_SCRIPT,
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
   * @description Atomically increments `key` (creating it at `1` if absent) and, only on
   * creation, sets its expiry to `windowMs` — the fixed-window counter primitive rate limiting
   * builds on. Concurrent callers never race a lost increment or an unexpiring key.
   * @param key - Redis key for the counter.
   * @param windowMs - Window length in milliseconds, applied only when the key is first created.
   * @returns The counter's new value and its current remaining TTL in milliseconds.
   */
  async incrementWithExpiry(
    key: string,
    windowMs: number,
  ): Promise<{ count: number; ttlMs: number }> {
    const [count, ttlMs] = await this.client.incrementWithExpiry(
      key,
      Math.max(1, Math.ceil(windowMs)),
    );
    return { count, ttlMs };
  }
}
