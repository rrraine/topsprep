import type { ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerException } from '@nestjs/throttler';
import { vi } from 'vitest';
import { Role } from '@topsprep/db';
import { AppConfigService } from '../../config/index.js';
import { RedisRateLimiterService } from '../../redis/index.js';
import { RunCodeThrottleGuard } from './run-code-throttle.guard.js';

// The counter/block/fail-open logic itself is tested in redis-rate-limiter.service.spec.ts —
// these tests only prove the guard checks the cooldown before the sustained window (so a
// cooldown-blocked call never also consumes sustained budget), keys by account id, and passes the
// expected namespace/limit/window arguments through.
describe('RunCodeThrottleGuard', () => {
  let guard: RunCodeThrottleGuard;
  let rateLimiter: { checkAndIncrement: ReturnType<typeof vi.fn> };
  let appConfig: { isTest: boolean };

  // In-memory stand-in, keyed by namespace+key so the cooldown and sustained-window checks (two
  // different namespaces against the same account id) track independent counts.
  const counters = new Map<string, number>();
  const COOLDOWN_LIMIT = 1;
  const SUSTAINED_LIMIT = 10;
  const responseHeader = vi.fn();

  beforeEach(async () => {
    counters.clear();
    responseHeader.mockClear();
    rateLimiter = {
      checkAndIncrement: vi.fn(
        async (
          namespace: string,
          key: string,
          _windowMs: number,
          limit: number,
          blockDurationMs: number,
        ) => {
          const countKey = `${namespace}:${key}`;
          const count = (counters.get(countKey) ?? 0) + 1;
          counters.set(countKey, count);
          const isBlocked = count > limit;
          return {
            totalHits: count,
            timeToExpire: isBlocked ? 0 : Math.ceil(_windowMs / 1000),
            isBlocked,
            timeToBlockExpire: isBlocked ? Math.ceil(blockDurationMs / 1000) : 0,
          };
        },
      ),
    };
    appConfig = { isTest: false };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RunCodeThrottleGuard,
        { provide: RedisRateLimiterService, useValue: rateLimiter },
        { provide: AppConfigService, useValue: appConfig },
      ],
    }).compile();

    guard = module.get(RunCodeThrottleGuard);
  });

  const contextFor = (userId: string | undefined): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user: userId ? { id: userId, role: Role.STUDENT } : undefined }),
        getResponse: () => ({ header: responseHeader }),
      }),
    }) as unknown as ExecutionContext;

  it('allows a request under both the cooldown and the sustained window', async () => {
    await expect(guard.canActivate(contextFor('user-1'))).resolves.toBe(true);
  });

  it('checks the cooldown namespace first, with a 3s window and a limit of 1', async () => {
    await guard.canActivate(contextFor('user-1'));

    expect(rateLimiter.checkAndIncrement).toHaveBeenNthCalledWith(
      1,
      'run-code-cooldown',
      'user-1',
      3_000,
      COOLDOWN_LIMIT,
      3_000,
    );
  });

  it('checks the sustained window second, with a 60s window and a limit of 10', async () => {
    await guard.canActivate(contextFor('user-1'));

    expect(rateLimiter.checkAndIncrement).toHaveBeenNthCalledWith(
      2,
      'run-code-window',
      'user-1',
      60_000,
      SUSTAINED_LIMIT,
      60_000,
    );
  });

  it('blocks a second call within the cooldown window, without touching the sustained budget', async () => {
    await guard.canActivate(contextFor('user-1'));

    await expect(guard.canActivate(contextFor('user-1'))).rejects.toThrow(ThrottlerException);
    expect(responseHeader).toHaveBeenCalledWith('Retry-After', '3');
    // 3 calls total: cooldown + sustained-window for the 1st (allowed) request, then cooldown
    // again for the 2nd request — which tripped and returned before ever reaching the
    // sustained-window check, so that check never ran a 4th time.
    expect(rateLimiter.checkAndIncrement).toHaveBeenCalledTimes(3);
  });

  it('blocks once the sustained window limit is exceeded, even with cooldown gaps', async () => {
    for (let i = 0; i < SUSTAINED_LIMIT; i++) {
      counters.delete(`run-code-cooldown:user-1`); // simulate the 3s cooldown having re-armed
      await guard.canActivate(contextFor('user-1'));
    }

    counters.delete(`run-code-cooldown:user-1`);
    await expect(guard.canActivate(contextFor('user-1'))).rejects.toThrow(ThrottlerException);
    expect(responseHeader).toHaveBeenCalledWith('Retry-After', '60');
  });

  it('does not let one account exhaust the limit for a different account', async () => {
    await guard.canActivate(contextFor('attacker'));

    await expect(guard.canActivate(contextFor('victim'))).resolves.toBe(true);
  });

  it('passes through when there is no authenticated user, leaving it to JwtAuthGuard', async () => {
    await expect(guard.canActivate(contextFor(undefined))).resolves.toBe(true);
    expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
  });

  it('skips enforcement entirely under NODE_ENV=test, matching the global ThrottlerModule', async () => {
    appConfig.isTest = true;

    for (let i = 0; i < 15; i++) {
      await expect(guard.canActivate(contextFor('user-1'))).resolves.toBe(true);
    }
    expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
  });
});
