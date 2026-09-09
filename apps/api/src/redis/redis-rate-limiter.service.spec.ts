import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { RedisRateLimiterService } from './redis-rate-limiter.service.js';
import { RedisService } from './redis.service.js';

describe('RedisRateLimiterService', () => {
  let service: RedisRateLimiterService;
  let redis: {
    get: ReturnType<typeof vi.fn>;
    setWithTtl: ReturnType<typeof vi.fn>;
    incrementWithExpiry: ReturnType<typeof vi.fn>;
  };

  const NOW_MS = 1_700_000_000_000;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW_MS);
    redis = { get: vi.fn(), setWithTtl: vi.fn(), incrementWithExpiry: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [RedisRateLimiterService, { provide: RedisService, useValue: redis }],
    }).compile();

    service = module.get(RedisRateLimiterService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports an unblocked hit under the limit', async () => {
    redis.get.mockResolvedValue(null); // no block key set
    redis.incrementWithExpiry.mockResolvedValue({ count: 3, ttlMs: 45_000 });

    const result = await service.checkAndIncrement('default', 'key-1', 60_000, 5, 60_000);

    expect(result).toEqual({
      totalHits: 3,
      timeToExpire: 45,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
  });

  it('blocks and writes a block key once the hit count exceeds the limit', async () => {
    redis.get.mockResolvedValue(null);
    redis.incrementWithExpiry.mockResolvedValue({ count: 6, ttlMs: 30_000 });

    const result = await service.checkAndIncrement('default', 'key-1', 60_000, 5, 120_000);

    expect(result).toEqual({
      totalHits: 6,
      timeToExpire: 30,
      isBlocked: true,
      timeToBlockExpire: 120,
    });
    expect(redis.setWithTtl).toHaveBeenCalledWith(
      'throttle:blocked:default:key-1',
      String(NOW_MS + 120_000),
      120,
    );
  });

  it('short-circuits to blocked without re-incrementing while an existing block is active', async () => {
    redis.get.mockImplementation(async (key: string) =>
      key.startsWith('throttle:blocked:') ? String(NOW_MS + 40_000) : '7',
    );

    const result = await service.checkAndIncrement('default', 'key-1', 60_000, 5, 120_000);

    expect(result).toEqual({
      totalHits: 7,
      timeToExpire: 0,
      isBlocked: true,
      timeToBlockExpire: 40,
    });
    expect(redis.incrementWithExpiry).not.toHaveBeenCalled();
  });

  it('keeps the block active for the full blockDuration even when tripped near the end of the counting window', async () => {
    // The 6th hit lands with only 1s left on the 60s counting window.
    redis.get.mockResolvedValue(null);
    redis.incrementWithExpiry.mockResolvedValue({ count: 6, ttlMs: 1_000 });

    const tripped = await service.checkAndIncrement('default', 'key-1', 60_000, 5, 120_000);
    expect(tripped.isBlocked).toBe(true);
    expect(tripped.timeToBlockExpire).toBe(120); // full backoff, not ~1s

    // Advance well past when the counting window would have expired, but still inside the block.
    vi.setSystemTime(NOW_MS + 30_000);
    redis.get.mockImplementation(async (key: string) =>
      key.startsWith('throttle:blocked:') ? String(NOW_MS + 120_000) : '6',
    );

    const stillBlocked = await service.checkAndIncrement('default', 'key-1', 60_000, 5, 120_000);
    expect(stillBlocked.isBlocked).toBe(true);
    expect(stillBlocked.timeToBlockExpire).toBe(90);
  });

  it('fails open (not blocked) when Redis is unavailable', async () => {
    redis.get.mockRejectedValue(new Error('Connection is closed.'));

    const result = await service.checkAndIncrement('default', 'key-1', 60_000, 5, 120_000);

    expect(result).toEqual({
      totalHits: 1,
      timeToExpire: 60,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
  });
});
