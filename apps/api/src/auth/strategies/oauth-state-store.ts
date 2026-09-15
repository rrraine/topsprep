import { createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import {
  INVALID_OAUTH_STATE_MESSAGE,
  OAUTH_STATE_HMAC_INFO,
  OAUTH_STATE_TTL_MS,
} from '../constants/auth.constant.js';

type StateStoreCallback = (err: Error | null, state?: string) => void;
type StateVerifyCallback = (err: Error | null, ok?: boolean, info?: { message: string }) => void;

/**
 * @description Derives a signing key for `StatelessOAuthStateStore` from the same secret that
 * signs access tokens (`AppConfigService#jwtAccessSecret`), rather than requiring a dedicated env
 * var — `OAUTH_STATE_HMAC_INFO` is HKDF's domain-separation label, so this key can never collide
 * with (or be confused for) the JWT signing key itself despite sharing the same root secret.
 * @param jwtAccessSecret - `AppConfigService#jwtAccessSecret`.
 */
export function deriveOAuthStateSigningKey(jwtAccessSecret: string): Buffer {
  return Buffer.from(hkdfSync('sha256', jwtAccessSecret, '', OAUTH_STATE_HMAC_INFO, 32));
}

/**
 * @description Stateless, self-verifying CSRF `state` store for `passport-oauth2` (the base class
 * `passport-google-oauth20` extends) — docs/TO-RESOLVE.md #7. `passport-oauth2`'s built-in
 * `state: true` needs `req.session` (`express-session`), which this backend deliberately doesn't
 * run — session state lives in a JWT + Redis, never server memory (docs/ARCHITECTURE.md §5).
 * Passport's `store` constructor option, when given an object (not `true`), substitutes it for the
 * session-backed default entirely — `GoogleStrategy` passes an instance of this class there.
 *
 * The `state` value handed to Google and checked back on the callback is
 * `<nonce>.<issuedAt>.<hmac>` — nothing is persisted server-side; `verify()` just re-derives the
 * HMAC over `<nonce>.<issuedAt>` and rejects a mismatch or an expired `issuedAt`
 * (`OAUTH_STATE_TTL_MS`). This is the standard "signed nonce" shape of CSRF protection: it proves
 * the callback's `state` was minted by this server (not forged/replayed from an attacker's own
 * OAuth flow — RFC 6749 §10.12) without needing to remember having minted it.
 */
export class StatelessOAuthStateStore {
  constructor(private readonly signingKey: Buffer) {}

  /** @description Called on `GET /auth/google` — mints and hands back a fresh signed state. */
  store(_req: Request, callback: StateStoreCallback): void {
    const nonce = randomBytes(16).toString('base64url');
    const issuedAt = Date.now().toString(36);
    const payload = `${nonce}.${issuedAt}`;
    callback(null, `${payload}.${this.sign(payload)}`);
  }

  /** @description Called on `GET /auth/google/callback` — verifies the `state` Google echoed back. */
  verify(_req: Request, providedState: unknown, callback: StateVerifyCallback): void {
    if (typeof providedState !== 'string') {
      callback(null, false, { message: INVALID_OAUTH_STATE_MESSAGE });
      return;
    }

    const parts = providedState.split('.');
    if (parts.length !== 3) {
      callback(null, false, { message: INVALID_OAUTH_STATE_MESSAGE });
      return;
    }

    const [nonce, issuedAtRaw, signature] = parts;
    if (nonce === undefined || issuedAtRaw === undefined || signature === undefined) {
      callback(null, false, { message: INVALID_OAUTH_STATE_MESSAGE });
      return;
    }

    const expected = this.sign(`${nonce}.${issuedAtRaw}`);
    if (!timingSafeEqualStrings(signature, expected)) {
      callback(null, false, { message: INVALID_OAUTH_STATE_MESSAGE });
      return;
    }

    const issuedAt = parseInt(issuedAtRaw, 36);
    if (!Number.isFinite(issuedAt) || Date.now() - issuedAt > OAUTH_STATE_TTL_MS) {
      callback(null, false, { message: INVALID_OAUTH_STATE_MESSAGE });
      return;
    }

    callback(null, true);
  }

  private sign(payload: string): string {
    return createHmac('sha256', this.signingKey).update(payload).digest('base64url');
  }
}

/**
 * @description Constant-time string comparison (via `Buffer`s of the encoded bytes) — guards the
 * signature check against a timing side-channel. `timingSafeEqual` throws on mismatched buffer
 * lengths rather than returning `false`, so length is checked first (itself not sensitive — an
 * HMAC-SHA256/base64url signature always has a single valid length).
 */
function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}
