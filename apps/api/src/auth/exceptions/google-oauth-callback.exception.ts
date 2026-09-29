import { HttpException, HttpStatus } from '@nestjs/common';
import type { GoogleOAuthErrorCode } from '../constants/auth.constant.js';

/**
 * @description Thrown anywhere along the `/auth/google/callback` request path (the strategy's
 * `validate()`, `GoogleAuthCallbackGuard`, or `AuthService#loginOrRegisterWithGoogle`) to signal
 * a specific, machine-readable OAuth failure. Never rendered as JSON — `GoogleOAuthRedirectFilter`
 * is the only thing that catches it, and turns `errorCode` into a redirect back to
 * `FRONTEND_URL` with `?googleError=<errorCode>` instead of a raw HTTP error response, since the
 * browser reached this route via a top-level navigation, not a fetch the frontend can read.
 */
export class GoogleOAuthCallbackException extends HttpException {
  constructor(public readonly errorCode: GoogleOAuthErrorCode) {
    super(`Google OAuth callback failed: ${errorCode}`, HttpStatus.UNAUTHORIZED);
  }
}
