import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy, type StrategyOptionsWithoutRequest } from 'passport-jwt';
import type { Role } from '@topsprep/types';
import { AppConfigService } from '../../config/index.js';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';
import { TokenRevocationService } from '../token-revocation.service.js';

interface AccessTokenPayload {
  sub: string;
  role: Role;
  /** Unique token id (`AuthService.issueSession` sets it) — the revocation-list handle. */
  jti: string;
  /** Standard claims `jsonwebtoken` stamps automatically, epoch seconds. */
  iat: number;
  exp: number;
}

/**
 * @description The role-claim validation middleware for every protected route. `JwtAuthGuard`
 * (`AuthGuard('jwt')`) runs this: it verifies the `Authorization: Bearer <token>` access token's
 * signature against `JWT_ACCESS_SECRET` (the secret `AuthService.issueSession` signs with),
 * rejects an expired token (`ignoreExpiration: false`), and then — because the backend keeps a
 * revocation list (docs/ARCHITECTURE.md §5) — rejects a token that has been logged out or caught
 * in a forced session invalidation. The `AuthenticatedUser` returned here becomes `request.user`,
 * from which `RolesGuard` reads the server-verified `role` (never a client-supplied field —
 * docs/CONVENTIONS.md §4.2).
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    appConfig: AppConfigService,
    private readonly tokenRevocation: TokenRevocationService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: appConfig.jwtAccessSecret,
    } satisfies StrategyOptionsWithoutRequest);
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    // A token minted before `jti` was added to the payload can't be checked against the
    // revocation list, so it can't be trusted once revocation is a feature.
    if (!payload.jti) {
      throw new UnauthorizedException('Token is missing a session id; sign in again');
    }

    const [tokenRevoked, userSessionRevoked] = await Promise.all([
      this.tokenRevocation.isTokenRevoked(payload.jti),
      this.tokenRevocation.isUserSessionRevoked(payload.sub, payload.iat),
    ]);
    if (tokenRevoked || userSessionRevoked) {
      throw new UnauthorizedException('Session has ended; sign in again');
    }

    return {
      id: payload.sub,
      role: payload.role,
      jti: payload.jti,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
    };
  }
}
