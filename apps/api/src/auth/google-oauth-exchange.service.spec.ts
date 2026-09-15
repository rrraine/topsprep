import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import type { AuthSession } from '@topsprep/types';
import { RedisService } from '../redis/index.js';
import { GoogleOAuthExchangeService } from './google-oauth-exchange.service.js';

describe('GoogleOAuthExchangeService', () => {
  let service: GoogleOAuthExchangeService;
  let redis: { setWithTtl: ReturnType<typeof vi.fn>; takeOnce: ReturnType<typeof vi.fn> };

  const session = {
    user: { id: 'user_1', email: 'student@example.com', role: 'STUDENT' },
    accessToken: 'access-token',
  } as unknown as AuthSession;

  beforeEach(async () => {
    redis = { setWithTtl: vi.fn(), takeOnce: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [GoogleOAuthExchangeService, { provide: RedisService, useValue: redis }],
    }).compile();

    service = module.get(GoogleOAuthExchangeService);
  });

  describe('createExchangeCode', () => {
    it('stores the session under a fresh code with a 60s TTL and returns the code', async () => {
      const code = await service.createExchangeCode(session);

      expect(code).toEqual(expect.any(String));
      expect(code.length).toBeGreaterThan(0);
      expect(redis.setWithTtl).toHaveBeenCalledWith(
        `google-oauth-exchange:${code}`,
        JSON.stringify(session),
        60,
      );
    });

    it('generates a different code on every call', async () => {
      const first = await service.createExchangeCode(session);
      const second = await service.createExchangeCode(session);
      expect(first).not.toEqual(second);
    });
  });

  describe('consumeExchangeCode', () => {
    it('returns the stored session for a valid code, reading it via a one-time take', async () => {
      redis.takeOnce.mockResolvedValue(JSON.stringify(session));

      await expect(service.consumeExchangeCode('some-code')).resolves.toEqual(session);
      expect(redis.takeOnce).toHaveBeenCalledWith('google-oauth-exchange:some-code');
    });

    it('returns null for an unknown, expired, or already-used code', async () => {
      redis.takeOnce.mockResolvedValue(null);
      await expect(service.consumeExchangeCode('bad-code')).resolves.toBeNull();
    });
  });
});
