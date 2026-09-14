import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerException } from '@nestjs/throttler';
import type { ExecutionContext } from '@nestjs/common';
import { AppConfigModule, AppConfigService } from '../src/config/index.js';
import { RedisModule } from '../src/redis/index.js';
import { AccountLoginThrottleGuard } from '../src/auth/guards/account-login-throttle.guard.js';

// Requires a running Redis reachable via REDIS_URL (`docker compose -f infra/docker-compose.yml
// up -d`). Every other spec either mocks RedisRateLimiterService (account-login-throttle.guard.spec.ts)
// or mocks RedisService (redis-rate-limiter.service.spec.ts) — nothing proves the real wiring
// between the guard, the limiter, and actual Redis all agree once connected for real. This wires
// the real RedisModule and only stubs AppConfigService.isTest (to `false`, forcing the
// enforcement path — Vitest sets NODE_ENV=test for every file, which the guard otherwise
// correctly treats as "skip"), keeping the real REDIS_URL so RedisService still connects for
// real.
describe('AccountLoginThrottleGuard (e2e)', () => {
  let module: TestingModule;
  let guard: AccountLoginThrottleGuard;

  const contextFor = (email: string): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ body: { email } }),
        getResponse: () => ({ header: () => undefined }),
      }),
      getHandler: () => ({ name: 'e2eLogin' }),
    }) as unknown as ExecutionContext;

  const uniqueEmail = (): string =>
    `throttle-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;

  beforeAll(async () => {
    const realConfigModule = await Test.createTestingModule({
      imports: [AppConfigModule],
    }).compile();
    const realRedisUrl = realConfigModule.get(AppConfigService).redisUrl;
    await realConfigModule.close();

    module = await Test.createTestingModule({
      imports: [RedisModule],
      providers: [AccountLoginThrottleGuard],
    })
      .overrideProvider(AppConfigService)
      .useValue({ isTest: false, redisUrl: realRedisUrl } as AppConfigService)
      .compile();
    await module.init();

    guard = module.get(AccountLoginThrottleGuard);
  });

  afterAll(async () => {
    await module.close();
  });

  it('allows up to the limit, then blocks the same account for real, independent of a different account', async () => {
    const email = uniqueEmail();

    for (let i = 0; i < 5; i++) {
      await expect(guard.canActivate(contextFor(email))).resolves.toBe(true);
    }

    await expect(guard.canActivate(contextFor(email))).rejects.toThrow(ThrottlerException);

    // A different account is unaffected by the first one's block.
    await expect(guard.canActivate(contextFor(uniqueEmail()))).resolves.toBe(true);
  });
});
