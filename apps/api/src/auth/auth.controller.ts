import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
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
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { GoogleAuthGuard } from './guards/google-auth.guard.js';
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
  // abuse"). Per-account limiting and a Redis-backed store are follow-up work — see PR notes.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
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

  // Same per-IP throttle rationale as register (docs/ARCHITECTURE.md §9 "Rate limiting
  // granularity"). Per-account limiting and a Redis-backed store are follow-up work.
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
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

  // Kicks off the redirect to Google's consent screen. GoogleAuthGuard (passport-google-oauth20)
  // handles the redirect itself — this method body never runs.
  @Get('google')
  @UseGuards(GoogleAuthGuard)
  googleAuth(): void {}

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
