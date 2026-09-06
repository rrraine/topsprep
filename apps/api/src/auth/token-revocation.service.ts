import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/index.js';
import { AppConfigService } from '../config/app-config.service.js';
import {
  parseDurationToSeconds,
  REVOKED_TOKEN_KEY_PREFIX,
  REVOKED_USER_KEY_PREFIX,
} from './constants/auth.constant.js';

// Small cushion (seconds) added to every revocation TTL so clock skew between this process,
// Redis, and the token signer can't let a still-valid token slip past an entry that expired
// a moment too early.
const CLOCK_SKEW_BUFFER_SECONDS = 60;

/**
 * @description The Redis-backed JWT revocation list (docs/ARCHITECTURE.md §5). The backend stays
 * stateless — a valid signature is still necessary — but a token also has to *not* be on this
 * list to be accepted (`JwtStrategy#validate` consults it on every guarded request). Two
 * granularities:
 *
 * - **Single session** (`revokeToken`) — one access token, by its `jti`. Backs `POST /auth/logout`.
 * - **Every session for a user** (`revokeAllSessionsForUser`) — a cutoff instant; any token issued
 *   at or before it is dead. Backs logout-all and the Admin forced-invalidation endpoint.
 *
 * Every key is written with a TTL no longer than the shadowed token's own remaining lifetime, so
 * the list self-cleans and never grows unbounded — Redis holds only entries that are still doing
 * something.
 */
@Injectable()
export class TokenRevocationService {
  private readonly accessTokenTtlSeconds: number;

  constructor(
    private readonly redis: RedisService,
    appConfig: AppConfigService,
  ) {
    this.accessTokenTtlSeconds = parseDurationToSeconds(appConfig.jwtExpiresIn);
  }

  /**
   * @description Revokes a single access token. The entry lives until the token's own `exp`
   * (plus a skew buffer), after which the token is worthless anyway and the key can vanish.
   * @param jti - The token's `jti` claim.
   * @param expiresAtEpochSeconds - The token's `exp` claim (epoch seconds).
   */
  async revokeToken(jti: string, expiresAtEpochSeconds: number): Promise<void> {
    const ttl = expiresAtEpochSeconds - nowEpochSeconds() + CLOCK_SKEW_BUFFER_SECONDS;
    if (ttl <= 0) return; // already expired — nothing to shadow
    await this.redis.setWithTtl(`${REVOKED_TOKEN_KEY_PREFIX}${jti}`, '1', ttl);
  }

  /** @description Whether this exact access token has been revoked (logout of one session). */
  async isTokenRevoked(jti: string): Promise<boolean> {
    return this.redis.exists(`${REVOKED_TOKEN_KEY_PREFIX}${jti}`);
  }

  /**
   * @description Invalidates every access token this user currently holds, on every device, by
   * recording "now" as a cutoff: any token whose `iat` is at or before it is rejected. Tokens
   * the user obtains *after* this call (e.g. by logging in again) have a later `iat` and work
   * normally — this ends existing sessions, it doesn't lock the account.
   *
   * The cutoff key only needs to outlive the longest-lived access token that could have been
   * issued before it, which is exactly one access-token lifetime (plus a skew buffer); once it
   * expires, every pre-cutoff token has expired on its own.
   * @param userId - The user whose sessions are being ended.
   */
  async revokeAllSessionsForUser(userId: string): Promise<void> {
    await this.redis.setWithTtl(
      `${REVOKED_USER_KEY_PREFIX}${userId}`,
      String(nowEpochSeconds()),
      this.accessTokenTtlSeconds + CLOCK_SKEW_BUFFER_SECONDS,
    );
  }

  /**
   * @description Whether a token with this `iat` falls on the revoked side of the user's cutoff.
   * @param userId - The token's `sub` claim.
   * @param tokenIssuedAtEpochSeconds - The token's `iat` claim (epoch seconds).
   */
  async isUserSessionRevoked(userId: string, tokenIssuedAtEpochSeconds: number): Promise<boolean> {
    const cutoff = await this.redis.get(`${REVOKED_USER_KEY_PREFIX}${userId}`);
    if (cutoff === null) return false;
    return tokenIssuedAtEpochSeconds <= Number(cutoff);
  }
}

function nowEpochSeconds(): number {
  return Math.floor(Date.now() / 1000);
}
