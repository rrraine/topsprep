import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request } from 'express';
import { AppConfigService } from '../../config/index.js';
import { RedisService } from '../../redis/index.js';

const WINDOW_MS = 900_000; // 15 min — matches the per-IP @Throttle window on the same routes.
const LIMIT = 5;

/**
 * @description Per-account dimension of login/registration rate limiting
 * (docs/CONVENTIONS.md §4.5, docs/ARCHITECTURE.md §9: per-IP alone is defeated by credential
 * stuffing across many IPs; per-account alone is defeated by spraying many accounts from one IP —
 * both are required). Deliberately a standalone guard rather than a second named
 * `@nestjs/throttler` throttler: a named throttler applies to every route unless every other
 * controller opts out, which isn't worth it for a dimension only `/auth/register` and
 * `/auth/login` need. Keys on the submitted email, independent of source IP, using the same
 * Redis fixed-window counter primitive as `ThrottlerStorageRedisService`. Throws the identical
 * `ThrottlerException` the IP dimension throws, so a client can't tell which dimension tripped.
 * Fails open on a Redis error (logged) — like `ThrottlerStorageRedisService`, this is an
 * availability control, not a deny-by-default security one, so an outage shouldn't block login.
 * Also skips entirely under `NODE_ENV=test`, matching `ThrottlerModule`'s `skipIf: () =>
 * config.isTest` (app.module.ts) — otherwise this dimension would trip on any e2e test that
 * retries login/register 6+ times against the same email, while the IP dimension stays disabled.
 */
@Injectable()
export class AccountLoginThrottleGuard implements CanActivate {
  private readonly logger = new Logger(AccountLoginThrottleGuard.name);

  constructor(
    private readonly redis: RedisService,
    private readonly appConfig: AppConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.appConfig.isTest) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const email = (request.body as { email?: unknown })?.email;

    // No email in the body isn't this guard's concern — the route's own validation (ValidationPipe
    // + DTO) rejects the request before it does anything account-sensitive.
    if (typeof email !== 'string' || email.trim().length === 0) {
      return true;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const key = `throttle:account:${context.getHandler().name}:${normalizedEmail}`;

    let count: number;
    try {
      ({ count } = await this.redis.incrementWithExpiry(key, WINDOW_MS));
    } catch (error) {
      this.logger.warn(
        `Redis unavailable for account throttle (key: ${key}) — failing open: ${(error as Error).message}`,
      );
      return true;
    }

    if (count > LIMIT) {
      throw new ThrottlerException();
    }

    return true;
  }
}
