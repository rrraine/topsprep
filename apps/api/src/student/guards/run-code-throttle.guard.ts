import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { AuthenticatedUser } from '../../auth/index.js';
import { AppConfigService } from '../../config/index.js';
import { RedisRateLimiterService } from '../../redis/index.js';

// Forces a minimum spacing between calls, independent of the sustained window below — without
// this, a student could burn the whole SUSTAINED_LIMIT in the first couple seconds of the
// window, sending a burst of up to SUSTAINED_LIMIT * 25 Judge0 submissions (RunCodeDto.testCases,
// ArrayMaxSize(25)) at once to a finite self-hosted sandbox pool. `limit: 1` over this window is
// a fixed-window stand-in for "no two calls within 3s" — same imprecision the login/register
// throttle already accepts (a call could land near a window boundary), fine for load-smoothing
// rather than a hard security boundary. No escalation: a tripped cooldown just re-arms after
// COOLDOWN_WINDOW_MS, it doesn't get longer on repeat offense.
const COOLDOWN_WINDOW_MS = 3_000;
const COOLDOWN_LIMIT = 1;

// The sustained per-account budget. 10/60s is generous for real edit-run-read iteration (every
// ~10-20s at the fastest a student actually reads output) while cutting the worst case from the
// unthrottled default (60 req/min per IP, up to 25 Judge0 submissions each = 1,500/min) down to
// 250 Judge0 submissions/minute — now scoped per account rather than per IP, since this route is
// authenticated and per-IP would collaterally throttle a whole shared-network classroom.
const SUSTAINED_WINDOW_MS = 60_000;
const SUSTAINED_LIMIT = 10;

/**
 * @description Per-account cost-aware rate limit for `POST /student/practice/run-code`, the only
 * route in the codebase that fans out to real external-service compute (self-hosted Judge0 — see
 * docs/TO-RESOLVE.md #32). Two independent, sequential checks against the same
 * `RedisRateLimiterService` primitive `AccountLoginThrottleGuard` uses: a 3s/1-call cooldown
 * (burst protection — checked first, so a cooldown-blocked call never also consumes the sustained
 * budget) and a 60s/10-call sustained window. Keyed on `request.user.id` (populated by
 * `JwtAuthGuard`, which must run before this guard in the route's `@UseGuards` list) rather than
 * IP — this route is always authenticated, so per-account is both more precise and fairer than
 * per-IP here. Fails open on Redis errors and skips under `NODE_ENV=test`, matching
 * `AccountLoginThrottleGuard` — this is a cost/abuse control, not an auth boundary.
 */
@Injectable()
export class RunCodeThrottleGuard implements CanActivate {
  constructor(
    private readonly rateLimiter: RedisRateLimiterService,
    private readonly appConfig: AppConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.appConfig.isTest) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const userId = (request.user as AuthenticatedUser | undefined)?.id;
    // No authenticated user isn't this guard's concern — JwtAuthGuard (which runs first) already
    // rejects an unauthenticated request before this guard would ever see one.
    if (!userId) {
      return true;
    }

    const cooldown = await this.rateLimiter.checkAndIncrement(
      'run-code-cooldown',
      userId,
      COOLDOWN_WINDOW_MS,
      COOLDOWN_LIMIT,
      COOLDOWN_WINDOW_MS,
    );
    if (cooldown.isBlocked) {
      this.blockWith(context, cooldown.timeToBlockExpire);
    }

    const sustained = await this.rateLimiter.checkAndIncrement(
      'run-code-window',
      userId,
      SUSTAINED_WINDOW_MS,
      SUSTAINED_LIMIT,
      SUSTAINED_WINDOW_MS,
    );
    if (sustained.isBlocked) {
      this.blockWith(context, sustained.timeToBlockExpire);
    }

    return true;
  }

  private blockWith(context: ExecutionContext, retryAfterSeconds: number): never {
    context.switchToHttp().getResponse<Response>().header('Retry-After', String(retryAfterSeconds));
    throw new ThrottlerException();
  }
}
