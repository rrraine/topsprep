# TO-RESOLVE

Known gaps identified during review of the Student registration endpoint
(`[AUTH] feat: Add Student registration with JWT session issuance`, commit
`d61687c`) and the Google OAuth 2.0 registration flow
(`[AUTH] feat: Add Google OAuth 2.0 registration flow (Student role only)`,
commit `cad7dfd`). None of these block either ticket — both are fully
implemented and tested — but they're required pieces of the `/auth/*` surface
per `CLAUDE.md` rule 7 / `docs/ARCHITECTURE.md` §9, or coverage gaps, and
aren't covered by any ticket yet.

## 1. [AUTH] Per-account rate limiting + Redis-backed throttle store

`/auth/register` and `/auth/login` currently throttle per-IP only, via
`@nestjs/throttler`'s default in-memory store. `CLAUDE.md` rule 7 requires
rate limiting _per-IP and per-account_. In-memory state also won't survive
multiple API instances — needs a Redis-backed store per the stack's existing
Redis usage for session state.

- `apps/api/src/auth/auth.controller.ts` — `@Throttle` decorators on
  `register`/`login`

## 2. [AUTH] `/auth/refresh` endpoint is missing

`REFRESH_TOKEN_COOKIE_OPTIONS.path` scopes the refresh cookie to
`/api/v1/auth/refresh`, but no route serves that path yet. Refresh-token
rotation (required by rule 7) can't happen until this exists.

- `apps/api/src/auth/constants/auth.constant.ts`
- `apps/api/src/auth/auth.controller.ts`

## 3. [AUTH] Email verification flow is absent

`User.emailVerifiedAt` is set automatically for Google sign-ins (Google
already verified the email) but stays `null` after password registration —
there's no verification endpoint or email-sending step. `docs/ARCHITECTURE.md`
§9 requires email verification before an account is fully active.

- `apps/api/src/auth/auth.service.ts` — `register()`
- `packages/db/schema.prisma` — `User.emailVerifiedAt`

## 4. [SETUP] No CORS configuration

`main.ts` never calls `app.enableCors(...)`. CORS lockdown is called out
explicitly in `CLAUDE.md` rule 7 as required, not optional hardening, for the
public `/auth/*` surface.

- `apps/api/src/main.ts`

## 5. [AUTH] No e2e coverage for the Google OAuth flow

`apps/api/test/auth.e2e-spec.ts` covers register and login end-to-end but
never exercises `/auth/google` or `/auth/google/callback`. Coverage for that
flow is unit-level only (`GoogleStrategy` construction,
`AuthService.loginOrRegisterWithGoogle`) — the actual route wiring (guard,
cookie-setting, response shape) is untested end-to-end. Needs a mocked Google
handshake to close.

- `apps/api/test/auth.e2e-spec.ts`
- `apps/api/src/auth/auth.controller.ts` — `googleAuth()` /
  `googleAuthCallback()`

## 6. [AUTH] No rate limiting on `/auth/google` or `/auth/google/callback`

`/auth/register` and `/auth/login` both carry a per-IP `@Throttle`; the Google
routes have none, inconsistent with rule 7's blanket rate-limiting requirement
for the `/auth/*` surface.

- `apps/api/src/auth/auth.controller.ts` — `googleAuth()` /
  `googleAuthCallback()`
