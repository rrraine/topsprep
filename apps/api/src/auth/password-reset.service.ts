import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RedisService } from '../redis/index.js';
import { AppConfigService } from '../config/app-config.service.js';
import {
  PASSWORD_RESET_ACTIVE_KEY_PREFIX,
  PASSWORD_RESET_TOKEN_KEY_PREFIX,
} from './constants/auth.constant.js';

/**
 * @description Backs the forgot-password flow's reset-token handoff, the same shape
 * `GoogleOAuthExchangeService` uses for its exchange code (Redis `setWithTtl` + `takeOnce`/GETDEL
 * — single-use, self-evicting, never a system of record). Redis stores only the SHA-256 hash of
 * the raw token, never the token itself, so a Redis dump can't be turned into a usable reset link
 * the way it could if the raw value were stored. The raw token exists only in the emailed link and
 * the reset request's body.
 *
 * `createResetToken` also invalidates any earlier unused token for the same user (via the
 * `:active:` pointer), so requesting a new reset link kills an older one still sitting in an
 * inbox — docs/ARCHITECTURE.md §9's "same handling as refresh tokens" requirement.
 */
@Injectable()
export class PasswordResetService {
  constructor(
    private readonly redis: RedisService,
    private readonly appConfig: AppConfigService,
  ) {}

  /**
   * @description Mints a fresh single-use reset token for `userId`, superseding any earlier
   * unused one, and returns the raw token to email to the user.
   * @param userId - The account the token is being issued for.
   */
  async createResetToken(userId: string): Promise<string> {
    const activeKey = `${PASSWORD_RESET_ACTIVE_KEY_PREFIX}${userId}`;
    const previousHash = await this.redis.get(activeKey);
    if (previousHash) {
      await this.redis.takeOnce(`${PASSWORD_RESET_TOKEN_KEY_PREFIX}${previousHash}`);
    }

    const token = randomBytes(32).toString('base64url');
    const hash = this.hash(token);
    const ttlSeconds = this.appConfig.passwordResetTokenTtlMinutes * 60;

    await this.redis.setWithTtl(`${PASSWORD_RESET_TOKEN_KEY_PREFIX}${hash}`, userId, ttlSeconds);
    await this.redis.setWithTtl(activeKey, hash, ttlSeconds);

    return token;
  }

  /**
   * @description Atomically consumes `token`, returning the user id it was issued for, or `null`
   * if it's unknown, expired, or already used. A second call for the same token always returns
   * `null` (Redis `GETDEL` under the hood) — a reset link can't be replayed.
   * @param token - The raw token submitted on the reset-password form.
   */
  async consumeResetToken(token: string): Promise<string | null> {
    const hash = this.hash(token);
    const userId = await this.redis.takeOnce(`${PASSWORD_RESET_TOKEN_KEY_PREFIX}${hash}`);
    if (userId) {
      // Best-effort cleanup of the now-stale `:active:` pointer; a miss here just means a future
      // createResetToken call finds nothing to supersede, which is harmless.
      await this.redis.takeOnce(`${PASSWORD_RESET_ACTIVE_KEY_PREFIX}${userId}`);
    }
    return userId;
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
