import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { RedisService } from '../redis/index.js';
import { AppConfigService } from '../config/app-config.service.js';
import { PasswordResetService } from './password-reset.service.js';

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let redis: {
    get: ReturnType<typeof vi.fn>;
    setWithTtl: ReturnType<typeof vi.fn>;
    takeOnce: ReturnType<typeof vi.fn>;
  };
  let appConfig: { passwordResetTokenTtlMinutes: number };

  const userId = 'user_1';

  beforeEach(async () => {
    redis = { get: vi.fn().mockResolvedValue(null), setWithTtl: vi.fn(), takeOnce: vi.fn() };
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
    it('stores the hashed token (never the raw token) with a 1800s TTL and returns the raw token', async () => {
      const token = await service.createResetToken(userId);

      expect(token).toEqual(expect.any(String));
      expect(redis.setWithTtl).toHaveBeenCalledTimes(2);

      const [tokenKey, tokenValue, tokenTtl] = redis.setWithTtl.mock.calls[0];
      expect(tokenKey).toMatch(/^password-reset:token:[0-9a-f]{64}$/);
      expect(tokenKey).not.toContain(token);
      expect(tokenValue).toBe(userId);
      expect(tokenTtl).toBe(1800);

      const [activeKey, activeValue, activeTtl] = redis.setWithTtl.mock.calls[1];
      expect(activeKey).toBe(`password-reset:active:${userId}`);
      expect(activeValue).toMatch(/^[0-9a-f]{64}$/);
      expect(activeTtl).toBe(1800);
    });

    it('generates a different token on every call', async () => {
      const first = await service.createResetToken(userId);
      const second = await service.createResetToken(userId);
      expect(first).not.toEqual(second);
    });

    it('invalidates an earlier unused token for the same user before issuing a new one', async () => {
      redis.get.mockResolvedValue('previous-hash');

      await service.createResetToken(userId);

      expect(redis.get).toHaveBeenCalledWith(`password-reset:active:${userId}`);
      expect(redis.takeOnce).toHaveBeenCalledWith('password-reset:token:previous-hash');
    });

    it('does not attempt to invalidate anything when there is no earlier active token', async () => {
      redis.get.mockResolvedValue(null);

      await service.createResetToken(userId);

      expect(redis.takeOnce).not.toHaveBeenCalled();
    });
  });

  describe('consumeResetToken', () => {
    it('returns the user id for a valid token and cleans up the active pointer', async () => {
      redis.takeOnce.mockResolvedValueOnce(userId);

      await expect(service.consumeResetToken('some-token')).resolves.toBe(userId);

      expect(redis.takeOnce).toHaveBeenNthCalledWith(
        1,
        expect.stringMatching(/^password-reset:token:[0-9a-f]{64}$/),
      );
      expect(redis.takeOnce).toHaveBeenNthCalledWith(2, `password-reset:active:${userId}`);
    });

    it('returns null for an unknown, expired, or already-used token without touching the active pointer', async () => {
      redis.takeOnce.mockResolvedValueOnce(null);

      await expect(service.consumeResetToken('bad-token')).resolves.toBeNull();
      expect(redis.takeOnce).toHaveBeenCalledTimes(1);
    });
  });
});
