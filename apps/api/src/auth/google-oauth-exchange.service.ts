import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { AuthSession } from '@topsprep/types';
import { RedisService } from '../redis/index.js';
import {
  GOOGLE_OAUTH_EXCHANGE_CODE_PREFIX,
  GOOGLE_OAUTH_EXCHANGE_CODE_TTL_SECONDS,
} from './constants/auth.constant.js';

/**
 * @description Backs the redirect-to-frontend handoff for `/auth/google/callback`
 * (docs/TO-RESOLVE.md #8). The callback reaches the browser via a top-level navigation from
 * Google, not a fetch the Student PWA can read a JSON body from — so instead of returning
 * `AuthSession` directly, the callback stores it here under a random one-time code and redirects
 * to `${FRONTEND_URL}/auth/callback?code=<code>`; the frontend immediately calls
 * `POST /auth/google/exchange` with that code to get the real `AuthSession` back over a normal
 * fetch. The code is single-use (Redis `GETDEL` — see `RedisService#takeOnce`) and short-lived,
 * so it's never a meaningfully replayable credential even if it leaked via a referrer header or
 * browser history.
 */
@Injectable()
export class GoogleOAuthExchangeService {
  constructor(private readonly redis: RedisService) {}

  /**
   * @description Stores `session` under a fresh random code and returns the code.
   * @param session - The already-issued `{ user, accessToken }` pair to hand off.
   */
  async createExchangeCode(session: AuthSession): Promise<string> {
    const code = randomBytes(32).toString('base64url');
    await this.redis.setWithTtl(
      `${GOOGLE_OAUTH_EXCHANGE_CODE_PREFIX}${code}`,
      JSON.stringify(session),
      GOOGLE_OAUTH_EXCHANGE_CODE_TTL_SECONDS,
    );
    return code;
  }

  /**
   * @description Consumes `code`, returning the session it was issued for, or `null` if the code
   * is unknown, expired, or already used.
   * @param code - The code from `?code=` on the frontend's `/auth/callback` route.
   */
  async consumeExchangeCode(code: string): Promise<AuthSession | null> {
    const raw = await this.redis.takeOnce(`${GOOGLE_OAUTH_EXCHANGE_CODE_PREFIX}${code}`);
    if (raw === null) return null;
    return JSON.parse(raw) as AuthSession;
  }
}
