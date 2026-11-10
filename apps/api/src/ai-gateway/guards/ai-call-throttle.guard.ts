import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { AuthenticatedUser } from '../../auth/index.js';
import { AppConfigService } from '../../config/index.js';
import { RedisRateLimiterService } from '../../redis/index.js';

const WINDOW_MS = 300_000; // 5 min
const LIMIT = 20;

/**
 * @description Per-account dimension of rate limiting for AI Gateway-backed routes — each call
 * triggers a real, billed Gemini request, so JWT auth alone isn't enough of a brake against a
 * scripted account hammering the endpoint. Currently has no route wired to it (its one caller,
 * `explain-item`, was dropped as orphaned — see TO-RESOLVE #43); kept for the next route that
 * calls the AI Gateway directly from a controller.
 * Tuned for AI-call cost rather than login-abuse: `AccountLoginThrottleGuard`'s 5-per-15-min is
 * appropriate for brute-forcing credentials, not for a student legitimately revealing many
 * practice items in one session — 20 calls per 5 minutes stays generous for real use while still
 * bounding worst-case Gemini spend per account.
 *
 * Keys on the authenticated user's id (`request.user.id`, set by `JwtAuthGuard`, which must run
 * before this guard in the route's `@UseGuards` list) rather than email, since every route this
 * guards is already JWT-authenticated. Mirrors `AccountLoginThrottleGuard`'s structure and shares
 * the same `RedisRateLimiterService` primitive so both dimensions get identical block/backoff
 * behavior; kept as a standalone guard rather than a second named `@nestjs/throttler` throttler
 * for the same reason — this dimension only belongs on AI Gateway-backed routes, not every route.
 */
@Injectable()
export class AiCallThrottleGuard implements CanActivate {
  constructor(
    private readonly rateLimiter: RedisRateLimiterService,
    private readonly appConfig: AppConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.appConfig.isTest) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const userId = request.user?.id;

    // No authenticated user isn't this guard's concern — JwtAuthGuard (which must run first)
    // already rejects the request before this point.
    if (!userId) {
      return true;
    }

    const key = `${context.getHandler().name}:${userId}`;
    const { isBlocked, timeToBlockExpire } = await this.rateLimiter.checkAndIncrement(
      'ai-call',
      key,
      WINDOW_MS,
      LIMIT,
      WINDOW_MS,
    );

    if (isBlocked) {
      // The one header a blocked client actually needs — how long to back off — matching the
      // standard 429 convention `ThrottlerGuard`/`AccountLoginThrottleGuard` already follow.
      context
        .switchToHttp()
        .getResponse<Response>()
        .header('Retry-After', String(timeToBlockExpire));
      throw new ThrottlerException();
    }

    return true;
  }
}
