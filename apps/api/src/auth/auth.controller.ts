import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { AuthSession, SafeUser } from '@topsprep/types';
import { AuthService } from './auth.service.js';
import { AppConfigService } from '../config/app-config.service.js';
import {
  buildRefreshTokenCookieOptions,
  REFRESH_TOKEN_COOKIE_NAME,
} from './constants/auth.constant.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { DeleteAccountDto } from './dto/delete-account.dto.js';
import { ExchangeGoogleCodeDto } from './dto/exchange-google-code.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto.js';
import { SetPasswordDto } from './dto/set-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { GoogleOAuthRedirectFilter } from './filters/google-oauth-redirect.filter.js';
import { GoogleOAuthExchangeService } from './google-oauth-exchange.service.js';
import { AccountLoginThrottleGuard } from './guards/account-login-throttle.guard.js';
import { GoogleAuthCallbackGuard } from './guards/google-auth-callback.guard.js';
import { GoogleAuthGuard } from './guards/google-auth.guard.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from './interfaces/authenticated-user.interface.js';
import type { GoogleProfile } from './interfaces/google-profile.interface.js';

// Auth has its own controller per this module's scaffold ticket, but
// docs/ARCHITECTURE.md marks Student API/Admin API as the only externally-reachable
// layer, with Auth as an internal Shared Service. Resolved: Auth API is public and
// stands on its own — see docs/ARCHITECTURE.md §3/§9 (2026-08-28 change note).
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly appConfig: AppConfigService,
    private readonly googleOAuthExchange: GoogleOAuthExchangeService,
  ) {}

  @Get('status')
  getStatus(): ReturnType<AuthService['getModuleStatus']> {
    return this.authService.getModuleStatus();
  }

  // Per-IP throttle tighter than the app-wide default (docs/ARCHITECTURE.md §9 "Registration
  // abuse"), plus the per-account dimension (AccountLoginThrottleGuard) required alongside it.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @UseGuards(AccountLoginThrottleGuard)
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterDto): Promise<AuthSession> {
    // No refresh cookie: a new password account must verify its email before it can sign in.
    const { user, accessToken } = await this.authService.register(dto);
    return { user, accessToken };
  }

  // Same per-IP + per-account throttle rationale as register (docs/ARCHITECTURE.md §9 "Rate
  // limiting granularity").
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @UseGuards(AccountLoginThrottleGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    const { user, accessToken, refreshToken } = await this.authService.login(dto);
    res.cookie(
      REFRESH_TOKEN_COOKIE_NAME,
      refreshToken,
      buildRefreshTokenCookieOptions(
        this.appConfig.cookieSecure,
        this.appConfig.cookieDomain,
        this.appConfig.refreshTokenExpiresIn,
      ),
    );
    return { user, accessToken };
  }

  // Per-IP only, same as googleAuth()/googleAuthCallback() — the caller doesn't have a valid
  // access token by definition (that's the whole point of this route), so there's no email/user
  // id to key a per-account dimension on the way AccountLoginThrottleGuard does for login/register.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  // Trades the httpOnly refresh-token cookie (path-scoped to exactly this route — see
  // buildRefreshTokenCookieOptions) for a new access + refresh pair, rotating the old refresh
  // token out (AuthService#refreshSession revokes it before issuing the new one) rather than just
  // re-validating and reusing it (docs/TO-RESOLVE.md #2, rule 7's "refresh-token rotation"
  // requirement). Unblocks the real fix half of docs/TO-RESOLVE.md #34's stopgap: `authorizedFetch`
  // currently jumps straight to clearing the session on a 401 — a follow-up can now call this
  // first and only fall back to that redirect if refresh itself fails.
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    const currentRefreshToken: unknown = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
    if (typeof currentRefreshToken !== 'string' || !currentRefreshToken) {
      throw new UnauthorizedException('Missing refresh token; sign in again');
    }

    const { user, accessToken, refreshToken } =
      await this.authService.refreshSession(currentRefreshToken);
    res.cookie(
      REFRESH_TOKEN_COOKIE_NAME,
      refreshToken,
      buildRefreshTokenCookieOptions(
        this.appConfig.cookieSecure,
        this.appConfig.cookieDomain,
        this.appConfig.refreshTokenExpiresIn,
      ),
    );
    return { user, accessToken };
  }

  // Ends the current session: revokes this access token by its `jti` (Redis revocation list, so
  // it stops working immediately despite still being in-date) and clears the refresh-token
  // cookie. Requires a valid access token — a logout request that isn't authenticated has
  // nothing to revoke. Returns 204. `?scope=all` ends every session this user holds on every
  // device (docs/ARCHITECTURE.md §9 forced invalidation, self-service form).
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Query('scope') scope: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    if (scope === 'all') {
      await this.authService.revokeAllSessions(user.id);
    } else {
      await this.authService.logout(user);
    }
    res.clearCookie(
      REFRESH_TOKEN_COOKIE_NAME,
      buildRefreshTokenCookieOptions(this.appConfig.cookieSecure, this.appConfig.cookieDomain),
    );
  }

  // Same per-IP throttle rationale as login/register — this route is guarded (a valid access
  // token is required), but still lightly throttled per rule 7's blanket requirement for the
  // whole /auth/* surface. No per-account dimension needed on top of that: JwtAuthGuard already
  // scopes every request to one known account.
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  @HttpCode(HttpStatus.OK)
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<SafeUser> {
    return this.authService.updateProfile(user.id, dto);
  }

  // Tighter than updateProfile()'s — this route takes a password guess (currentPassword), so it
  // gets the same limit login/register use for the same reason: bound brute-force attempts, here
  // against an already-stolen/leaked access token rather than an unauthenticated credential guess.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    const {
      user: updatedUser,
      accessToken,
      refreshToken,
    } = await this.authService.changePassword(user.id, dto);
    res.cookie(
      REFRESH_TOKEN_COOKIE_NAME,
      refreshToken,
      buildRefreshTokenCookieOptions(
        this.appConfig.cookieSecure,
        this.appConfig.cookieDomain,
        this.appConfig.refreshTokenExpiresIn,
      ),
    );
    return { user: updatedUser, accessToken };
  }

  // A Google-only account adding its first password (the service refuses once one exists). Same
  // tight throttle as changePassword(): it writes a credential from an access token alone.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @UseGuards(JwtAuthGuard)
  @Post('set-password')
  @HttpCode(HttpStatus.OK)
  async setPassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    const {
      user: updatedUser,
      accessToken,
      refreshToken,
    } = await this.authService.setPassword(user.id, dto);
    res.cookie(
      REFRESH_TOKEN_COOKIE_NAME,
      refreshToken,
      buildRefreshTokenCookieOptions(
        this.appConfig.cookieSecure,
        this.appConfig.cookieDomain,
        this.appConfig.refreshTokenExpiresIn,
      ),
    );
    return { user: updatedUser, accessToken };
  }

  // Same tighter throttle rationale as changePassword() — this route takes a password guess too.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @UseGuards(JwtAuthGuard)
  @Delete('account')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DeleteAccountDto,
  ): Promise<void> {
    return this.authService.deleteAccount(user.id, dto);
  }

  // Same per-IP + per-account throttle rationale as register/login (docs/ARCHITECTURE.md §9
  // "Rate limiting granularity"). Reusing AccountLoginThrottleGuard here rather than a bespoke
  // guard: it keys on `context.getHandler().name` + the submitted email, so this route gets its
  // own independent counter/bucket from login/register for free, without duplicating the rate
  // limiter primitive. Flow is forgot-password → login, not forgot-password → auto sign-in, so
  // this route never issues a session — it always returns the same generic message, whether or
  // not `email` matched an account (anti-enumeration, same rationale as login()).
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @UseGuards(AccountLoginThrottleGuard)
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: RequestPasswordResetDto): Promise<{ message: string }> {
    await this.authService.requestPasswordReset(dto.email);
    return { message: 'If an account exists for that email, a reset link has been sent.' };
  }

  // Per-IP only, same reasoning as googleAuth()/googleAuthCallback(): the request body carries a
  // reset token, not an email, so AccountLoginThrottleGuard's email-keyed dimension would only
  // ever no-op here. The 256-bit random token is itself the account-identifying credential; this
  // limit is defense-in-depth against brute-forcing it, not an anti-enumeration measure.
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<{ message: string }> {
    await this.authService.resetPassword(dto);
    return { message: 'Password updated. Please log in.' };
  }

  // Same per-IP-only rationale as reset-password(): the token is itself the account-identifying
  // credential, and this is a public GET (no email in the request) that AccountLoginThrottleGuard
  // couldn't key on anyway.
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @Get('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Query() dto: VerifyEmailDto): Promise<{ message: string }> {
    await this.authService.verifyEmail(dto.token);
    return { message: 'Email verified. You can now sign in.' };
  }

  // Public counterpart of resend-verification for a student who can't log in yet (login refuses
  // unverified accounts). Same two-dimension throttle as forgot-password — per IP and per email
  // (5 per 15 min), which also stops it being used to flood someone's inbox — and the same
  // always-identical response so it can't be used to discover which emails are registered.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @UseGuards(AccountLoginThrottleGuard)
  @Post('request-verification-email')
  @HttpCode(HttpStatus.OK)
  async requestVerificationEmail(
    @Body() dto: RequestPasswordResetDto,
  ): Promise<{ message: string }> {
    await this.authService.requestVerificationEmail(dto.email);
    return { message: 'If that account still needs verifying, a new link has been sent.' };
  }

  // Same per-IP throttle config as changePassword()/updateProfile() — authenticated (a known
  // account via JwtAuthGuard), so no per-account dimension needed on top of that.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @UseGuards(JwtAuthGuard)
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  async resendVerification(@CurrentUser() user: AuthenticatedUser): Promise<{ message: string }> {
    await this.authService.resendVerificationEmail(user.id);
    return { message: 'Verification email sent.' };
  }

  // Same per-IP throttle config as register/login (rule 7's blanket rate-limiting requirement
  // covers the whole /auth/* surface, not just the password routes). No per-account dimension
  // here — AccountLoginThrottleGuard keys on a submitted email in the request body, which these
  // GET routes never have, so it would only ever no-op.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  // Kicks off the redirect to Google's consent screen. GoogleAuthGuard (passport-google-oauth20)
  // handles the redirect itself — this method body never runs.
  @Get('google')
  @UseGuards(GoogleAuthGuard)
  googleAuth(): void {}

  // Same per-IP throttle rationale as googleAuth() above.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  // Google redirects here with the authorization code; GoogleAuthCallbackGuard (GoogleAuthGuard,
  // plus a handleRequest override that normalizes every failure into a GoogleOAuthCallbackException)
  // exchanges it and runs GoogleStrategy#validate before this handler executes, populating req.user.
  // The browser reaches this route via a top-level navigation from Google, not a fetch the Student
  // PWA can read a response body from — so success and failure both end in a redirect, never a
  // JSON body. Success: sets the refresh cookie as usual, then redirects to
  // `${FRONTEND_URL}/auth/callback?code=<code>`, a one-time code the frontend immediately exchanges
  // via POST /auth/google/exchange for the real AuthSession. Failure: GoogleOAuthRedirectFilter
  // catches it and redirects to `${FRONTEND_URL}/?googleError=<code>` instead (docs/TO-RESOLVE.md
  // #8/#30).
  @Get('google/callback')
  @UseGuards(GoogleAuthCallbackGuard)
  @UseFilters(GoogleOAuthRedirectFilter)
  async googleAuthCallback(@Req() req: Request, @Res() res: Response): Promise<void> {
    const { user, accessToken, refreshToken } = await this.authService.loginOrRegisterWithGoogle(
      req.user as GoogleProfile,
    );
    res.cookie(
      REFRESH_TOKEN_COOKIE_NAME,
      refreshToken,
      buildRefreshTokenCookieOptions(
        this.appConfig.cookieSecure,
        this.appConfig.cookieDomain,
        this.appConfig.refreshTokenExpiresIn,
      ),
    );
    const code = await this.googleOAuthExchange.createExchangeCode({ user, accessToken });
    res.redirect(`${this.appConfig.frontendUrl}/auth/callback?code=${code}`);
  }

  // Same per-IP throttle rationale as googleAuth() above — public, unauthenticated by design
  // (the whole point is that the caller doesn't have a token yet), and a real fetch this time, so
  // it returns AuthSession like login()/register() rather than redirecting.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @Post('google/exchange')
  @HttpCode(HttpStatus.OK)
  async exchangeGoogleCode(@Body() dto: ExchangeGoogleCodeDto): Promise<AuthSession> {
    const session = await this.googleOAuthExchange.consumeExchangeCode(dto.code);
    if (!session) {
      throw new UnauthorizedException('Invalid or expired code');
    }
    return session;
  }
}
