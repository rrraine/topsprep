import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request } from 'express';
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
 */
@Injectable()
export class AccountLoginThrottleGuard implements CanActivate {
  constructor(private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const email = (request.body as { email?: unknown })?.email;

    // No email in the body isn't this guard's concern — the route's own validation (ValidationPipe
    // + DTO) rejects the request before it does anything account-sensitive.
    if (typeof email !== 'string' || email.trim().length === 0) {
      return true;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const key = `throttle:account:${context.getHandler().name}:${normalizedEmail}`;
    const { count } = await this.redis.incrementWithExpiry(key, WINDOW_MS);

    if (count > LIMIT) {
      throw new ThrottlerException();
    }

    return true;
  }
}
