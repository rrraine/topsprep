import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy, type StrategyOptionsWithoutRequest } from 'passport-jwt';
import type { Role } from '@topsprep/types';
import { AppConfigService } from '../../config/index.js';
import type { AuthenticatedUser } from '../interfaces/authenticated-user.interface.js';
import { TokenRevocationService, tokenIssuedAtMs } from '../token-revocation.service.js';

interface AccessTokenPayload {
  sub: string;
  role: Role;
  /** Unique token id (`AuthService.issueSession` sets it) — the revocation-list handle. */
  jti: string;
  /** `AuthService.issueSession` stamps this per token type. Checked below as defense-in-depth on
   * top of the distinct access/refresh signing secrets — see env.validation.ts. Optional so a
   * token minted before this claim existed is still typed here (and then rejected in `validate`,
   * same self-healing pattern as a missing `jti`). */
  type?: 'access' | 'refresh';
  /** Session-chain id shared by every access/refresh pair rotated from one sign-in. Optional:
   * tokens minted before this claim existed skip the session-chain check. */
  sid?: string;
  /** Millisecond-precision issue time — what the per-user cutoff is compared against. */
  iatMs?: number;
  /** "Remember me" choice, carried through every rotation. */
  remember?: boolean;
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
 *
 * Deliberately **fails closed** if the revocation checks themselves can't run (e.g. a Redis
 * outage) — a signature-valid token is rejected rather than let through unchecked, since a
 * revoked/compromised session must never authenticate just because Redis happened to be
 * unreachable at that moment. This is the opposite of `RedisRateLimiterService`/
 * `AccountLoginThrottleGuard`'s fail-**open** behavior; that asymmetry is intentional — abuse
 * limiting can afford to briefly let extra traffic through during an outage, session validity
 * cannot. The failure surfaces as a `ServiceUnavailableException` (503, "try again shortly"), not
 * an `UnauthorizedException` (401, which would misleadingly read as "your session is invalid, log
 * in again" when the real problem is the check couldn't run at all).
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  private readonly logger = new Logger(JwtStrategy.name);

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

    // Defense-in-depth beyond the distinct access/refresh signing secrets (see
    // env.validation.ts): rejects a refresh token presented here, and a pre-this-claim token
    // (missing `type` entirely) the same way a missing `jti` is rejected — sign in again.
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Token is not an access token; sign in again');
    }

    let tokenRevoked: boolean;
    let userSessionRevoked: boolean;
    let sessionChainRevoked: boolean;
    try {
      [tokenRevoked, userSessionRevoked, sessionChainRevoked] = await Promise.all([
        this.tokenRevocation.isTokenRevoked(payload.jti),
        this.tokenRevocation.isUserSessionRevoked(payload.sub, tokenIssuedAtMs(payload)),
        payload.sid ? this.tokenRevocation.isSessionRevoked(payload.sid) : Promise.resolve(false),
      ]);
    } catch (error) {
      // Fail closed (see the class doc comment) — Redis being unreachable must never be treated
      // as "not revoked". Logged here rather than left to Nest's default 500 handler so an outage
      // shows up as a named, expected failure mode instead of an opaque unhandled exception.
      this.logger.error(
        `Revocation check failed, denying access: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new ServiceUnavailableException('Unable to verify session status; try again shortly');
    }

    if (tokenRevoked || userSessionRevoked || sessionChainRevoked) {
      throw new UnauthorizedException('Session has ended; sign in again');
    }

    return {
      id: payload.sub,
      role: payload.role,
      jti: payload.jti,
      ...(payload.sid ? { sid: payload.sid } : {}),
      remember: payload.remember !== false,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
    };
  }
}
