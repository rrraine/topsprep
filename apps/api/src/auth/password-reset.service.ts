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
 * inbox — docs/ARCHITECTURE.md §9's "same handling as refresh tokens" requirement. The
 * read-and-invalidate step uses `RedisService#setAndGetPrevious` (one atomic `SET ... GET`)
 * rather than a separate `get()` then `setWithTtl()` pair — two concurrent `createResetToken`
 * calls for the same user (e.g. a double-submitted form) would otherwise both read "no earlier
 * token" and neither would invalidate the other's, leaving two valid reset links outstanding.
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
    const token = randomBytes(32).toString('base64url');
    const hash = this.hash(token);
    const ttlSeconds = this.appConfig.passwordResetTokenTtlMinutes * 60;

    // Atomic swap: whichever of two concurrent calls for the same user reaches Redis second is
    // guaranteed to see the first one's hash here (see RedisService#setAndGetPrevious), so both
    // get properly invalidated against each other instead of racing on a separate get()+set().
    const activeKey = `${PASSWORD_RESET_ACTIVE_KEY_PREFIX}${userId}`;
    const previousHash = await this.redis.setAndGetPrevious(activeKey, hash, ttlSeconds);
    if (previousHash) {
      await this.redis.takeOnce(`${PASSWORD_RESET_TOKEN_KEY_PREFIX}${previousHash}`);
    }

    await this.redis.setWithTtl(`${PASSWORD_RESET_TOKEN_KEY_PREFIX}${hash}`, userId, ttlSeconds);

    return token;
  }

  /**
   * @description Atomically consumes `token`, returning the user id it was issued for, or `null`
   * if it's unknown, expired, or already used. A second call for the same token always returns
   * `null` (Redis `GETDEL` under the hood) — a reset link can't be replayed. Deliberately doesn't
   * also clear the `:active:` pointer: unconditionally deleting it here raced against a
   * concurrent `createResetToken` call that had *just* pointed it at a brand-new token (deleting
   * that new token's pointer instead of this consumed one's). Leaving a consumed token's stale
   * pointer in place is harmless — the next `createResetToken` call swaps it out and
   * `takeOnce`s an already-gone key, a no-op — and it still self-evicts via its own TTL.
   * @param token - The raw token submitted on the reset-password form.
   */
  async consumeResetToken(token: string): Promise<string | null> {
    const hash = this.hash(token);
    return this.redis.takeOnce(`${PASSWORD_RESET_TOKEN_KEY_PREFIX}${hash}`);
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
