import type { SafeUser } from './safe-user.interface.js';

// Returned by /auth/register and /auth/login. The refresh token is never part of this
// shape — it's set as an httpOnly cookie, never returned in a JSON body (docs/ARCHITECTURE.md §9).
export interface AuthSession {
  user: SafeUser;
  accessToken: string;
}
