import type { Role } from '@topsprep/types';

/**
 * Shape of `request.user` after `JwtAuthGuard` runs — built by `JwtStrategy#validate` from the
 * verified access-token payload. Carries the revocation handles (`jti`, `issuedAt`, `expiresAt`)
 * as well as identity, so a route handler can end *this* session (logout) without re-parsing the
 * raw token.
 */
export interface AuthenticatedUser {
  id: string;
  role: Role;
  /** The access token's `jti` claim — the key the per-token revocation list uses. */
  jti: string;
  /** The session-chain id (`sid` claim) — revoked on logout so the paired refresh token dies too.
   * Absent on tokens minted before the claim existed. */
  sid?: string;
  /** The session's "remember me" choice (`remember` claim). Absent on older tokens, which count
   * as remembered. */
  remember?: boolean;
  /** The token's `iat` claim, epoch seconds — compared against a per-user "revoked before" cutoff. */
  issuedAt: number;
  /** The token's `exp` claim, epoch seconds — bounds the TTL of any revocation entry we write for it. */
  expiresAt: number;
}
