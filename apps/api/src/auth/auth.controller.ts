import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { AuthSession } from '@topsprep/types';
import { AuthService } from './auth.service.js';
import { AppConfigService } from '../config/app-config.service.js';
import {
  buildRefreshTokenCookieOptions,
  REFRESH_TOKEN_COOKIE_NAME,
} from './constants/auth.constant.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { AccountLoginThrottleGuard } from './guards/account-login-throttle.guard.js';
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
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    const { user, accessToken, refreshToken } = await this.authService.register(dto);
    res.cookie(
      REFRESH_TOKEN_COOKIE_NAME,
      refreshToken,
      buildRefreshTokenCookieOptions(this.appConfig.cookieSecure, this.appConfig.cookieDomain),
    );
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
      buildRefreshTokenCookieOptions(this.appConfig.cookieSecure, this.appConfig.cookieDomain),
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
  // Google redirects here with the authorization code; GoogleAuthGuard exchanges it and runs
  // GoogleStrategy#validate before this handler executes, populating req.user.
  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  async googleAuthCallback(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    const { user, accessToken, refreshToken } = await this.authService.loginOrRegisterWithGoogle(
      req.user as GoogleProfile,
    );
    res.cookie(
      REFRESH_TOKEN_COOKIE_NAME,
      refreshToken,
      buildRefreshTokenCookieOptions(this.appConfig.cookieSecure, this.appConfig.cookieDomain),
    );
    return { user, accessToken };
  }
}
