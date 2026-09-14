import type { ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerException } from '@nestjs/throttler';
import { vi } from 'vitest';
import { AppConfigService } from '../../config/index.js';
import { RedisRateLimiterService } from '../../redis/index.js';
import { AccountLoginThrottleGuard } from './account-login-throttle.guard.js';

// The counter/block/fail-open logic itself is tested in redis-rate-limiter.service.spec.ts —
// these tests only need to prove the guard keys correctly (by account, not by IP) and passes the
// limiter's namespace/limit/window arguments through as intended.
describe('AccountLoginThrottleGuard', () => {
  let guard: AccountLoginThrottleGuard;
  let rateLimiter: { checkAndIncrement: ReturnType<typeof vi.fn> };
  let appConfig: { isTest: boolean };

  // In-memory stand-in mirroring RedisRateLimiterService's real "blocked once over limit" shape,
  // keyed exactly like the guard keys it.
  const counters = new Map<string, number>();
  const LIMIT = 5;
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
            timeToExpire: 900,
            isBlocked: count > limit,
            timeToBlockExpire: count > limit ? 900 : 0,
          };
        },
      ),
    };
    appConfig = { isTest: false };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountLoginThrottleGuard,
        { provide: RedisRateLimiterService, useValue: rateLimiter },
        { provide: AppConfigService, useValue: appConfig },
      ],
    }).compile();

    guard = module.get(AccountLoginThrottleGuard);
  });

  const contextFor = (ip: string, email: string | undefined): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ ip, body: { email } }),
        getResponse: () => ({ header: responseHeader }),
      }),
      getHandler: () => ({ name: 'login' }),
    }) as unknown as ExecutionContext;

  it('allows requests under the limit', async () => {
    for (let i = 0; i < LIMIT; i++) {
      await expect(guard.canActivate(contextFor('1.1.1.1', 'student@example.com'))).resolves.toBe(
        true,
      );
    }
  });

  it('calls the shared rate limiter with the account namespace and the guard-level window/limit', async () => {
    await guard.canActivate(contextFor('1.1.1.1', 'student@example.com'));

    expect(rateLimiter.checkAndIncrement).toHaveBeenCalledWith(
      'account',
      'login:student@example.com',
      900_000,
      LIMIT,
      900_000,
    );
  });

  it('blocks the same account once its limit is exceeded, even from different IPs', async () => {
    for (let i = 0; i < LIMIT; i++) {
      await guard.canActivate(contextFor(`10.0.0.${i}`, 'student@example.com'));
    }

    await expect(
      guard.canActivate(contextFor('99.99.99.99', 'student@example.com')),
    ).rejects.toThrow(ThrottlerException);
  });

  it('sets a Retry-After header with the block duration once blocked', async () => {
    for (let i = 0; i < LIMIT; i++) {
      await guard.canActivate(contextFor('1.1.1.1', 'student@example.com'));
    }

    await expect(guard.canActivate(contextFor('1.1.1.1', 'student@example.com'))).rejects.toThrow(
      ThrottlerException,
    );
    expect(responseHeader).toHaveBeenCalledWith('Retry-After', '900');
  });

  it('does not let one account exhaust the limit for a different account, even from the same IP', async () => {
    for (let i = 0; i < LIMIT; i++) {
      await guard.canActivate(contextFor('1.1.1.1', 'attacker@example.com'));
    }

    await expect(guard.canActivate(contextFor('1.1.1.1', 'victim@example.com'))).resolves.toBe(
      true,
    );
  });

  it('treats emails as case/whitespace-insensitive for the same account', async () => {
    for (let i = 0; i < LIMIT; i++) {
      await guard.canActivate(contextFor('1.1.1.1', `Student@Example.com`));
    }

    await expect(guard.canActivate(contextFor('1.1.1.1', ' student@example.com '))).rejects.toThrow(
      ThrottlerException,
    );
  });

  it('passes through requests with no email, leaving validation to the route', async () => {
    await expect(guard.canActivate(contextFor('1.1.1.1', undefined))).resolves.toBe(true);
    expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
  });

  it('skips enforcement entirely under NODE_ENV=test, matching the global ThrottlerModule', async () => {
    appConfig.isTest = true;

    for (let i = 0; i < 10; i++) {
      await expect(guard.canActivate(contextFor('1.1.1.1', 'student@example.com'))).resolves.toBe(
        true,
      );
    }
    expect(rateLimiter.checkAndIncrement).not.toHaveBeenCalled();
  });
});
