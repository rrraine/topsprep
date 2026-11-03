import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { RedisService } from '../redis/index.js';
import { AppConfigService } from '../config/app-config.service.js';
import { EmailVerificationService } from './email-verification.service.js';

describe('EmailVerificationService', () => {
  let service: EmailVerificationService;
  let redis: {
    setAndGetPrevious: ReturnType<typeof vi.fn>;
    setWithTtl: ReturnType<typeof vi.fn>;
    takeOnce: ReturnType<typeof vi.fn>;
  };
  let appConfig: { emailVerificationTokenTtlMinutes: number };

  const userId = 'user_1';

  beforeEach(async () => {
    redis = {
      setAndGetPrevious: vi.fn().mockResolvedValue(null),
      setWithTtl: vi.fn(),
      takeOnce: vi.fn(),
    };
    appConfig = { emailVerificationTokenTtlMinutes: 1440 };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailVerificationService,
        { provide: RedisService, useValue: redis },
        { provide: AppConfigService, useValue: appConfig },
      ],
    }).compile();

    service = module.get(EmailVerificationService);
  });

  describe('createVerificationToken', () => {
    it('atomically swaps the active-token pointer and stores the hashed token with an 86400s TTL', async () => {
      const token = await service.createVerificationToken(userId);

      expect(token).toEqual(expect.any(String));
      expect(redis.setAndGetPrevious).toHaveBeenCalledWith(
        `email-verification:active:${userId}`,
        expect.stringMatching(/^[0-9a-f]{64}$/),
        86400,
      );

      expect(redis.setWithTtl).toHaveBeenCalledTimes(1);
      const [tokenKey, tokenValue, tokenTtl] = redis.setWithTtl.mock.calls[0] ?? [];
      expect(tokenKey).toMatch(/^email-verification:token:[0-9a-f]{64}$/);
      expect(tokenKey).not.toContain(token);
      expect(tokenValue).toBe(userId);
      expect(tokenTtl).toBe(86400);
    });

    it('generates a different token on every call', async () => {
      const first = await service.createVerificationToken(userId);
      const second = await service.createVerificationToken(userId);
      expect(first).not.toEqual(second);
    });

    it('invalidates the token the atomic swap reports as previously active', async () => {
      redis.setAndGetPrevious.mockResolvedValue('previous-hash');

      await service.createVerificationToken(userId);

      expect(redis.takeOnce).toHaveBeenCalledWith('email-verification:token:previous-hash');
    });

    it('does not attempt to invalidate anything when there was no earlier active token', async () => {
      redis.setAndGetPrevious.mockResolvedValue(null);

      await service.createVerificationToken(userId);

      expect(redis.takeOnce).not.toHaveBeenCalled();
    });
  });

  describe('consumeVerificationToken', () => {
    it('returns the user id for a valid token, via a one-time atomic take', async () => {
      redis.takeOnce.mockResolvedValue(userId);

      await expect(service.consumeVerificationToken('some-token')).resolves.toBe(userId);

      expect(redis.takeOnce).toHaveBeenCalledTimes(1);
      expect(redis.takeOnce).toHaveBeenCalledWith(
        expect.stringMatching(/^email-verification:token:[0-9a-f]{64}$/),
      );
    });

    it('returns null for an unknown, expired, or already-used token', async () => {
      redis.takeOnce.mockResolvedValue(null);

      await expect(service.consumeVerificationToken('bad-token')).resolves.toBeNull();
    });
  });
});
