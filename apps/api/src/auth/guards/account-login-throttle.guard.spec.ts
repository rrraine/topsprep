import type { ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerException } from '@nestjs/throttler';
import { vi } from 'vitest';
import { AppConfigService } from '../../config/index.js';
import { RedisService } from '../../redis/index.js';
import { AccountLoginThrottleGuard } from './account-login-throttle.guard.js';

describe('AccountLoginThrottleGuard', () => {
  let guard: AccountLoginThrottleGuard;
  let redis: { incrementWithExpiry: ReturnType<typeof vi.fn> };
  let appConfig: { isTest: boolean };

  // In-memory stand-in for Redis's fixed-window counter, keyed exactly like the guard keys it —
  // lets these tests assert on the *dimension* (account vs. IP) without a real Redis.
  const counters = new Map<string, number>();

  beforeEach(async () => {
    counters.clear();
    redis = {
      incrementWithExpiry: vi.fn(async (key: string) => {
        const count = (counters.get(key) ?? 0) + 1;
        counters.set(key, count);
        return { count, ttlMs: 900_000 };
      }),
    };
    appConfig = { isTest: false };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountLoginThrottleGuard,
        { provide: RedisService, useValue: redis },
        { provide: AppConfigService, useValue: appConfig },
      ],
    }).compile();

    guard = module.get(AccountLoginThrottleGuard);
  });

  const contextFor = (ip: string, email: string | undefined): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ ip, body: { email } }),
      }),
      getHandler: () => ({ name: 'login' }),
    }) as unknown as ExecutionContext;

  it('allows requests under the limit', async () => {
    for (let i = 0; i < 5; i++) {
      await expect(guard.canActivate(contextFor('1.1.1.1', 'student@example.com'))).resolves.toBe(
        true,
      );
    }
  });

  it('blocks the same account once its limit is exceeded, even from different IPs', async () => {
    for (let i = 0; i < 5; i++) {
      await guard.canActivate(contextFor(`10.0.0.${i}`, 'student@example.com'));
    }

    await expect(
      guard.canActivate(contextFor('99.99.99.99', 'student@example.com')),
    ).rejects.toThrow(ThrottlerException);
  });

  it('does not let one account exhaust the limit for a different account, even from the same IP', async () => {
    for (let i = 0; i < 5; i++) {
      await guard.canActivate(contextFor('1.1.1.1', 'attacker@example.com'));
    }

    await expect(guard.canActivate(contextFor('1.1.1.1', 'victim@example.com'))).resolves.toBe(
      true,
    );
  });

  it('treats emails as case/whitespace-insensitive for the same account', async () => {
    for (let i = 0; i < 5; i++) {
      await guard.canActivate(contextFor('1.1.1.1', `Student@Example.com`));
    }

    await expect(guard.canActivate(contextFor('1.1.1.1', ' student@example.com '))).rejects.toThrow(
      ThrottlerException,
    );
  });

  it('passes through requests with no email, leaving validation to the route', async () => {
    await expect(guard.canActivate(contextFor('1.1.1.1', undefined))).resolves.toBe(true);
    expect(redis.incrementWithExpiry).not.toHaveBeenCalled();
  });

  it('fails open when Redis is unavailable', async () => {
    redis.incrementWithExpiry.mockRejectedValueOnce(new Error('Connection is closed.'));

    await expect(guard.canActivate(contextFor('1.1.1.1', 'student@example.com'))).resolves.toBe(
      true,
    );
  });

  it('skips enforcement entirely under NODE_ENV=test, matching the global ThrottlerModule', async () => {
    appConfig.isTest = true;

    for (let i = 0; i < 10; i++) {
      await expect(guard.canActivate(contextFor('1.1.1.1', 'student@example.com'))).resolves.toBe(
        true,
      );
    }
    expect(redis.incrementWithExpiry).not.toHaveBeenCalled();
  });
});
