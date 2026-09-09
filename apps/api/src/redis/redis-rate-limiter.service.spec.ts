import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { RedisRateLimiterService } from './redis-rate-limiter.service.js';
import { RedisService } from './redis.service.js';

describe('RedisRateLimiterService', () => {
  let service: RedisRateLimiterService;
  let redis: { checkRateLimit: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    redis = { checkRateLimit: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [RedisRateLimiterService, { provide: RedisService, useValue: redis }],
    }).compile();

    service = module.get(RedisRateLimiterService);
  });

  it('reports an unblocked hit under the limit', async () => {
    redis.checkRateLimit.mockResolvedValue({
      count: 3,
      ttlMs: 45_000,
      isBlocked: false,
      blockTtlMs: 0,
    });

    const result = await service.checkAndIncrement('default', 'key-1', 60_000, 5, 60_000);

    expect(redis.checkRateLimit).toHaveBeenCalledWith(
      'throttle:hits:default:key-1',
      'throttle:blocked:default:key-1',
      60_000,
      5,
      60_000,
    );
    expect(result).toEqual({
      totalHits: 3,
      timeToExpire: 45,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
  });

  it('reports a block, converting the block TTL to seconds', async () => {
    redis.checkRateLimit.mockResolvedValue({
      count: 6,
      ttlMs: 30_000,
      isBlocked: true,
      blockTtlMs: 120_000,
    });

    const result = await service.checkAndIncrement('default', 'key-1', 60_000, 5, 120_000);

    expect(result).toEqual({
      totalHits: 6,
      timeToExpire: 0,
      isBlocked: true,
      timeToBlockExpire: 120,
    });
  });

  it('fails open (not blocked) when Redis is unavailable', async () => {
    redis.checkRateLimit.mockRejectedValue(new Error('Connection is closed.'));

    const result = await service.checkAndIncrement('default', 'key-1', 60_000, 5, 120_000);

    expect(result).toEqual({
      totalHits: 1,
      timeToExpire: 60,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
  });
});
