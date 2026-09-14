import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { INVALID_OAUTH_STATE_MESSAGE } from '../constants/auth.constant.js';
import { GoogleOAuthCallbackException } from '../exceptions/google-oauth-callback.exception.js';

interface PassportFailureInfo {
  message?: unknown;
}

/**
 * @description `GoogleAuthGuard` for the callback route specifically. The default
 * `AuthGuard#handleRequest` throws `err || new UnauthorizedException()` on any failure, which
 * `GoogleOAuthRedirectFilter` can't map to a specific `?googleError=` code — it would always see
 * a generic `UnauthorizedException`. This override normalizes every failure path into a
 * `GoogleOAuthCallbackException` with the right code before the filter ever runs:
 *
 * - The strategy already threw one (e.g. `missing_email`) — pass it through unchanged.
 * - No user, no `err`, and `info.message === INVALID_OAUTH_STATE_MESSAGE` —
 *   `StatelessOAuthStateStore#verify` rejected the callback's `state` (missing, malformed,
 *   forged, or expired — docs/TO-RESOLVE.md #7's CSRF check).
 * - No user and no `err` otherwise — passport-oauth2 failed authentication itself, the shape a
 *   denied consent screen takes (Google redirects back with `?error=access_denied`, which
 *   passport-oauth2 turns into a `fail()` call, not a thrown error).
 * - Any other unexpected `err` — an infrastructure/library failure, not a known OAuth outcome.
 */
@Injectable()
export class GoogleAuthCallbackGuard extends AuthGuard('google') {
  handleRequest<TUser = unknown>(
    err: unknown,
    user: TUser | false,
    info?: PassportFailureInfo,
  ): TUser {
    if (err instanceof GoogleOAuthCallbackException) {
      throw err;
    }
    if (err) {
      throw new GoogleOAuthCallbackException('server_error');
    }
    if (!user) {
      if (info?.message === INVALID_OAUTH_STATE_MESSAGE) {
        throw new GoogleOAuthCallbackException('invalid_state');
      }
      throw new GoogleOAuthCallbackException('access_denied');
    }
    return user;
  }
}
