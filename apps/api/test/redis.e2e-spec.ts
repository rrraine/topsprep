import { Test, TestingModule } from '@nestjs/testing';
import { AppConfigModule } from '../src/config/index.js';
import { RedisModule, RedisService } from '../src/redis/index.js';

// Requires a running Redis reachable via REDIS_URL (`docker compose -f infra/docker-compose.yml
// up -d`). Exercises RedisService.incrementWithExpiry directly against real Redis — the Lua
// script's atomicity and expiry behavior can't be meaningfully proven against a mock. No
// ThrottlerModule/HTTP involved, so this is unaffected by NODE_ENV=test's rate-limit skip.
describe('RedisService.incrementWithExpiry (e2e)', () => {
  let module: TestingModule;
  let redis: RedisService;

  const uniqueKey = (): string =>
    `test:throttle:${Date.now()}:${Math.random().toString(36).slice(2)}`;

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

  it('starts a counter at 1 and applies the window as its expiry', async () => {
    const key = uniqueKey();

    const { count, ttlMs } = await redis.incrementWithExpiry(key, 5_000);

    expect(count).toBe(1);
    expect(ttlMs).toBeGreaterThan(0);
    expect(ttlMs).toBeLessThanOrEqual(5_000);
  });

  it('increments an existing counter without resetting its expiry', async () => {
    const key = uniqueKey();

    const first = await redis.incrementWithExpiry(key, 60_000);
    const second = await redis.incrementWithExpiry(key, 60_000);

    expect(second.count).toBe(first.count + 1);
    // The window was set once on creation — the second call's TTL should not have been extended
    // back up to the full window.
    expect(second.ttlMs).toBeLessThanOrEqual(first.ttlMs);
  });

  it('resolves concurrent increments on the same key without a lost update', async () => {
    const key = uniqueKey();

    const results = await Promise.all(
      Array.from({ length: 10 }, () => redis.incrementWithExpiry(key, 60_000)),
    );

    const counts = results.map((r) => r.count).sort((a, b) => a - b);
    expect(counts).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});
