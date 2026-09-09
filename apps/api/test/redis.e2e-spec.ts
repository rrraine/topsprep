import { Test, TestingModule } from '@nestjs/testing';
import { AppConfigModule } from '../src/config/index.js';
import { RedisModule, RedisService } from '../src/redis/index.js';

// Requires a running Redis reachable via REDIS_URL (`docker compose -f infra/docker-compose.yml
// up -d`). Exercises RedisService.checkRateLimit directly against real Redis — the Lua script's
// atomicity, expiry, and block-persistence behavior can't be meaningfully proven against a mock.
// No ThrottlerModule/HTTP involved, so this is unaffected by NODE_ENV=test's rate-limit skip.
describe('RedisService.checkRateLimit (e2e)', () => {
  let module: TestingModule;
  let redis: RedisService;

  const uniqueKeys = (): { hitsKey: string; blockKey: string } => {
    const id = `${Date.now()}:${Math.random().toString(36).slice(2)}`;
    return { hitsKey: `test:throttle:hits:${id}`, blockKey: `test:throttle:blocked:${id}` };
  };

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppConfigModule, RedisModule],
    }).compile();
    // `.init()`/`.close()` (not a manual onModuleInit/onModuleDestroy call) so Nest runs
    // RedisService's lifecycle hooks exactly once each, instead of racing its own teardown.
    await module.init();

    redis = module.get(RedisService);
  });

  afterAll(async () => {
    await module.close();
  });

  it('starts a counter at 1, under the limit, with the window as its expiry', async () => {
    const { hitsKey, blockKey } = uniqueKeys();

    const result = await redis.checkRateLimit(hitsKey, blockKey, 5_000, 5, 60_000);

    expect(result).toMatchObject({ count: 1, isBlocked: false, blockTtlMs: 0 });
    expect(result.ttlMs).toBeGreaterThan(0);
    expect(result.ttlMs).toBeLessThanOrEqual(5_000);
  });

  it('increments an existing counter without resetting its expiry', async () => {
    const { hitsKey, blockKey } = uniqueKeys();

    const first = await redis.checkRateLimit(hitsKey, blockKey, 60_000, 5, 60_000);
    const second = await redis.checkRateLimit(hitsKey, blockKey, 60_000, 5, 60_000);

    expect(second.count).toBe(first.count + 1);
    expect(second.ttlMs).toBeLessThanOrEqual(first.ttlMs);
  });

  it('blocks once the count exceeds the limit and keeps blocking on subsequent calls', async () => {
    const { hitsKey, blockKey } = uniqueKeys();

    let last;
    for (let i = 0; i < 6; i++) {
      last = await redis.checkRateLimit(hitsKey, blockKey, 60_000, 5, 120_000);
    }

    expect(last).toMatchObject({ count: 6, isBlocked: true });
    expect(last!.blockTtlMs).toBeGreaterThan(0);
    expect(last!.blockTtlMs).toBeLessThanOrEqual(120_000);

    // A further call while blocked reports the same block, without incrementing the hit count.
    const stillBlocked = await redis.checkRateLimit(hitsKey, blockKey, 60_000, 5, 120_000);
    expect(stillBlocked).toMatchObject({ count: 6, isBlocked: true, ttlMs: 0 });
  });

  it('blocks for the full blockDuration even when the counting window is about to expire', async () => {
    const { hitsKey, blockKey } = uniqueKeys();

    // A short counting window that will have expired by the time we check the block again.
    for (let i = 0; i < 6; i++) {
      await redis.checkRateLimit(hitsKey, blockKey, 500, 5, 60_000);
    }

    await new Promise((resolve) => setTimeout(resolve, 700)); // past the 500ms counting window

    const result = await redis.checkRateLimit(hitsKey, blockKey, 500, 5, 60_000);
    expect(result.isBlocked).toBe(true);
    expect(result.blockTtlMs).toBeGreaterThan(0);
  });

  it('resolves concurrent checks on the same key without a lost update', async () => {
    const { hitsKey, blockKey } = uniqueKeys();

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        redis.checkRateLimit(hitsKey, blockKey, 60_000, 100, 60_000),
      ),
    );

    const counts = results.map((r) => r.count).sort((a, b) => a - b);
    expect(counts).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});
