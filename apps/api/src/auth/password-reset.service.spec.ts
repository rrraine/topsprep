import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { RedisService } from '../redis/index.js';
import { AppConfigService } from '../config/app-config.service.js';
import { PasswordResetService } from './password-reset.service.js';

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let redis: {
    setAndGetPrevious: ReturnType<typeof vi.fn>;
    setWithTtl: ReturnType<typeof vi.fn>;
    takeOnce: ReturnType<typeof vi.fn>;
  };
  let appConfig: { passwordResetTokenTtlMinutes: number };

  const userId = 'user_1';

  beforeEach(async () => {
    redis = {
      setAndGetPrevious: vi.fn().mockResolvedValue(null),
      setWithTtl: vi.fn(),
      takeOnce: vi.fn(),
    };
    appConfig = { passwordResetTokenTtlMinutes: 30 };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PasswordResetService,
        { provide: RedisService, useValue: redis },
        { provide: AppConfigService, useValue: appConfig },
      ],
    }).compile();

    service = module.get(PasswordResetService);
  });

  describe('createResetToken', () => {
    it('atomically swaps the active-token pointer and stores the hashed token with a 1800s TTL', async () => {
      const token = await service.createResetToken(userId);

      expect(token).toEqual(expect.any(String));
      expect(redis.setAndGetPrevious).toHaveBeenCalledWith(
        `password-reset:active:${userId}`,
        expect.stringMatching(/^[0-9a-f]{64}$/),
        1800,
      );

      expect(redis.setWithTtl).toHaveBeenCalledTimes(1);
      const [tokenKey, tokenValue, tokenTtl] = redis.setWithTtl.mock.calls[0] ?? [];
      expect(tokenKey).toMatch(/^password-reset:token:[0-9a-f]{64}$/);
      expect(tokenKey).not.toContain(token);
      expect(tokenValue).toBe(userId);
      expect(tokenTtl).toBe(1800);
    });

    it('generates a different token on every call', async () => {
      const first = await service.createResetToken(userId);
      const second = await service.createResetToken(userId);
      expect(first).not.toEqual(second);
    });

    it('invalidates the token the atomic swap reports as previously active', async () => {
      redis.setAndGetPrevious.mockResolvedValue('previous-hash');

      await service.createResetToken(userId);

      expect(redis.takeOnce).toHaveBeenCalledWith('password-reset:token:previous-hash');
    });

    it('does not attempt to invalidate anything when there was no earlier active token', async () => {
      redis.setAndGetPrevious.mockResolvedValue(null);

      await service.createResetToken(userId);

      expect(redis.takeOnce).not.toHaveBeenCalled();
    });
  });

  describe('consumeResetToken', () => {
    it('returns the user id for a valid token, via a one-time atomic take', async () => {
      redis.takeOnce.mockResolvedValue(userId);

      await expect(service.consumeResetToken('some-token')).resolves.toBe(userId);

      expect(redis.takeOnce).toHaveBeenCalledTimes(1);
      expect(redis.takeOnce).toHaveBeenCalledWith(
        expect.stringMatching(/^password-reset:token:[0-9a-f]{64}$/),
      );
    });

    it('returns null for an unknown, expired, or already-used token', async () => {
      redis.takeOnce.mockResolvedValue(null);

      await expect(service.consumeResetToken('bad-token')).resolves.toBeNull();
    });
  });
});
