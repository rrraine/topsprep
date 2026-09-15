import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { vi } from 'vitest';
import { Role } from '@topsprep/db';
import { AppConfigService } from '../../config/app-config.service.js';
import { TokenRevocationService } from '../token-revocation.service.js';
import { JwtStrategy } from './jwt.strategy.js';

describe('JwtStrategy#validate', () => {
  let strategy: JwtStrategy;
  let revocation: {
    isTokenRevoked: ReturnType<typeof vi.fn>;
    isUserSessionRevoked: ReturnType<typeof vi.fn>;
  };

  const payload = {
    sub: 'user_1',
    role: Role.STUDENT,
    jti: 'jti-1',
    type: 'access' as const,
    iat: 1_700_000_000,
    exp: 1_700_003_600,
  };

  beforeEach(() => {
    revocation = {
      isTokenRevoked: vi.fn().mockResolvedValue(false),
      isUserSessionRevoked: vi.fn().mockResolvedValue(false),
    };
    strategy = new JwtStrategy(
      { jwtAccessSecret: 'x'.repeat(32) } as AppConfigService,
      revocation as unknown as TokenRevocationService,
    );
  });

  it('returns the authenticated user for a valid, non-revoked token', async () => {
    await expect(strategy.validate(payload)).resolves.toEqual({
      id: 'user_1',
      role: Role.STUDENT,
      jti: 'jti-1',
      issuedAt: payload.iat,
      expiresAt: payload.exp,
    });
  });

  it('rejects a token whose jti is on the revocation list (logged out)', async () => {
    revocation.isTokenRevoked.mockResolvedValue(true);
    await expect(strategy.validate(payload)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token caught by a per-user forced invalidation', async () => {
    revocation.isUserSessionRevoked.mockResolvedValue(true);
    await expect(strategy.validate(payload)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a legacy token that has no jti claim', async () => {
    const noJti = { ...payload, jti: undefined as unknown as string };
    await expect(strategy.validate(noJti)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(revocation.isTokenRevoked).not.toHaveBeenCalled();
  });

  it('rejects a refresh token presented as an access token', async () => {
    const refreshTyped = { ...payload, type: 'refresh' as const };
    await expect(strategy.validate(refreshTyped)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(revocation.isTokenRevoked).not.toHaveBeenCalled();
  });

  it('rejects a legacy token minted before the type claim existed', async () => {
    const noType = { ...payload, type: undefined };
    await expect(strategy.validate(noType)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(revocation.isTokenRevoked).not.toHaveBeenCalled();
  });

  it('fails closed with a 503 when the revocation check itself throws (e.g. a Redis outage)', async () => {
    revocation.isTokenRevoked.mockRejectedValue(new Error('connect ECONNREFUSED'));
    await expect(strategy.validate(payload)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('fails closed with a 503 when only the per-user revocation check throws', async () => {
    revocation.isUserSessionRevoked.mockRejectedValue(new Error('connect ECONNREFUSED'));
    await expect(strategy.validate(payload)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
