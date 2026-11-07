import { Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import { AppConfigService } from '../../config/index.js';

/**
 * @description The app-wide rate limiter, but keyed on *who is asking* instead of only *where
 * from*. A request carrying a valid access token is counted against that account (`u:<userId>`);
 * anything else (login, register, health, a bad/expired token) is counted against the client IP,
 * exactly as before.
 *
 * Why: many students share one public IP (a campus or lab behind a single NAT). Counting by IP
 * alone makes a whole classroom share one 60-requests-a-minute bucket, so one busy student
 * locks out everyone beside them. Counting by account gives every student their own bucket.
 * Unauthenticated routes keep the IP key, so brute-force protection on `/auth/*` is unchanged
 * (and `AccountLoginThrottleGuard` still adds the per-email dimension there).
 *
 * The token is *verified* (signature + expiry against the access secret), never just decoded —
 * otherwise an attacker could forge `sub` to burn another student's bucket. Revocation is not
 * checked here: this guard only picks a counting key, and `JwtAuthGuard` still does the real
 * authentication afterwards.
 */
@Injectable()
export class UserAwareThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly appConfig: AppConfigService,
  ) {
    super(options, storageService, reflector);
  }

  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const header = (req.headers as Record<string, string | undefined> | undefined)?.authorization;
    if (header?.startsWith('Bearer ')) {
      try {
        const payload = await this.jwtService.verifyAsync<{ sub?: string; type?: string }>(
          header.slice('Bearer '.length),
          { secret: this.appConfig.jwtAccessSecret },
        );
        if (payload.sub && payload.type === 'access') return `u:${payload.sub}`;
      } catch {
        // Invalid or expired token: fall through to the IP key. JwtAuthGuard rejects it later.
      }
    }
    return (req.ip as string | undefined) ?? 'unknown';
  }
}
