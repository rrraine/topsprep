import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/index.js';
import { AppConfigService } from '../config/app-config.service.js';
import {
  EMAIL_VERIFICATION_ACTIVE_KEY_PREFIX,
  EMAIL_VERIFICATION_TOKEN_KEY_PREFIX,
} from './constants/auth.constant.js';

/**
 * @description Backs the email-verification flow (docs/ARCHITECTURE.md §9 "Require email
 * verification before an account is fully active") — the exact same shape as
 * `PasswordResetService`: Redis `setWithTtl` + `takeOnce`/GETDEL, single-use, self-evicting,
 * never a system of record. Redis stores only the SHA-256 hash of the raw token, never the token
 * itself, so a Redis dump can't be turned into a usable verification link.
 *
 * `createVerificationToken` also invalidates any earlier unused token for the same user (via the
 * `:active:` pointer), so resending a verification email kills an older link still sitting in an
 * inbox, same rationale as the password-reset flow's superseding behavior.
 */
@Injectable()
export class EmailVerificationService {
  constructor(
    private readonly redis: RedisService,
    private readonly appConfig: AppConfigService,
  ) {}

  /**
   * @description Mints a fresh single-use verification token for `userId`, superseding any
   * earlier unused one, and returns the raw token to email to the user.
   * @param userId - The account the token is being issued for.
   */
  async createVerificationToken(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const hash = this.hash(token);
    const ttlSeconds = this.appConfig.emailVerificationTokenTtlMinutes * 60;

    // Same atomic-swap rationale as PasswordResetService#createResetToken: whichever of two
    // concurrent calls for the same user reaches Redis second is guaranteed to see the first
    // one's hash here, so both get properly invalidated against each other.
    const activeKey = `${EMAIL_VERIFICATION_ACTIVE_KEY_PREFIX}${userId}`;
    const previousHash = await this.redis.setAndGetPrevious(activeKey, hash, ttlSeconds);
    if (previousHash) {
      await this.redis.takeOnce(`${EMAIL_VERIFICATION_TOKEN_KEY_PREFIX}${previousHash}`);
    }

    await this.redis.setWithTtl(
      `${EMAIL_VERIFICATION_TOKEN_KEY_PREFIX}${hash}`,
      userId,
      ttlSeconds,
    );

    return token;
  }

  /**
   * @description Atomically consumes `token`, returning the user id it was issued for, or `null`
   * if it's unknown, expired, or already used (Redis `GETDEL` under the hood) — a verification
   * link can't be replayed.
   * @param token - The raw token submitted on the verify-email link.
   */
  async consumeVerificationToken(token: string): Promise<string | null> {
    const hash = this.hash(token);
    return this.redis.takeOnce(`${EMAIL_VERIFICATION_TOKEN_KEY_PREFIX}${hash}`);
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
