import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { RedisRateLimiterService } from './redis-rate-limiter.service.js';
import { ThrottlerStorageRedisService } from './throttler-storage-redis.service.js';

// The counter/block/fail-open logic itself is tested in redis-rate-limiter.service.spec.ts —
// this is a thin adapter, so this spec only checks it delegates with the right arguments and
// passes the result straight through.
describe('ThrottlerStorageRedisService', () => {
  let service: ThrottlerStorageRedisService;
  let rateLimiter: { checkAndIncrement: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    rateLimiter = { checkAndIncrement: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ThrottlerStorageRedisService,
        { provide: RedisRateLimiterService, useValue: rateLimiter },
      ],
    }).compile();

    service = module.get(ThrottlerStorageRedisService);
  });

  it('delegates to RedisRateLimiterService.checkAndIncrement with the throttler name as namespace', async () => {
    const expected = { totalHits: 3, timeToExpire: 45, isBlocked: false, timeToBlockExpire: 0 };
    rateLimiter.checkAndIncrement.mockResolvedValue(expected);

    const record = await service.increment('key-1', 60_000, 5, 120_000, 'default');

    expect(rateLimiter.checkAndIncrement).toHaveBeenCalledWith(
      'default',
      'key-1',
      60_000,
      5,
      120_000,
    );
    expect(record).toBe(expected);
  });
});
