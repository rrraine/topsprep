import {
  type ArgumentsHost,
  Catch,
  ConflictException,
  type ExceptionFilter,
  HttpException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppConfigService } from '../../config/index.js';
import type { GoogleOAuthErrorCode } from '../constants/auth.constant.js';
import { GoogleOAuthCallbackException } from '../exceptions/google-oauth-callback.exception.js';

/**
 * @description Scoped to `googleAuthCallback()` only (`@UseFilters`). The browser reaches that
 * route via a top-level navigation from Google, not a fetch the Student PWA can read a JSON error
 * body from — so any failure has to become a redirect back to the frontend, carrying a
 * machine-readable `?googleError=<code>` the sign-in screen maps to copy, not an HTTP error
 * response (docs/TO-RESOLVE.md #8/#30). Catches every `HttpException` reachable from this route's
 * pipeline: `GoogleOAuthCallbackException` from `GoogleStrategy`/`GoogleAuthCallbackGuard` carries
 * its own code; `AuthService#loginOrRegisterWithGoogle`'s `UnauthorizedException` (email not
 * verified) and `ConflictException` (email already registered locally) are mapped by type; anything
 * else falls back to `server_error` rather than leaking exception internals into the redirect URL.
 */
@Injectable()
@Catch(HttpException)
export class GoogleOAuthRedirectFilter implements ExceptionFilter {
  private readonly logger = new Logger(GoogleOAuthRedirectFilter.name);

  constructor(private readonly appConfig: AppConfigService) {}

  catch(exception: HttpException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const errorCode = this.toErrorCode(exception);

    if (errorCode === 'server_error') {
      this.logger.error(`Unhandled Google OAuth callback failure: ${exception.message}`);
    }

    response.redirect(`${this.appConfig.frontendUrl}/?googleError=${errorCode}`);
  }

  private toErrorCode(exception: HttpException): GoogleOAuthErrorCode {
    if (exception instanceof GoogleOAuthCallbackException) return exception.errorCode;
    if (exception instanceof ConflictException) return 'account_conflict';
    if (exception instanceof UnauthorizedException) return 'email_not_verified';
    return 'server_error';
  }
}
