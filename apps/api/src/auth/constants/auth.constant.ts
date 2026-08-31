export const BCRYPT_SALT_ROUNDS = 10;

// Never a real credential — bcrypt.compare is run against this on login when the email
// doesn't exist or the account is Google-only (no password), so response time can't be
// used to enumerate which emails have accounts.
export const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8Yr6R9mAt2AWx2FL/hj/Bk7lF9EU8O';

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
