import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AppConfigService } from '../config/app-config.service.js';
import { RedisService } from '../redis/index.js';
import { TokenRevocationService } from './token-revocation.service.js';

describe('TokenRevocationService', () => {
  let service: TokenRevocationService;
  let redis: {
    setWithTtl: ReturnType<typeof vi.fn>;
    setIfAbsent: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    exists: ReturnType<typeof vi.fn>;
  };

  const NOW_MS = 1_700_000_000_000;
  const NOW_S = Math.floor(NOW_MS / 1000);

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW_MS);
    redis = { setWithTtl: vi.fn(), setIfAbsent: vi.fn(), get: vi.fn(), exists: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TokenRevocationService,
        { provide: RedisService, useValue: redis },
        {
          provide: AppConfigService,
          useValue: { jwtExpiresIn: '1h', refreshTokenExpiresIn: '7d' },
        },
      ],
    }).compile();

    service = module.get(TokenRevocationService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('revokeToken', () => {
    it('writes a jti key with a TTL bounded by the token expiry plus a skew buffer', async () => {
      const exp = NOW_S + 600; // 10 minutes left on the token
      await service.revokeToken('jti-1', exp);

      expect(redis.setWithTtl).toHaveBeenCalledWith('revoked:jti:jti-1', '1', 600 + 60);
    });

    it('does nothing for a token already expired beyond the skew buffer', async () => {
      await service.revokeToken('jti-old', NOW_S - 120);
      expect(redis.setWithTtl).not.toHaveBeenCalled();
    });
  });

  describe('isTokenRevoked', () => {
    it('is true when the jti key exists', async () => {
      redis.exists.mockResolvedValue(true);
      await expect(service.isTokenRevoked('jti-1')).resolves.toBe(true);
      expect(redis.exists).toHaveBeenCalledWith('revoked:jti:jti-1');
    });

    it('is false when the jti key is absent', async () => {
      redis.exists.mockResolvedValue(false);
      await expect(service.isTokenRevoked('jti-1')).resolves.toBe(false);
    });

    // Deliberately propagates rather than swallowing — JwtStrategy is the layer that decides the
    // fail-closed response (a 503, not a silent "not revoked"). See TO-RESOLVE.md #28.
    it('propagates a Redis failure instead of masking it as "not revoked"', async () => {
      redis.exists.mockRejectedValue(new Error('connect ECONNREFUSED'));
      await expect(service.isTokenRevoked('jti-1')).rejects.toThrow('connect ECONNREFUSED');
    });
  });

  describe('claimToken', () => {
    it('claims with SET NX, bounded by the token expiry plus a skew buffer', async () => {
      redis.setIfAbsent.mockResolvedValue(true);
      await expect(service.claimToken('jti-1', NOW_S + 600)).resolves.toBe(true);
      expect(redis.setIfAbsent).toHaveBeenCalledWith('revoked:jti:jti-1', '1', 600 + 60);
    });

    it('is false when the token was already claimed/revoked', async () => {
      redis.setIfAbsent.mockResolvedValue(false);
      await expect(service.claimToken('jti-1', NOW_S + 600)).resolves.toBe(false);
    });

    it('is false for an already-expired token without writing anything', async () => {
      await expect(service.claimToken('jti-old', NOW_S - 120)).resolves.toBe(false);
      expect(redis.setIfAbsent).not.toHaveBeenCalled();
    });
  });

  describe('revokeSession / isSessionRevoked', () => {
    it('writes a sid key that outlives the longest-lived (refresh) token', async () => {
      await service.revokeSession('sid-1');
      expect(redis.setWithTtl).toHaveBeenCalledWith('revoked:sid:sid-1', '1', 7 * 86_400 + 60);
    });

    it('reports whether the sid key exists', async () => {
      redis.exists.mockResolvedValue(true);
      await expect(service.isSessionRevoked('sid-1')).resolves.toBe(true);
      expect(redis.exists).toHaveBeenCalledWith('revoked:sid:sid-1');
    });
  });

  describe('revokeAllSessionsForUser', () => {
    // TTL regression: the cutoff used to last only one access-token lifetime (1h), after which a
    // pre-cutoff 7-day refresh token started working again.
    it('stores "now" in ms as the cutoff, kept for the full refresh-token lifetime', async () => {
      await expect(service.revokeAllSessionsForUser('user_1')).resolves.toBe(NOW_MS);

      expect(redis.setWithTtl).toHaveBeenCalledWith(
        'revoked:user:user_1',
        String(NOW_MS),
        7 * 86_400 + 60,
      );
    });
  });

  describe('isUserSessionRevoked', () => {
    it('is false when there is no cutoff for the user', async () => {
      redis.get.mockResolvedValue(null);
      await expect(service.isUserSessionRevoked('user_1', NOW_MS)).resolves.toBe(false);
    });

    it('is true for a token issued at or before the cutoff', async () => {
      redis.get.mockResolvedValue(String(NOW_MS));
      await expect(service.isUserSessionRevoked('user_1', NOW_MS - 1)).resolves.toBe(true);
      await expect(service.isUserSessionRevoked('user_1', NOW_MS)).resolves.toBe(true);
    });

    // Same-second regression: a session issued a few ms after the cutoff must survive it.
    it('is false for a token issued after the cutoff, even within the same second', async () => {
      redis.get.mockResolvedValue(String(NOW_MS));
      await expect(service.isUserSessionRevoked('user_1', NOW_MS + 1)).resolves.toBe(false);
    });

    it('reads a legacy seconds cutoff as the end of that second', async () => {
      redis.get.mockResolvedValue(String(NOW_S));
      await expect(service.isUserSessionRevoked('user_1', NOW_S * 1000 + 999)).resolves.toBe(true);
      await expect(service.isUserSessionRevoked('user_1', NOW_S * 1000 + 1000)).resolves.toBe(
        false,
      );
    });

    it('propagates a Redis failure instead of masking it as "not revoked"', async () => {
      redis.get.mockRejectedValue(new Error('connect ECONNREFUSED'));
      await expect(service.isUserSessionRevoked('user_1', NOW_MS)).rejects.toThrow(
        'connect ECONNREFUSED',
      );
    });
  });
});
