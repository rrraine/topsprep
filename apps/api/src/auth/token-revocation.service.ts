import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/index.js';
import { AppConfigService } from '../config/app-config.service.js';
import {
  parseDurationToSeconds,
  REVOKED_SESSION_KEY_PREFIX,
  REVOKED_TOKEN_KEY_PREFIX,
  REVOKED_USER_KEY_PREFIX,
} from './constants/auth.constant.js';

// Small cushion (seconds) added to every revocation TTL so clock skew between this process,
// Redis, and the token signer can't let a still-valid token slip past an entry that expired
// a moment too early.
const CLOCK_SKEW_BUFFER_SECONDS = 60;

// A user cutoff written before cutoffs moved to millisecond precision holds epoch *seconds*
// (~1.7e9). Any real epoch-ms value is far above this, so a smaller number is a legacy entry.
const LEGACY_SECONDS_CUTOFF_THRESHOLD = 100_000_000_000;

/**
 * @description The Redis-backed JWT revocation list (docs/ARCHITECTURE.md §5). The backend stays
 * stateless — a valid signature is still necessary — but a token also has to *not* be on this
 * list to be accepted (`JwtStrategy#validate` and `AuthService#refreshSession` consult it). Three
 * granularities:
 *
 * - **Single token** (`revokeToken`/`claimToken`) — one token, by its `jti`. Backs logout and
 *   single-use refresh-token rotation.
 * - **Session chain** (`revokeSession`) — one sign-in and every access/refresh pair rotated from
 *   it, by its `sid`. Backs `POST /auth/logout`, so the refresh token dies with the access token.
 * - **Every session for a user** (`revokeAllSessionsForUser`) — a cutoff instant; any token issued
 *   at or before it is dead. Backs logout-all, password change/reset, and Admin forced
 *   invalidation.
 *
 * Every key is written with a TTL no longer than the longest-lived token it could shadow, so the
 * list self-cleans and never grows unbounded.
 */
@Injectable()
export class TokenRevocationService {
  /** Longest lifetime any token we issue can have — refresh tokens outlive access tokens. */
  private readonly longestTokenTtlSeconds: number;

  constructor(
    private readonly redis: RedisService,
    appConfig: AppConfigService,
  ) {
    this.longestTokenTtlSeconds = Math.max(
      parseDurationToSeconds(appConfig.jwtExpiresIn),
      parseDurationToSeconds(appConfig.refreshTokenExpiresIn),
    );
  }

  /**
   * @description Revokes a single token. The entry lives until the token's own `exp` (plus a
   * skew buffer), after which the token is worthless anyway and the key can vanish.
   * @param jti - The token's `jti` claim.
   * @param expiresAtEpochSeconds - The token's `exp` claim (epoch seconds).
   */
  async revokeToken(jti: string, expiresAtEpochSeconds: number): Promise<void> {
    const ttl = expiresAtEpochSeconds - nowEpochSeconds() + CLOCK_SKEW_BUFFER_SECONDS;
    if (ttl <= 0) return; // already expired — nothing to shadow
    await this.redis.setWithTtl(`${REVOKED_TOKEN_KEY_PREFIX}${jti}`, '1', ttl);
  }

  /**
   * @description Atomically revokes a single-use token and reports whether *this* call did it.
   * `false` means it was already revoked/used — including by a concurrent request racing the same
   * token, which a separate `isTokenRevoked()` then `revokeToken()` pair couldn't rule out.
   * @param jti - The token's `jti` claim.
   * @param expiresAtEpochSeconds - The token's `exp` claim (epoch seconds).
   */
  async claimToken(jti: string, expiresAtEpochSeconds: number): Promise<boolean> {
    const ttl = expiresAtEpochSeconds - nowEpochSeconds() + CLOCK_SKEW_BUFFER_SECONDS;
    if (ttl <= 0) return false; // expired — verification should already have rejected it
    return this.redis.setIfAbsent(`${REVOKED_TOKEN_KEY_PREFIX}${jti}`, '1', ttl);
  }

  /** @description Whether this exact token has been revoked. */
  async isTokenRevoked(jti: string): Promise<boolean> {
    return this.redis.exists(`${REVOKED_TOKEN_KEY_PREFIX}${jti}`);
  }

  /**
   * @description Ends one session chain (a sign-in and everything rotated from it). The entry
   * must outlive the newest token in the chain; once revoked the chain can't rotate again, so one
   * longest-token lifetime from now covers it.
   * @param sid - The tokens' shared `sid` claim.
   */
  async revokeSession(sid: string): Promise<void> {
    await this.redis.setWithTtl(
      `${REVOKED_SESSION_KEY_PREFIX}${sid}`,
      '1',
      this.longestTokenTtlSeconds + CLOCK_SKEW_BUFFER_SECONDS,
    );
  }

  /** @description Whether this session chain has been ended. */
  async isSessionRevoked(sid: string): Promise<boolean> {
    return this.redis.exists(`${REVOKED_SESSION_KEY_PREFIX}${sid}`);
  }

  /**
   * @description Invalidates every token this user currently holds, on every device, by
   * recording "now" (epoch **milliseconds**) as a cutoff: any token issued at or before it is
   * rejected. Millisecond precision matters — a session issued right after this call (e.g. by
   * `changePassword`) usually lands in the same wall-clock second, and a seconds-precision cutoff
   * would revoke it too. Tokens obtained after this call work normally — this ends existing
   * sessions, it doesn't lock the account.
   *
   * The key must outlive every token issued before it — refresh tokens included, not just access
   * tokens, or a pre-cutoff refresh token would start working again once the key expired.
   * @param userId - The user whose sessions are being ended.
   * @returns The cutoff written (epoch ms), so a caller issuing a new session can stamp it later.
   */
  async revokeAllSessionsForUser(userId: string): Promise<number> {
    const cutoffMs = Date.now();
    await this.redis.setWithTtl(
      `${REVOKED_USER_KEY_PREFIX}${userId}`,
      String(cutoffMs),
      this.longestTokenTtlSeconds + CLOCK_SKEW_BUFFER_SECONDS,
    );
    return cutoffMs;
  }

  /**
   * @description Whether a token issued at this instant falls on the revoked side of the user's
   * cutoff.
   * @param userId - The token's `sub` claim.
   * @param tokenIssuedAtMs - When the token was issued, epoch ms (see `tokenIssuedAtMs`).
   */
  async isUserSessionRevoked(userId: string, tokenIssuedAtMs: number): Promise<boolean> {
    const raw = await this.redis.get(`${REVOKED_USER_KEY_PREFIX}${userId}`);
    if (raw === null) return false;
    let cutoffMs = Number(raw);
    // Legacy seconds cutoff: treat it as the *end* of that second, so nothing issued within it
    // slips through.
    if (cutoffMs < LEGACY_SECONDS_CUTOFF_THRESHOLD) cutoffMs = cutoffMs * 1000 + 999;
    return tokenIssuedAtMs <= cutoffMs;
  }
}

/**
 * @description A token's issue time in epoch ms: the `iatMs` claim `AuthService#issueSession`
 * stamps, or — for a token minted before that claim existed — the start of its `iat` second,
 * the conservative (earliest-possible) reading.
 */
export function tokenIssuedAtMs(payload: { iat: number; iatMs?: number }): number {
  return typeof payload.iatMs === 'number' ? payload.iatMs : payload.iat * 1000;
}

function nowEpochSeconds(): number {
  return Math.floor(Date.now() / 1000);
}
