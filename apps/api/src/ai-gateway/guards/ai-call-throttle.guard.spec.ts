import type { ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerException } from '@nestjs/throttler';
import { vi } from 'vitest';
import { AppConfigService } from '../../config/index.js';
import { RedisRateLimiterService } from '../../redis/index.js';
import { AiCallThrottleGuard } from './ai-call-throttle.guard.js';

// The counter/block/fail-open logic itself is tested in redis-rate-limiter.service.spec.ts —
// these tests only need to prove the guard keys correctly (by authenticated user id, not IP) and
// passes the limiter's namespace/limit/window arguments through as intended.
describe('AiCallThrottleGuard', () => {
  let guard: AiCallThrottleGuard;
  let rateLimiter: { checkAndIncrement: ReturnType<typeof vi.fn> };
  let appConfig: { isTest: boolean };

  // In-memory stand-in mirroring RedisRateLimiterService's real "blocked once over limit" shape,
  // keyed exactly like the guard keys it.
  const counters = new Map<string, number>();
  const LIMIT = 20;
  const responseHeader = vi.fn();

  beforeEach(async () => {
    counters.clear();
    responseHeader.mockClear();
    rateLimiter = {
      checkAndIncrement: vi.fn(
        async (_namespace: string, key: string, _windowMs: number, limit: number) => {
          const count = (counters.get(key) ?? 0) + 1;
          counters.set(key, count);
          return {
            totalHits: count,
            timeToExpire: 300,
            isBlocked: count > limit,
            timeToBlockExpire: count > limit ? 300 : 0,
          };
        },
      ),
    };
    appConfig = { isTest: false };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiCallThrottleGuard,
        { provide: RedisRateLimiterService, useValue: rateLimiter },
        { provide: AppConfigService, useValue: appConfig },
      ],
    }).compile();

    guard = module.get(AiCallThrottleGuard);
  });

  const contextFor = (userId: string | undefined): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user: userId ? { id: userId } : undefined }),
        getResponse: () => ({ header: responseHeader }),
      }),
      getHandler: () => ({ name: 'someAiRoute' }),
    }) as unknown as ExecutionContext;

  it('allows requests under the limit', async () => {
    for (let i = 0; i < LIMIT; i++) {
      await expect(guard.canActivate(contextFor('user_1'))).resolves.toBe(true);
    }
  });

  it('calls the shared rate limiter with the ai-call namespace and the guard-level window/limit', async () => {
    await guard.canActivate(contextFor('user_1'));

    expect(rateLimiter.checkAndIncrement).toHaveBeenCalledWith(
      'ai-call',
      'someAiRoute:user_1',
      300_000,
      LIMIT,
      300_000,
    );
  });

  it('blocks the same account once its limit is exceeded', async () => {
    for (let i = 0; i < LIMIT; i++) {
      await guard.canActivate(contextFor('user_1'));
    }

    await expect(guard.canActivate(contextFor('user_1'))).rejects.toThrow(ThrottlerException);
  });

  it('sets a Retry-After header with the block duration once blocked', async () => {
    for (let i = 0; i < LIMIT; i++) {
      await guard.canActivate(contextFor('user_1'));
    }

    await expect(guard.canActivate(contextFor('user_1'))).rejects.toThrow(ThrottlerException);
    expect(responseHeader).toHaveBeenCalledWith('Retry-After', '300');
  });

  it('does not let one account exhaust the limit for a different account', async () => {
    for (let i = 0; i < LIMIT; i++) {
      await guard.canActivate(contextFor('attacker'));
    }

    await expect(guard.canActivate(contextFor('victim'))).resolves.toBe(true);
  });

  it('passes through requests with no authenticated user, leaving enforcement to JwtAuthGuard', async () => {
    await expect(guard.canActivate(contextFor(undefined))).resolves.toBe(true);
    expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
  });

  it('skips enforcement entirely under NODE_ENV=test, matching the global ThrottlerModule', async () => {
    appConfig.isTest = true;

    for (let i = 0; i < 25; i++) {
      await expect(guard.canActivate(contextFor('user_1'))).resolves.toBe(true);
    }
    expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
  });
});
