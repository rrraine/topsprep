export const BCRYPT_SALT_ROUNDS = 10;

export const REFRESH_TOKEN_COOKIE_NAME = 'refreshToken';

export const DEFAULT_ACCESS_TOKEN_EXPIRES_IN = '1h';
export const DEFAULT_REFRESH_TOKEN_EXPIRES_IN = '7d';

// httpOnly/Secure/SameSite=Strict per docs/ARCHITECTURE.md §9 — never client-readable storage.
// Scoped to the refresh route only, to minimize the cookie's exposure surface.
export const REFRESH_TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/api/v1/auth/refresh',
};
