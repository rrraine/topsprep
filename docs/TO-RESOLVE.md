# TO-RESOLVE

Known gaps identified during review of the Student registration endpoint
(`[AUTH] feat: Add Student registration with JWT session issuance`, commit
`d61687c`) and the Google OAuth 2.0 registration flow
(`[AUTH] feat: Add Google OAuth 2.0 registration flow (Student role only)`,
commit `cad7dfd`). None of these block either ticket — both are fully
implemented and tested — but they're required pieces of the `/auth/*` surface
per `CLAUDE.md` rule 7 / `docs/ARCHITECTURE.md` §9, or coverage gaps, and
aren't covered by any ticket yet.

## 1. [AUTH] Per-account rate limiting + Redis-backed throttle store (fixed)

`/auth/register` and `/auth/login` throttled per-IP only, via `@nestjs/throttler`'s default
in-memory store. `CLAUDE.md` rule 7 requires rate limiting _per-IP and per-account_, and
in-memory state won't survive multiple API instances. Fixed in
`feat/jatayna/rate-limiting-provision` (PR #19): the IP dimension's `ThrottlerModule` now uses
`ThrottlerStorageRedisService` instead of the in-memory default, and a new standalone
`AccountLoginThrottleGuard` adds the per-account dimension — keyed on the submitted email via the
same `RedisRateLimiterService`, applied alongside `@Throttle` on both routes, throwing the same
`ThrottlerException` so a client can't tell which dimension tripped. Both dimensions fail open on
Redis errors and skip under `NODE_ENV=test`.

- `apps/api/src/auth/auth.controller.ts` — `@Throttle` + `AccountLoginThrottleGuard` on
  `register`/`login`
- `apps/api/src/auth/guards/account-login-throttle.guard.ts`
- `apps/api/src/app.module.ts` — `ThrottlerModule.forRootAsync` wired to
  `ThrottlerStorageRedisService`

## 2. [AUTH] `/auth/refresh` endpoint is missing (fixed)

`buildRefreshTokenCookieOptions()`'s `path` (`REFRESH_TOKEN_COOKIE_PATH`,
`/api/v1/auth/refresh`) scopes the refresh cookie to that path, but no route
serves it yet. Refresh-token rotation (required by rule 7) can't happen until
this exists.

Fixed: new `POST /auth/refresh` reads the httpOnly refresh-token cookie (via `cookie-parser`,
newly wired into `main.ts` — nothing else in this backend reads a cookie server-side, every other
authenticated route uses `Authorization: Bearer`), and `AuthService#refreshSession` does real
rotation, not just re-validation: verifies the token's signature/expiry against
`JWT_REFRESH_SECRET`, checks it against the same fail-closed revocation checks
`JwtStrategy#validate` uses (`isTokenRevoked`/`isUserSessionRevoked` — a Redis outage denies
refresh rather than silently treating an unverifiable token as valid, same posture as #28),
**revokes the presented token immediately** via `TokenRevocationService#revokeToken`, then issues
a brand-new access + refresh pair. Revoking before returning the new pair makes the old token
single-use — a captured refresh token can be replayed at most once. Per-IP throttled only, same as
the Google OAuth routes (no email/user id available to key a per-account dimension on, since the
whole point of this route is that the caller doesn't have a valid access token).

New unit coverage: 8 cases in `auth.service.spec.ts` (rotation happy path, invalid/expired
signature, missing `jti`, an access token presented as a refresh token, a revoked token, a
logout-all cutoff, the Redis-outage fail-closed case, a deleted account) — mirrors
`jwt.strategy.spec.ts`'s coverage of the same revocation-check shape. New e2e coverage in
`auth.e2e-spec.ts` (missing cookie, malformed cookie, successful rotation with the new access
token verified against a real guarded route, and single-use — the same token rejected on a second
call).

This unblocks the real fix half of #34's stopgap: `authorizedFetch` currently jumps straight to
clearing the session on a 401 — a follow-up can now attempt this endpoint first and only fall back
to that redirect if refresh itself fails, per that item's original note.

- `apps/api/src/auth/auth.controller.ts` — new `refresh()`
- `apps/api/src/auth/auth.service.ts` — new `refreshSession()`, `RefreshTokenPayload`
- `apps/api/src/main.ts` — `app.use(cookieParser())`
- `apps/api/package.json` — new `cookie-parser`/`@types/cookie-parser` dependencies
- `apps/api/src/auth/auth.service.spec.ts`, `apps/api/test/auth.e2e-spec.ts` — new coverage

## 3. [AUTH] Email verification flow is absent (fixed)

`User.emailVerifiedAt` is set automatically for Google sign-ins (Google
already verified the email) but stays `null` after password registration —
there's no verification endpoint or email-sending step. `docs/ARCHITECTURE.md`
§9 requires email verification before an account is fully active.

Fixed with the same Redis-only shape `PasswordResetService` already established for the
forgot-password flow — no schema change (`User.emailVerifiedAt` already existed and is already
exposed on `SafeUser`), just a token handoff + two routes. New `EmailVerificationService` mints a
single-use, `EMAIL_VERIFICATION_TOKEN_TTL_MINUTES` (default 1440 = 24h, longer than the
password-reset window on purpose — losing a just-created account to a short expiry is a worse
failure mode than the password-reset token's tighter security bound) token, hashed in Redis the
same way; `AuthService.createAccount` fires it (via `MailService#sendVerificationEmail`, fire-
and-forget, same latency rationale as `sendResetEmail`) for every password account it creates —
both self-registration and an Admin-created account — but **not** for a Google sign-up, which
already self-verifies at creation. `GET /auth/verify-email?token=...` (public, per-IP throttled
like `reset-password`) consumes the token and stamps `emailVerifiedAt`; `POST
/auth/resend-verification` (authenticated, `JwtAuthGuard`) re-sends it, rejecting an
already-verified account with 400 since there's no anti-enumeration concern on an authenticated
route.

**Deliberately not done in this pass:** verification is _soft_ — an unverified account can still
log in and use every route exactly as before. `docs/ARCHITECTURE.md` §9's "fully active" language
doesn't specify what should be gated, and nothing in the product today distinguishes verified vs.
unverified users, so hard-gating (blocking login, or disabling specific actions) would be a scope
decision of its own, not a mechanical extension of this one. Revisit if/when a feature actually
needs to key off `emailVerifiedAt`. No frontend work either (no banner/CTA to resend) — purely the
backend mechanism this item was scoped to.

- `apps/api/src/auth/email-verification.service.ts`, `email-verification.service.spec.ts` — new
- `apps/api/src/auth/auth.service.ts` — `createAccount()`, new `verifyEmail()`,
  `resendVerificationEmail()`, `sendVerificationEmail()`
- `apps/api/src/auth/auth.controller.ts` — new `verifyEmail()`, `resendVerification()`
- `apps/api/src/auth/dto/verify-email.dto.ts` — new
- `apps/api/src/auth/constants/auth.constant.ts` — `EMAIL_VERIFICATION_TOKEN_KEY_PREFIX`,
  `EMAIL_VERIFICATION_ACTIVE_KEY_PREFIX`
- `apps/api/src/mail/mail.service.ts`, `templates/email-verification.template.ts` — new
  `sendVerificationEmail()`
- `apps/api/src/config/env.validation.ts`, `app-config.service.ts` — new
  `EMAIL_VERIFICATION_TOKEN_TTL_MINUTES`/`emailVerificationTokenTtlMinutes`
- `.env.example`, `infra/.env.prod.example` — new var

## 4. [SETUP] No CORS configuration (fixed)

`main.ts` never called `app.enableCors(...)`. CORS lockdown is called out
explicitly in `CLAUDE.md` rule 7 as required, not optional hardening, for the
public `/auth/*` surface. Fixed: `main.ts` now calls
`app.enableCors({ origin: config.corsAllowedOrigins, credentials: true })`
before the global validation pipe, locked to configured client origins rather
than wildcarded; `credentials: true` is required for the refresh-token cookie
to be sent cross-origin from the Student/Admin clients.

- `apps/api/src/main.ts`

## 5. [AUTH] No e2e coverage for the Google OAuth flow (fixed)

`apps/api/test/auth.e2e-spec.ts` covered register and login end-to-end but
never exercised `/auth/google` or `/auth/google/callback`. Coverage for that
flow was unit-level only (`GoogleStrategy` construction,
`AuthService.loginOrRegisterWithGoogle`) — the actual route wiring (guard,
cookie-setting, response shape) was untested end-to-end.

Fixed with a new `Google OAuth` describe block in `auth.e2e-spec.ts`, mocking
the real network calls `GoogleStrategy`/`passport-oauth2` make internally
(the token exchange and userinfo fetch, via `nock`) rather than the strategy
itself — this exercises the real route/guard/filter wiring end to end instead
of asserting on mocked collaborators. `GET /auth/google` needs no mocking (it
never makes a network call; it just mints the CSRF `state` and builds the
redirect URL), so its test hits the real route directly and the returned
`state` seeds every callback test. Covers: the initial redirect shape (client
id, scope, minted state); a new Student registering on first sign-in and
completing the exchange-code handoff (docs/TO-RESOLVE.md #8), including that
the code is single-use; an existing Google-linked account logging back in
without creating a duplicate user; and the `?googleError=<code>` redirect for
each mapped failure — `account_conflict`, `email_not_verified`,
`missing_email`, `access_denied` (no mocking needed — Google's own denied-
consent redirect carries no code/state), and `invalid_state` (a forged
`state` value, no network call reached either).

- `apps/api/test/auth.e2e-spec.ts` — new `Google OAuth` describe block
- `apps/api/package.json` — new `nock` dev dependency

## 6. [AUTH] No rate limiting on `/auth/google` or `/auth/google/callback` (fixed)

`/auth/register` and `/auth/login` both carried a per-IP `@Throttle`; the Google routes had none,
inconsistent with rule 7's blanket rate-limiting requirement for the `/auth/*` surface.

Fixed by adding the same `@Throttle({ default: { limit: 5, ttl: 900_000 } })` config used on
`register`/`login` to both `googleAuth()` and `googleAuthCallback()`. Deliberately **not** paired
with `AccountLoginThrottleGuard` (the per-account dimension from #1) — that guard keys on
`request.body.email`, and both Google routes are `GET`s with no body, so applying it would only
ever no-op rather than add real protection. Per-account throttling for the OAuth path would need a
different signal (e.g. the resolved Google account id, known only after `GoogleStrategy.validate`
runs) — not pursued here since it's out of this item's scope.

- `apps/api/src/auth/auth.controller.ts` — `@Throttle` on `googleAuth()` / `googleAuthCallback()`

## 7. [AUTH] No CSRF `state` parameter on the Google OAuth flow (fixed)

`passport-oauth2` only verifies a `state` parameter when the strategy is
constructed with `state: true`; otherwise it falls back to a no-op
`NullStore`. `GoogleStrategy`'s constructor passes `clientID`/`clientSecret`/
`callbackURL`/`scope` only — no `state: true` — so the authorization-code flow
has no CSRF protection (RFC 6749 §10.12). An attacker can start their own
OAuth flow, capture the callback, and trick a victim's browser into
completing it under the victim's session. Likely why no session middleware
(`express-session`/`cookie-parser`) exists yet either — `NullStore` never
touches `req.session`, so the app "just works" without it, which masks the
missing protection rather than being a deliberate tradeoff.

Fixed with the stateless signed-nonce option this item named, not `state: true` +
`express-session` — the backend deliberately runs no session middleware
(docs/ARCHITECTURE.md §5), so adding one just for this one flow would have been a bigger,
architecturally-inconsistent change than the problem warranted. New
`StatelessOAuthStateStore` (`apps/api/src/auth/strategies/oauth-state-store.ts`) implements
`passport-oauth2`'s `store` constructor option (a self-verifying substitute for the session-backed
default — passing an object there bypasses `state: true`'s session requirement entirely, per that
library's own `if (options.store && typeof options.store == 'object')` branch): `GET /auth/google`
mints `<nonce>.<issuedAt>.<hmac>` and hands it to Google as `state`; `GET /auth/google/callback`
re-derives the HMAC and checks both the signature and `OAUTH_STATE_TTL_MS` (10 minutes) — nothing
is stored server-side, so there's no new persistence layer, cache, or cross-instance concern. The
signing key is derived via HKDF from `AppConfigService#jwtAccessSecret` (domain-separated by the
`OAUTH_STATE_HMAC_INFO` label) rather than a new required env var, since that secret is already
validated (32+ chars, distinct from the refresh secret) at boot.

A rejected state (missing, malformed, forged, or expired) reaches `GoogleAuthCallbackGuard` in the
same shape as Google's own denied-consent failure (`err: null, user: false, info: {...}`) —
distinguished by a sentinel `info.message` (`INVALID_OAUTH_STATE_MESSAGE`) the guard checks for, so
it maps to its own `?googleError=invalid_state` code (item #8's redirect-based error handling)
rather than being misreported as "sign-in was cancelled."

- `apps/api/src/auth/strategies/oauth-state-store.ts`, `oauth-state-store.spec.ts` — new
- `apps/api/src/auth/strategies/google.strategy.ts` — `super({...})` call now passes `store`
- `apps/api/src/auth/constants/auth.constant.ts` — `invalid_state` error code,
  `INVALID_OAUTH_STATE_MESSAGE`, `OAUTH_STATE_HMAC_INFO`, `OAUTH_STATE_TTL_MS`
- `apps/api/src/auth/guards/google-auth-callback.guard.ts` — maps the sentinel to `invalid_state`
- `apps/student/app/page.tsx` — `GOOGLE_ERROR_MESSAGES['invalid_state']`

## 8. [AUTH] Google callback returns JSON instead of redirecting to the frontend (fixed)

`googleAuthCallback()` returns `AuthSession` as a JSON response body, but the
browser reaches this route via a full top-level page navigation from Google
(not a fetch/XHR from the Student PWA), so the SPA has no way to read
`accessToken` out of that response — the tab would just render raw JSON
instead of landing back in the app authenticated. There's no
redirect-to-frontend handoff mechanism (e.g. a redirect to a frontend route
with a short-lived exchange code). `docs/ARCHITECTURE.md` doesn't spec this
either. Same root cause means a denied-consent/failed-auth case also renders
a bare 401 JSON instead of redirecting to a login page with an error.

Fixed together with #30, since both need the same real error→response/redirect mapping. On
success, `googleAuthCallback()` now sets the refresh cookie as before, stashes `{ user,
accessToken }` under a fresh one-time code via the new `GoogleOAuthExchangeService` (Redis,
`GETDEL`-consumed, 60s TTL), and redirects to `${FRONTEND_URL}/auth/callback?code=<code>` — a new
Student PWA route (`apps/student/app/auth/callback/page.tsx`) that calls the new
`POST /auth/google/exchange` to trade the code for the real `AuthSession` over an ordinary fetch,
then finishes sign-in exactly like the password flow (`setAccessToken`, `setSessionCookie`, route
by role). On failure, the new `GoogleAuthCallbackGuard` (overriding `AuthGuard('google')`'s
`handleRequest`) and `GoogleOAuthRedirectFilter` (`@UseFilters`, scoped to this one route) turn
every failure reachable from this route — denied consent, `GoogleOAuthCallbackException` from the
strategy/guard, `AuthService#loginOrRegisterWithGoogle`'s `UnauthorizedException`/
`ConflictException`, anything else — into a redirect to `${FRONTEND_URL}/?googleError=<code>`
instead of a raw HTTP error response; `apps/student/app/page.tsx` reads that query param and maps
each code to sign-in-screen copy. `FRONTEND_URL` is a new required env var
(`AppConfigService#frontendUrl`).

- `apps/api/src/auth/auth.controller.ts` — `googleAuthCallback()`, new `exchangeGoogleCode()`
- `apps/api/src/auth/google-oauth-exchange.service.ts`, `apps/api/src/auth/guards/google-auth-callback.guard.ts`,
  `apps/api/src/auth/filters/google-oauth-redirect.filter.ts`, `apps/api/src/auth/exceptions/google-oauth-callback.exception.ts` — all new
- `apps/api/src/auth/constants/auth.constant.ts` — exchange-code key prefix/TTL, `GoogleOAuthErrorCode`
- `apps/api/src/config/env.validation.ts`, `app-config.service.ts` — new `FRONTEND_URL`/`frontendUrl`
- `apps/student/app/auth/callback/page.tsx` — new; `apps/student/app/page.tsx` — `onGoogleSignIn`, `?googleError=` mapping
- `apps/student/lib/auth-api.ts` — new `startGoogleSignIn()`, `exchangeGoogleCode()`

## 9. [AUTH] `login()`/`googleAuthCallback()` referenced a deleted constant (fixed)

`abfd919` ("Give access and refresh tokens separate secrets, wire CORS and
cookie flags to config") deleted the static `REFRESH_TOKEN_COOKIE_OPTIONS`
export from `auth.constant.ts` and replaced it with the
`buildRefreshTokenCookieOptions(secure, domain)` function, so cookie flags
could come from `AppConfigService` instead of a `NODE_ENV` check at module
load. That commit updated only the `register()` call site to the new
function — `login()` (already merged via `c65e1a9`) kept calling the deleted
`REFRESH_TOKEN_COOKIE_OPTIONS`, and `cad7dfd`'s `googleAuthCallback()` copied
the same stale reference. Both were dangling identifiers that failed
`tsc --noEmit`, so the API could not build; `login`/OAuth also would have
shipped the refresh cookie without the config-driven `secure`/`domain`/`path`
flags rule 7 requires. Fixed by pointing both call sites at
`buildRefreshTokenCookieOptions(this.appConfig.cookieSecure, this.appConfig.cookieDomain)`,
matching `register()`.

- `apps/api/src/auth/auth.controller.ts` — `login()`, `googleAuthCallback()`

## 10. [AUTH] Dead imports of removed `DEFAULT_*_EXPIRES_IN` constants break typecheck (fixed)

The same `abfd919` refactor removed `DEFAULT_ACCESS_TOKEN_EXPIRES_IN` and
`DEFAULT_REFRESH_TOKEN_EXPIRES_IN` from `auth.constant.ts` (expiry now comes
from `AppConfigService.jwtExpiresIn`/`refreshTokenExpiresIn`), but left both
names imported — `auth.module.ts` still imported
`DEFAULT_ACCESS_TOKEN_EXPIRES_IN` and `auth.service.ts` still imported
`DEFAULT_REFRESH_TOKEN_EXPIRES_IN` — from a module that no longer exports
them. Neither import was referenced anywhere in either file's body, and this
broke `tsc --noEmit -p tsconfig.build.json` (`TS2305: has no exported
member`), blocking the pre-commit typecheck hook. Fixed by deleting both
unused import lines; the expiry values were already sourced from
`AppConfigService`.

- `apps/api/src/auth/auth.module.ts`
- `apps/api/src/auth/auth.service.ts`

---

Gaps identified during review of the Student Study Plan and Practice Area pages
(`[FE] feat: Implement study plan and practice area pages`, commits `cae50a2`,
`eb57b09`, `51fbe16`). The first two commits consistently render empty/zero
states rather than mock data; the third, a UI-polish pass, reintroduced two
regressions against that same principle.

## 11. [FE] Zen Mode "Recommended" ribbon hardcoded instead of driven by adaptive-engine data (fixed)

`51fbe16` changed `apps/student/app/practice/page.tsx` from
`recommended={data.isZenModeRecommended}` to a hardcoded `recommended`, so the
Zen Mode mode-selection card always shows a "Recommended" ribbon regardless of
any real adaptive-engine signal. This contradicts the design intent documented
in `eb57b09`'s commit message ("the Zen Mode recommendation ribbon is omitted
since adaptive recommendations are not available until Sprint 3") and the
surviving doc comments in the same files, and implies an AI recommendation
with no basis — the kind of fabricated assessment-derived data
`topsprep-context`/`CLAUDE.md` call out to avoid. `isZenModeRecommended` is now
fetched, typed, and defaulted end-to-end but read by nothing, so a future
backend implementation of the field would silently have no UI effect.

Fixed: `apps/student/app/practice/page.tsx` now reads `recommended={data.isZenModeRecommended}`
again, so the ribbon reflects the real (currently always-false, until the adaptive engine ships)
signal rather than a hardcoded value.

- `apps/student/app/practice/page.tsx` — `recommended` prop on Zen Mode's
  `PracticeModeCard`
- `apps/student/lib/practice-api.ts` — `EMPTY_PRACTICE_AREA_OVERVIEW.isZenModeRecommended`
- `packages/types/src/interfaces/practice-area.interface.ts` — `PracticeAreaOverview.isZenModeRecommended`

## 12. [FE] Study Plan topic competency renders `0%` instead of "no data" for untouched topics (fixed)

Also in `51fbe16`, `StudyPlanCards.tsx`'s `TopicList` changed the fallback for
`topic.competencyPercent === null` from `'—'` to `'0%'`. This misrepresents
"student hasn't attempted this topic yet" as "student scored 0%," contradicting
the type comment on `StudyPlanTopic.competencyPercent` ("`null` until the
student has attempted at least one item on this topic") and
`study-plan.constant.ts`'s comment explicitly warning against ever showing a
mock/misleading competency percentage. Fixed by reverting the fallback to `'—'`.

- `packages/ui/src/components/study-plan/StudyPlanCards.tsx` — `TopicList` row
  rendering of `topic.competencyPercent`

## 13. [FE] Study Priority card always renders a module label, even with no recommendation (fixed)

Same commit changed `StudyPriorityCard` to always render the gold module-label
line (falling back to "Personalized recommendation" text) instead of omitting
it when `moduleLabel` is `null`. Lower severity than #11/#12 since it doesn't
fabricate a per-student number, but it blurs the "no recommendation yet" empty
state the rest of the card still models correctly (e.g. "You don't have a
priority yet"). Fixed by omitting the label line entirely when `moduleLabel`
is `null`, rather than substituting placeholder text.

- `packages/ui/src/components/study-plan/StudyPlanCards.tsx` — `StudyPriorityCard`

## 14. [AUTH] Student profile and password update endpoint (fixed)

The Student Profile page now displays the identity captured by the current frontend session and
keeps Student ID, Course, Year & Section, and header study stats empty until their backend sources
exist. `Save Changes` remains disabled because Auth has no authenticated profile-update or
password-change endpoint yet. Add this as a TOPS-Auth Sprint 3 story covering an authenticated
profile read/update contract, password verification and hashing, validation, and token/session
handling after a successful password change.

Fixed, together with #26's editable-exam-date sub-item — both extend the same "Profile becomes
actually editable" surface:

- **`User.firstName`/`lastName`** — new nullable columns (migration
  `20260915090000_add_user_first_last_name`), added because the ticket's own file list turned out
  to be too narrow to keep "Save Changes" honest: without real name columns, the button would save
  email/password but silently discard whatever the student typed into First/Last Name, which is
  worse than staying disabled. `RegisterDto` also gained optional `firstName`/`lastName` — the
  sign-up form already splits its single "Full Name" field client-side and was discarding the
  result; now it persists. `userSafeSelect`/`SafeUser` both updated to carry the two fields end to
  end.
- **`PATCH /auth/profile`** (`AuthService#updateProfile`) — updates `firstName`/`lastName`/`email`,
  each independently optional (omitted = untouched, same convention as `updateStudentExamGoal`).
  409 on a duplicate email. No session rotation needed: the JWT payload never carries email/name.
- **`POST /auth/change-password`** (`AuthService#changePassword`) — verifies `currentPassword`
  against the stored hash, rejects a Google-only account (no password to change) with 400, rehashes
  and stores `newPassword`, then **revokes every existing session** (`revokeAllSessionsForUser`)
  and immediately issues a fresh pair — the "token/session handling" half of this ticket. Both
  routes are `JwtAuthGuard`-only, lightly throttled per rule 7's blanket requirement.
- **`GET /student/profile/overview`** (`StudentService#getProfileOverview`) — `identity.firstName`/
  `lastName` now come from the real user record instead of hardcoded `null`; new `examGoal` field
  (raw `targetExamDate`/`goalLevel`, not the _derived_ dashboard countdown) backs #26's editor.
- **Frontend** — `AccountTab`'s "Save Changes" is enabled whenever the host page wires `onSave`;
  the Profile page now calls `updateStudentProfile`/`changeStudentPassword`
  (`apps/student/lib/profile-api.ts`) and, on a successful password change, immediately stores the
  rotated `accessToken` (every token issued before that call — including the one that authorized
  it — is now revoked). One real bug found and fixed during manual browser testing: an incorrect
  `currentPassword` is a normal 401 validation failure, not an expired session, so
  `changeStudentPassword` deliberately uses plain `fetch`, not `authorizedFetch` (same reasoning
  `login`/`register` already used) — `authorizedFetch` was force-logging the student out on a mere
  password typo.
- New coverage: 7 unit cases (`auth.service.spec.ts`), 6 e2e cases (`auth.e2e-spec.ts`, run against
  real Postgres/Redis), plus the full flow (sign-up with a name, edit personal info, change
  password, re-login with the new password, edit exam goal) manually verified in a real browser.

- `packages/db/schema.prisma`, `packages/db/migrations/20260915090000_add_user_first_last_name/`
- `packages/db/src/user-safe-select.ts`, `packages/types/src/interfaces/safe-user.interface.ts`
- `apps/api/src/auth/auth.controller.ts` — new `updateProfile()`, `changePassword()`
- `apps/api/src/auth/auth.service.ts` — new `updateProfile()`, `changePassword()`
- `apps/api/src/auth/dto/update-profile.dto.ts`, `change-password.dto.ts` — new
- `apps/api/src/auth/dto/register.dto.ts` — optional `firstName`/`lastName`
- `apps/api/src/student/student.service.ts` — `getProfileOverview` real identity + `examGoal`
- `packages/types/src/interfaces/student-profile.interface.ts` — new `StudentProfileExamGoal`
- `apps/student/lib/profile-api.ts` — new `updateStudentProfile()`, `changeStudentPassword()`
- `apps/student/lib/auth-api.ts`, `apps/student/app/page.tsx` — register sends real names
- `apps/student/app/profile/page.tsx`, `packages/ui/src/components/profile/StudentProfileCards.tsx`

## 15. [FE] `student/practice/overview` contract should cap `recentSessions` server-side (fixed)

`RecentSessionsList` now defensively slices to `MAX_VISIBLE_SESSIONS` (5) client-side, so an
unbounded `recentSessions` payload no longer renders unbounded rows. Still open: whether
`student/practice/overview` should cap the result server-side once it's implemented (preferred,
since `recentSessions` is otherwise unpaginated) rather than relying solely on the client's
defensive slice.

Already resolved by the time this was rechecked (2026-11-03) — not by a new change, just never
marked: `StudentService.getPracticeAreaOverview` calls
`ProgressSyncService.getRecentSessions(userId, RECENT_SESSION_LIMIT)` with `RECENT_SESSION_LIMIT =
5`, and `getRecentSessions` passes that straight through as Prisma's `take: limit` — the query
itself is bounded, not just the in-memory array. Matches the frontend's `MAX_VISIBLE_SESSIONS`
(5), so the client-side slice is now redundant defense-in-depth rather than the only cap. No
pagination (next-page cursor) exists, but none was asked for — "cap," not "paginate" — and five
recent sessions has no next page to reach today.

- `apps/api/src/student/student.service.ts` — `getPracticeAreaOverview`, `RECENT_SESSION_LIMIT`
- `apps/api/src/progress-sync/progress-sync.service.ts` — `getRecentSessions` (`take: limit`)
- `packages/ui/src/components/practice/PracticeAreaCards.tsx` — `RecentSessionsList`, `MAX_VISIBLE_SESSIONS`

## 16. [FE] Notification panel can crash on an unrecognized `icon` value — no per-item validation (fixed)

`mapNotificationsOverviewResponse` in both `apps/student/lib/notifications-api.ts` and
`apps/admin/lib/notifications-api.ts` only checks that `items` is an array — it never validates
individual item fields, unlike the per-item type guards already added for `recentSessions`
(`isValidRecentSession`), `moduleSummaries`/`topics` (`isValidModuleSummary`/`isValidTopic`).
`NotificationPanel` (`packages/ui/src/components/notifications/NotificationBell.tsx`) does an
unguarded lookup keyed by the unvalidated field:

```tsx
const { Icon, classes } = ICON_META[item.icon];
```

`ICON_META` is a `Record<NotificationIconKind, ...>` covering exactly 5 keys. If a real backend
ever returns an `icon` value outside that set, `ICON_META[item.icon]` is `undefined` and the
destructure throws, crashing the render — worse than the other gaps in this list, which only
misrender a value. `NotificationBell` is mounted in the header of every page in both apps, so one
malformed notification row would take down the whole page, not just the panel.

Fixed by adding an `isValidNotificationItem` type guard (mirroring `isValidRecentSession`) to both
apps' `notifications-api.ts`, checking `id`/`title`/`description`/`timestampLabel` are strings,
`isRead` is a boolean, and `icon` is one of the 5 valid `NotificationIconKind` values, then
`.filter()`-ing it into `mapNotificationsOverviewResponse`.

- `apps/student/lib/notifications-api.ts` — `mapNotificationsOverviewResponse`
- `apps/admin/lib/notifications-api.ts` — `mapNotificationsOverviewResponse`
- `packages/ui/src/components/notifications/NotificationBell.tsx` — `ICON_META[item.icon]` lookup
  in `NotificationPanel`

## 17. [API] Student dashboard endpoint's response shape reconciled with the FE — real data dropped, needs a real implementation (fixed)

Merging `origin/main` into `origin/backend/endpoint` surfaced two independently-built,
incompatible versions of `StudentDashboardOverview`: this branch's own last commit
(`[API] feat: Add Student/Admin dashboard endpoints and wire real frontend auth`) shaped the
`student/dashboard/overview` payload around what the shipped schema actually supports
(`user`/`domains`/`topics`/`roadmapAvailable`/`knowledgeMapAvailable`), while `origin/main` had
already built the full Student Home widget UI (`WelcomeGoalCard`, `TodaysMissionCard`,
`WeeklyProgressCard`, `TopcitCountdownCard`, `StreakHeatmapCard`, `TopcitProfileCard`) against a
richer `goal`/`mission`/`weeklyProgress`/`countdown`/`streak`/`competencyProfile` shape, with its
own `EMPTY_STUDENT_DASHBOARD_OVERVIEW` stub in `apps/student/lib/dashboard-api.ts` standing in
until a real endpoint existed.

Resolved the conflict in favor of the `origin/main` shape, since every already-merged FE
consumer (`apps/student/app/dashboard/page.tsx`, `use-student-dashboard-overview.ts`,
`dashboard-api.ts`) depends on it and none reference the old shape. `StudentService.getDashboardOverview`
was rewritten to return the same all-empty/zero stub the FE already falls back to (mirroring the
honest-omission pattern `AdminService.getDashboardOverview` already established), since none of
`goal`/`mission`/`weeklyProgress`/`streak`/`competencyProfile` are derivable without the
`MasteryEstimate`/`PracticeSession`/`Roadmap` tables (DATA-MODEL.md D3/D4), which Phase 1 hasn't
shipped. This drops the real `user`/domain/topic-taxonomy fetch this branch had wired up — it
wasn't used by any current FE code, so no functionality regressed, but it means the "wire real
frontend auth" commit's dashboard work needs redoing once the mastery/roadmap tables ship, this
time against the shape `origin/main` already committed to.

**Partially resolved** since this was written: the Study Streak ticket (`bf6a603`/`6093627`) and
TOPCIT Countdown ticket (`ec7d760`) each replaced one stubbed slice with a real derivation —
`weeklyProgress` and `streak` now come from `ProgressSyncService.getStudyActivitySummary`, and
`countdown`/`goal.levelLabel` now come from `exam-countdown.util.ts` against the real
`User.targetExamDate`/`goalLevel` columns. Still stubbed pending the `MasteryEstimate`/`Roadmap`
tables and the adaptive engine: `mission` (all fields null/zero — no real "today's mission" logic
exists yet), `goal.currentPoints`/`targetPoints`/`pointsToNextLevel` (still `0`), and the whole
`competencyProfile` block (all four modules `percent: null, status: 'none'`).

**Fully resolved as of this writing** — see #39: `competencyProfile` is now wired to real data
too, closing the last stubbed slice this item named. `docs/CODE-MAP.md`'s Dashboard row confirms
the whole endpoint is real.

- `apps/api/src/student/student.service.ts` — `getDashboardOverview`
- `apps/api/src/student/student.controller.ts` — `getDashboardOverview`
- `packages/types/src/interfaces/student-dashboard.interface.ts`

## 18. [AUTH] `findSafeUserById` is now dead code (fixed)

Added in `[API] feat: Add Student/Admin dashboard endpoints and wire real frontend auth`
specifically so `StudentService.getDashboardOverview` could fetch the authenticated student's
safe profile. Item #17's reconciliation rewrote that method to return the FE's all-empty stub
instead (the new `StudentDashboardOverview` shape has no `user` field), removing its only call
site. `findSafeUserById` sat unused until the Study Streak ticket revived it exactly as
predicted: `StudentService.getProfileOverview` (backing the now-implemented
`GET /student/profile/overview`) calls it for `identity.email` and `stats.memberSinceLabel`.

- `apps/api/src/auth/auth.service.ts` — `findSafeUserById`
- `apps/api/src/student/student.service.ts` — `getProfileOverview`

## 19. [FE] Logout never called the backend or cleared the access token (fixed)

All 5 Admin pages and all 5 Student pages that render `AppSidebar` already wired
`onLogoutClick` — the note previously here claiming 3 Admin pages had no handler at all was
stale by the time the Redis-backed JWT revocation work (`[AUTH] feat: Add Redis-backed JWT
revocation for logout and forced invalidation`) landed. The real gap: every wired handler only
called `clearSessionCookie()` (`packages/ui/src/lib/session.ts`), a plain JS-readable
route-guard cookie unrelated to the real session — it can't touch the `httpOnly` refresh-token
cookie, and nothing ever called the new `POST /auth/logout` or `clearAccessToken()`
(`packages/ui/src/lib/auth-token.ts`, previously unused dead code). Clicking "Logout" redirected
to `/` without revoking the session or clearing the access token from `sessionStorage`.

Fixed: both apps' `lib/auth-api.ts` gained a `logout()` function (`POST /auth/logout` with
`authHeader()`, mirroring the existing `login`/`register` pattern); every `onLogoutClick`
handler now awaits it, then clears the access token and session cookie and redirects in a
`finally` so a network failure never leaves the user stuck looking logged in.

- `apps/admin/lib/auth-api.ts`, `apps/student/lib/auth-api.ts` — new `logout()`
- All 10 pages rendering `AppSidebar` in `apps/admin/app/` and `apps/student/app/`

## 20. [API] Content Bank `topic` filter has no real topic list to draw from — needs a topics endpoint (fixed)

`ListContentBankItemsDto.topic` filters via `topic: { name: query.topic }`
(`ContentBankService`, backing `GET /admin/content-bank/items`) — an exact match against
`SyllabusTopic.name`. The Admin frontend's "Topic" filter dropdown (`CONTENT_BANK_FILTER_GROUPS`
in `apps/admin/app/constants/content-bank.constant.ts`) does send a name string, not an id/code,
so that half is fine — but the seven option values are hardcoded in the frontend with no
connection to real data: `packages/db/src/seed.ts` seeds zero `SyllabusTopic` rows ("the
authoritative TOPCIT topic list isn't in the repo yet"), and `ContentBankService`'s only
topic-listing query is called solely by `AdminService.getDashboardOverview` for the dashboard's
Content Distribution chart — there's no route exposing it. Once real topics exist, any drift
between the hardcoded label and the seeded `name` (casing, abbreviation, punctuation) silently
returns zero rows rather than erroring, since the match is exact.

Not implementing now — the database isn't configured/seeded yet, so there's nothing real to wire
the dropdown against. Fix once topics are seeded: add `GET /admin/content-bank/topics` on
`AdminController`, backed by `ContentBankService`'s existing topic-listing method, and have
`apps/admin/lib/content-bank-api.ts` fetch the "Topic" filter's options from it instead of the
hardcoded `CONTENT_BANK_FILTER_GROUPS` list — same fix for `CONTENT_BANK_TOPICS` (the Add Question
modal's topic options, currently derived from the same hardcoded list).

Superseded by the real 4-level syllabus taxonomy (`Domain`/`Section`/`Subsection`/`Topic`) the
2026-10-31 schema rewrite introduced (see `CLOSED_DECISIONS.md` DATABASE), which resolved D3 and
made the old flat `SyllabusTopic` moot. `GET /admin/content-bank/taxonomy` now exists for real,
and `apps/admin/lib/content-bank-api.ts` fetches it — the hardcoded `CONTENT_BANK_FILTER_GROUPS`/
`CONTENT_BANK_TOPICS` lists this item worried about are gone.

- `apps/api/src/admin/admin.controller.ts` — `GET /admin/content-bank/taxonomy`
- `apps/api/src/content-bank/content-bank.service.ts` — `getSyllabusTaxonomy`
- `apps/admin/lib/content-bank-api.ts` — fetches the real taxonomy
- `apps/admin/lib/content-bank-api.ts` — needs a fetch for the new endpoint
- `packages/db/src/seed.ts` — blocked on this seeding real `SyllabusTopic` rows first

## 21. [API] `getMonthlyRegistrationCounts` bucketed by server-local month boundaries, not UTC (fixed)

`AuthService.getMonthlyRegistrationCounts` (backing the Admin dashboard's User Growth chart) built
its trailing-month boundaries with `new Date(now.getFullYear(), now.getMonth() - offset, 1)` —
`getFullYear()`/`getMonth()` read the server process's local calendar date, and the `new Date(y, m,
d)` constructor builds the result in local time too. That's compared against `User.createdAt`, a
`@db.Timestamptz(3)` column storing real UTC instants (the same UTC-vs-local category as the
`created_at`/`updated_at` incident in `docs/DATA-MODEL.md` Part 6). If the API server's `TZ` isn't
UTC, month boundaries shift relative to the stored instants, so a registration near a month
boundary could land in the wrong bucket depending on deployment timezone. The render site
compounded it: `entry.monthStart.toLocaleString('en-US', { month: 'short' })` also defaults to
local time with no `timeZone` option, so the label was at least self-consistent with the (wrong)
boundary rather than independently wrong.

Low-stakes (a monthly chart, and the mismatch only bites right at a boundary), but worth fixing
for the same reason the timestamp-column convention exists: don't let bucketing/formatting
silently depend on wherever the process happens to be deployed.

Fixed by computing both boundaries and the label in UTC: `Date.UTC(now.getUTCFullYear(),
now.getUTCMonth() - offset, 1)` for `monthStart`/`monthEnd`, and `timeZone: 'UTC'` added to the
`toLocaleString` call.

- `apps/api/src/auth/auth.service.ts` — `getMonthlyRegistrationCounts`
- `apps/api/src/admin/admin.service.ts` — `userGrowth` label formatting

## 22. [API] Content Bank `listItems`'s `total` undercounts once a status bucket exceeds `MAX_MERGE_FETCH` (fixed)

`ContentBankService.listItems` merges `PracticeItem` and `ItemDraft` rows in application code
(D1's two-table split — see `docs/API-ENDPOINTS.md`'s Content Bank gaps). `fetchPracticeItems`/
`fetchItemDrafts` each fetched `take: MAX_MERGE_FETCH` (1000) rows per table, then `listItems`
returned `total: merged.length` — the length of that capped, in-memory-merged array, not
`prisma.count()` against the actual `where` clause. The existing doc note ("correct at this
project's pilot scale... not built to scale past it") read like a performance caveat, but the
actual effect was sharper than slow: once a status bucket's true row count exceeded 1000, `total`
silently underreported the real count (wrong last-page number in the Admin table's pagination).

Fixed via the first of the two options this item named: `fetchPracticeItems`/`fetchItemDrafts` now
each run `prisma.count({ where })` in parallel with their existing `findMany`, using the identical
`where` clause, and return `{ items, count }` instead of a bare array; `listItems` sums both
tables' `count` for the real `total`. Still doesn't fix the other half — rows past the 1000-row
fetch window per table remain permanently unreachable, no page will ever include them — which
needs the second option (replace fetch-1000-then-merge-in-memory with a real cross-table query)
once content volume actually approaches the cap (NFR target ≥600 items, comfortably under it
today).

- `apps/api/src/content-bank/content-bank.service.ts` — `listItems`, `fetchPracticeItems`,
  `fetchItemDrafts`, new `FetchedItems` interface

## 23. [FE] Student app's `profile-api.ts`/`dashboard-api.ts` never sent an `Authorization` header (fixed)

Both wrappers sent `credentials: 'include'` but no `Authorization: Bearer <token>` header, while
`JwtStrategy` (`apps/api/src/auth/strategies/jwt.strategy.ts`) only reads
`ExtractJwt.fromAuthHeaderAsBearerToken()` — there's no cookie-based auth path on these routes.
Every guarded Student fetch (`GET /student/dashboard/overview`, and the newly-implemented
`GET /student/profile/overview`) 401'd silently and fell back to the all-empty overview; nothing
surfaced this because the empty state renders as a plausible "no data yet" page rather than an
error. The Admin app's three fetch wrappers already attached `authHeader()`
(`@topsprep/ui/auth-token`) — the Student app just never got the same treatment when its own
guarded endpoints were added.

Fixed by adding `headers: { ...authHeader() }` to both `fetch` calls, matching the Admin pattern.

- `apps/student/lib/profile-api.ts`, `apps/student/lib/dashboard-api.ts`

## 24. [API] `PracticeSession` cleanup is a lazy per-`startSession` sweep, not a scheduled job (fixed)

A review of the Study Streak feature found that most real study sessions never reached
`status: SUBMITTED` at all: `/study-plan/session` only completed a session from its explicit
"Exit Session" button — every sidebar link, Logout, the Profile icon, browser back, and tab close
all navigated away without ever calling `completePracticeSession`, leaving those rows permanently
`IN_PROGRESS`. Fixed the frontend gap (all in-SPA exit paths now complete the session before
navigating; a `pagehide` listener with a `keepalive` fetch covers tab close/refresh/back, since
`sendBeacon` can't carry the `Authorization` header the backend requires).

That still left a backstop question: what happens to a session that's abandoned anyway (crash,
`keepalive` fetch dropped, a Strict-Mode dev artifact)? The original fix was a lazy per-
`startSession` sweep (`ProgressSyncService.startSession` flipped the same user's stale
`IN_PROGRESS` sessions to `ABANDONED` before creating a new one) rather than a scheduled job —
reasoned at the time as "no cron/scheduler infrastructure exists in this codebase, and one felt
disproportionate for a 5-person capstone team's pilot scale."

**That lazy sweep was then silently lost** during the Oct 31 questions-schema rewrite
(`c8b684f`, "Rebuild apps/api against the questions schema rewrite") — collateral damage of a
large rebuild, not a deliberate removal. The `ABANDONED` enum value itself was dropped from
`SessionStatus` in the same window (migration `20261031060000_rebrand_questions_schema`). Net
effect: for about three days of history, there was no cleanup at all — abandoned ZEN/TARGETED
sessions just stayed `IN_PROGRESS` forever, silently, with no test catching the gap (nothing
asserted the sweep still ran post-rewrite).

**Now fixed for real, with the scheduled job originally deferred:**

- `ABANDONED` restored to `SessionStatus` (migration `20261103130904_restore_session_status_abandoned`).
- Added `@nestjs/schedule` (in-process cron, no new infra) and registered `ScheduleModule.forRoot()`
  in `AppModule`.
- `ProgressSyncService.sweepAbandonedSessions()` bulk-flips every stale `IN_PROGRESS` ZEN/TARGETED
  session (excluding `MOCK_EXAM`, which `mock-exam/`'s `finalizeExpiredAttempts` auto-submits and
  grades instead) to `ABANDONED`, run hourly by `PracticeSessionCleanupTask`'s `@Cron`.
- `startSession` no longer does any sweep itself — cleanup is now fully decoupled from the request
  path, so it never blocks a student starting a session and runs even for students who never start
  another one (the old lazy sweep's main gap).
- `PracticeSessionSummary.status` (`@topsprep/types`) widened to include `'ABANDONED'` — the
  session-resume route (`GET /student/practice/sessions/:id`) can now legitimately return it; the
  frontend's `use-adaptive-practice-session.ts` already treats anything but `'IN_PROGRESS'` as
  not-resumable, so no frontend change was needed beyond the type.

- `apps/api/src/progress-sync/progress-sync.service.ts` — `sweepAbandonedSessions`,
  `STALE_SESSION_HOURS`
- `apps/api/src/progress-sync/practice-session-cleanup.task.ts` — the `@Cron` task (new)
- `apps/api/src/progress-sync/progress-sync.module.ts`, `apps/api/src/app.module.ts` — wiring
- `packages/db/schema.prisma`, `packages/db/migrations/20261103130904_restore_session_status_abandoned/`
- `packages/types/src/interfaces/item-grading.interface.ts` — `PracticeSessionSummary.status`
- `apps/student/app/study-plan/session/page.tsx` — `completeCurrentSession`, the `pagehide`
  listener (unchanged, still the frontend half of this fix)

## 25. [API] No UUID validation on `:id` route params is a codebase-wide pattern, not just the new session-complete route (fixed)

While closing #24, `POST /student/practice/sessions/:id/complete` got a `ParseUUIDPipe` on its
`:id` param (a non-UUID value previously reached Prisma directly, which would throw a raw
validation error uncaught by any exception filter). The same gap exists elsewhere — e.g. Admin's
`revokeUserSessions` (`@Param('id') id: string`, no pipe) — and wasn't fixed there, since this
pass was scoped to the Study Streak feature. Worth a dedicated sweep adding `ParseUUIDPipe` (or
equivalent) to every `:id`-shaped route param across `apps/api/src`, rather than fixing them one
at a time as each gets touched.

Fixed. Grepped the whole `apps/api/src` tree for `@Param(` and found the sweep was smaller than
expected: `admin.controller.ts`'s `revokeUserSessions` was the _only_ remaining bare
`@Param('id') id: string` — every other `:id`-shaped param already had `ParseUUIDPipe` (e.g.
`student.controller.ts`'s `completePracticeSession`, the one #24 fixed). Added
`ParseUUIDPipe` to that one remaining param. Closed together with #31, since both are about the
same category of gap (an id reaching Prisma without validation) at different layers — this stops
a malformed id before it reaches Prisma at all; #31's global filter is the backstop for a
well-formed id that still doesn't correspond to a row.

- `apps/api/src/admin/admin.controller.ts` — `revokeUserSessions`, now `@Param('id', ParseUUIDPipe)`

## 26. [API/FE] TOPCIT Countdown implemented — real exam-date/goal-level persistence, `ExamSchedule` still deferred

The TOPCIT Countdown card (`TopcitCountdownCard`) and `StudentDashboardOverview.countdown`/
`daysUntilExam`/`goal.levelLabel` were static/stubbed since item #17's reconciliation — the
onboarding wizard (`OnboardingWizard.tsx`) already collected an exam date and goal level but threw
them away (`apps/student/app/onboarding/page.tsx` just routed on completion). Closed by adding two
nullable `User` columns (`targetExamDate` `@db.Date`, `goalLevel` smallint 1-5 CHECK-constrained;
migration `20260907140106_add_target_exam_date_and_goal_level`), a write route
(`PATCH /student/profile/exam-goal`), and a pure derivation util
(`apps/api/src/student/exam-countdown.util.ts`) that treats the exam as starting at 00:00
`STUDY_DAY_TIME_ZONE` (Asia/Manila) — see `docs/API-ENDPOINTS.md`'s new "TOPCIT Countdown" section
for the full shape.

Two things deliberately left out of this pass:

- ~~**No editable exam-date field on `/profile`.**~~ **Fixed by #14**: the Profile page's new
  `ExamGoalCard` (`packages/ui/src/components/profile/StudentProfileCards.tsx`) — two compact
  `<select>`s (same `DEFAULT_EXAM_DATE_OPTIONS`/`DEFAULT_GOAL_LEVEL_OPTIONS` onboarding uses,
  reverse-mapped from the raw `targetExamDate`/`goalLevel` `StudentService#getProfileOverview` now
  returns) calling the same `saveExamGoal`/`PATCH /student/profile/exam-goal` onboarding already
  used — no backend change needed for this half, since that endpoint already treated both fields as
  independently optional. Onboarding is no longer the only place a student can set this.
- **`DEFAULT_EXAM_DATE_OPTIONS` is still a static, hand-maintained list** in
  `packages/ui/src/constants/onboarding.constant.ts`, not a real `ExamSchedule` table. The "right"
  long-term shape is an admin-managed table of official TOPCIT sittings (with a real
  "Registration Open" status derived from actual registration windows, not hardcoded per option),
  but that's its own schema-change ticket, not something to bolt onto the countdown work.

- `packages/db/schema.prisma` — `User.targetExamDate`, `User.goalLevel`
- `apps/api/src/student/exam-countdown.util.ts`, `apps/api/src/student/student.service.ts` —
  `getDashboardOverview`, `updateExamGoal`
- `apps/api/src/auth/auth.service.ts` — `updateStudentExamGoal`
- `packages/types/src/constants/topcit-goal-level.constant.ts` — shared goal-level labels
- `apps/student/app/onboarding/page.tsx`, `apps/student/lib/onboarding-api.ts`
- `apps/student/lib/hooks/use-exam-countdown.ts` — local minute-by-minute tick between refetches

## 27. [SETUP] `turbo.json`'s `dev` task has no build-dependency story for internal workspace packages

Investigating why `apps/api`'s `nest start --watch` can't resolve `@topsprep/types` (it ships raw
`.ts` source with no build step — `main`/`exports` point straight at `./src/index.ts`, which
Node's real ESM loader can't parse; Next.js apps don't hit this because `transpilePackages` in
`next.config.ts` lets their bundler transpile it on the fly, but `apps/api` has no bundler in dev
mode) surfaced a broader, pre-existing gap: `turbo.json`'s `dev` task declares no `dependsOn`/
`with` at all, unlike `build`/`typecheck`/`test` (all `dependsOn: ["^build", ...]`).

`@topsprep/db` already has a real build step (`tsc -p tsconfig.build.json` → `dist/`) and still
hits this same gap today — `nest start --watch` only resolves it because `dist/` happens to already
exist as a side effect of `pnpm typecheck`/`pnpm build`/the Husky pre-commit hook having run first,
not because the `dev` task ensures it. On a clean checkout with no prior build, `pnpm dev` would
fail on `@topsprep/db` for the same reason it fails on `@topsprep/types` today. Fixing
`@topsprep/types`'s missing build step (its own ticket — raw-TS export with no compiled output) is
necessary but not sufficient: it inherits this same latent gap unless the `dev` task is also
addressed, plus a live-edit problem (editing a package's source won't be picked up by an already-
running `nest start --watch` until its `dist` is rebuilt).

The scoped fix (give `@topsprep/types` alone a `tsc --watch` `dev` script, wired via Turborepo's
`with` task config so `turbo run dev --filter api` starts it alongside) only covers the one package
this ticket is about. The general fix — every internal package a `dev`-running app depends on gets
a watch-mode `dev` script plus `with`/`dependsOn` wiring, `@topsprep/db` included — is deferred as
broader-than-ticket scope. Revisit if a clean-checkout `pnpm dev` is ever reported as failing on an
unbuilt internal package (starting with `@topsprep/db`, which already has the necessary `build`
script and just needs a `dev` counterpart), or when adding a third internal package dependency to
`apps/api` makes the piecemeal fix unsustainable.

**Fully resolved** (`987cb89`): `packages/db/package.json` now has
`"dev": "tsc -p tsconfig.build.json --watch"`, matching `@topsprep/types`, and `turbo.json`'s
`api#dev` task wires `"with": ["@topsprep/types#dev", "@topsprep/db#dev"]`. A clean checkout's
`pnpm dev` (via `turbo run dev --filter=api`) now rebuilds both internal packages on their own
watchers instead of relying on `dist/` existing as a side effect of a prior `typecheck`/`build`/
pre-commit run.

- `turbo.json` — `api#dev`/`@topsprep/types#dev`/`@topsprep/db#dev` all wired
- `packages/db/package.json` — has `build` and `dev` (watch) script
- `packages/types/package.json` — has `build` and `dev` (watch) script

---

Gaps found in a proactive sweep of the codebase (not tied to a specific ticket/commit) looking for
issues not already covered above — auth internals, backend module authorization/validation,
frontend session/identity handling, and CI/infra enforcement.

## 28. [AUTH] JWT revocation check fails **closed** on a Redis outage — the opposite of the rate limiter's documented fail-open behavior (fixed)

`TokenRevocationService.isTokenRevoked`/`isUserSessionRevoked`
(`apps/api/src/auth/token-revocation.service.ts`) called `RedisService.exists`/`.get` with no
try/catch, and `RedisService` itself didn't catch ioredis errors either. `JwtStrategy.validate`
(`apps/api/src/auth/strategies/jwt.strategy.ts`) awaited both directly, also uncaught. If Redis was
unreachable, every guarded request threw inside the Passport strategy; Nest's default filter turned
this into a 500, not a graceful response — a Redis outage locked every logged-in Student/Admin out
of every protected route site-wide, with no named/documented behavior. This is the opposite of
`RedisRateLimiterService`/`AccountLoginThrottleGuard` (item #1), which explicitly fail **open** on
Redis errors. Fail-closed is the right call for auth specifically (a revoked/compromised session
must never authenticate just because Redis happened to be down) — the gap was that this was an
accident of missing error handling, not a documented/tested decision.

Fixed by keeping the fail-closed behavior (deliberately, per the reasoning above) but making it
graceful and tested: `JwtStrategy.validate` now wraps the revocation checks in a try/catch,
logs the failure, and throws `ServiceUnavailableException` (503, "try again shortly") instead of
letting Nest's default filter produce an opaque 500. Deliberately a 503, not a 401 — a 401 would
misleadingly read as "your session is invalid, log in again" when the real problem is that the
check itself couldn't run. `TokenRevocationService`/`RedisService` are otherwise unchanged: they
still let a Redis error propagate uncaught, since `JwtStrategy` — the layer that actually decides
the HTTP-level response — is the right place for this decision, not every intermediate layer.

New coverage: `jwt.strategy.spec.ts` gained two cases (either revocation check throwing produces a
`ServiceUnavailableException`); `token-revocation.service.spec.ts` gained two cases confirming a
Redis failure still propagates rather than being silently swallowed as "not revoked".

- `apps/api/src/auth/strategies/jwt.strategy.ts` — `validate()`, class doc comment documenting the
  fail-closed decision
- `apps/api/src/auth/token-revocation.service.ts`, `apps/api/src/redis/redis.service.ts` —
  unchanged; still propagate errors uncaught by design

## 29. [AUTH] No check that `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` are distinct (fixed)

`env.validation.ts` validated each secret's length (`@MinLength(32)`) independently but never
cross-checked they differ. `AuthService.issueSession`'s own comment stated the refresh token "gets
its own secret so it can never be presented as a valid access token" — but nothing enforced that:
both tokens were signed from the identical payload shape (`{ sub, role, jti }`, no `type`/`aud`
discriminator claim), so secret uniqueness was the _only_ thing keeping a refresh token from
validating as an access token. A copy-paste `.env` mistake (both vars accidentally set to the same
value) would have silently defeated this design with no startup error.

Fixed on both fronts named in the item:

- `env.validation.ts`'s `validate()` now throws at boot if `JWT_ACCESS_SECRET === JWT_REFRESH_SECRET`
  (checked against both the real `.env` and `.env.example`, which already use distinct values).
- `AuthService.issueSession` now stamps a `type: 'access' | 'refresh'` claim on each token;
  `JwtStrategy.validate` rejects anything but `type === 'access'` (including a token minted before
  this claim existed, same self-healing "sign in again" pattern already used for a missing `jti`).
  This is genuine defense-in-depth, not just belt-and-suspenders on the secret check: it also
  covers a scenario the secret check can't (e.g. a future bug that reuses one secret for both
  purposes some other way).

New coverage: `apps/api/src/config/env.validation.spec.ts` (new file — the secret-equality
rejection, plus a same-file regression test for the pre-existing production-only checks) and two
new cases in `jwt.strategy.spec.ts` (refresh-typed token rejected; legacy token with no `type`
claim rejected). `auth.service.spec.ts` gained an assertion that the two signed payloads carry
`type: 'access'`/`type: 'refresh'` respectively.

- `apps/api/src/config/env.validation.ts` — `validate()`
- `apps/api/src/auth/auth.service.ts` — `issueSession`
- `apps/api/src/auth/strategies/jwt.strategy.ts` — `AccessTokenPayload.type`, `validate()`

## 30. [AUTH] `GoogleStrategy.validate` throws a plain `Error`, not an `HttpException`, on a missing email (fixed)

`google.strategy.ts` calls `done(new Error('Google account has no email'))` when a Google profile
has no email (e.g. a Workspace account with a restricted email scope). Since this isn't an
`HttpException`, `@nestjs/passport`'s default `handleRequest` rethrows it as-is, and Nest's default
filter turns it into an opaque 500 instead of a meaningful 4xx. Same root pattern as #8 (Google
callback error handling) — worth fixing together, since both need a real error→response/redirect
mapping for the OAuth callback route rather than letting framework defaults produce an unhandled 500.

Fixed together with #8 — see that item for the full mapping. `validate()` now calls
`done(new GoogleOAuthCallbackException('missing_email'))` instead of a plain `Error`; the new
`GoogleAuthCallbackGuard`/`GoogleOAuthRedirectFilter` recognize it specifically and redirect to
`${FRONTEND_URL}/?googleError=missing_email` rather than either throwing it raw or falling back to
a generic `server_error`.

- `apps/api/src/auth/strategies/google.strategy.ts` — `validate()`

## 31. [API] No global exception filter — a body-supplied foreign key that doesn't exist leaks a raw Prisma error (fixed)

`StartPracticeSessionDto.topicId` validates only that the value is UUID-_shaped_ (`@IsUUID()`),
never that the referenced `SyllabusTopic` row actually exists. `StudentController.startPracticeSession`
→ `StudentService.startPracticeSession` → `ProgressSyncService.startSession` passes it straight
into `prisma.practiceSession.create()` with no existence check or try/catch. `PracticeSession.topicId`
has an `onDelete: Restrict` FK to `SyllabusTopic`, so a well-formed-but-nonexistent `topicId` threw
Prisma's raw `P2003` foreign-key-violation error straight through to the client. Grepped the whole
`apps/api/src` tree for `ExceptionFilter`/`useGlobalFilters`/`PrismaClientKnownRequestError` — the
only hit was a local try/catch in `auth.service.ts` for the register endpoint's unique-email
conflict. There was no global exception filter normalizing Prisma errors codebase-wide, so
`CLAUDE.md`'s "never leak raw Prisma/DB errors to the client" convention was only honored ad-hoc,
wherever a service author remembered to catch it — not structurally guaranteed. Broader than #25
(missing `ParseUUIDPipe` on route `:id` params): this is a syntactically-valid UUID in a request
_body_ referencing a nonexistent row, which #25's fix doesn't catch (a request body isn't a route
param `ParseUUIDPipe` can attach to).

Fixed with a new `PrismaExceptionFilter` (`@Catch(Prisma.PrismaClientKnownRequestError,
Prisma.PrismaClientValidationError)`), registered globally via `app.useGlobalFilters()` in
`main.ts`. Maps the handful of Prisma error codes this schema can actually produce to a clean
status + generic message — `P2002` (unique conflict) → 409, `P2003` (FK violation, this item's
exact scenario) → 400, `P2025` (record not found) → 404 — and any other/unmapped code, or a
`PrismaClientValidationError`, to a generic 400. The raw Prisma message (which can name
tables/columns/constraints) is logged server-side only, never included in the response body.
Deliberately doesn't replace `AuthService#register`'s existing local try/catch — that stays, since
it maps to a more specific, context-aware exception (`ConflictException('An account with this
email already exists')`); this filter is the fallback for everything that isn't caught closer to
the call site, including `startPracticeSession`'s `topicId` case, which still has no local
existence check — the filter is what keeps that gap from leaking raw internals rather than a fix
to the missing check itself.

- `apps/api/src/common/filters/prisma-exception.filter.ts` — new, plus `index.ts` barrel
- `apps/api/src/main.ts` — `app.useGlobalFilters(new PrismaExceptionFilter())`
- `apps/api/src/student/dto/start-practice-session.dto.ts` — `topicId` still has no existence
  check; unchanged by this fix, now just fails cleanly instead of leaking

## 32. [API] `run-code` (Judge0 proxy) has no per-account or cost-aware rate limit (fixed)

`POST /student/practice/run-code` carried `@UseGuards(JwtAuthGuard, RolesGuard)` but no `@Throttle`,
so it fell back to `app.module.ts`'s global default (`{ ttl: 60_000, limit: 60 }`, IP-scoped). Each
call can fan out to up to 25 Judge0 submissions (`RunCodeDto.testCases`, `ArrayMaxSize(25)`), each
burning real CPU/memory on the self-hosted Judge0 sandbox pool. At the global cap that was up to
1,500 Judge0 submissions/minute from a single IP — no per-account dimension the way `/auth/login`/
`/auth/register` have (item #1), and no throttle accounting for this route's actual per-request
cost being far higher than a typical API call.

Fixed with a new `RunCodeThrottleGuard`, deliberately **per-account, not per-IP** — unlike login/
register (unauthenticated, IP is the only signal available), this route already sits behind
`JwtAuthGuard`, so a known `request.user.id` is always available and is both more precise and
fairer (a per-IP cap would collaterally throttle a whole shared-network classroom hitting the route
around the same time). Two independent, sequential checks against the same
`RedisRateLimiterService` primitive `AccountLoginThrottleGuard` uses:

- **3s/1-call cooldown**, checked first — without it, a student could burn an entire sustained-window
  budget in the first couple seconds, sending a burst of up to `SUSTAINED_LIMIT * 25` Judge0
  submissions nearly simultaneously to a finite sandbox pool. Checking cooldown first means a
  cooldown-blocked call never also consumes sustained budget. No escalation — a trip just re-arms
  after 3s, it doesn't get longer on repeat offense.
- **60s/10-call sustained window** — generous for real edit-run-read iteration while cutting the
  worst case from 1,500 Judge0 submissions/minute-per-IP down to 250/minute-per-account.

Both fail open on Redis errors and skip under `NODE_ENV=test`, matching `AccountLoginThrottleGuard`
— this is a cost/abuse control, not an auth boundary.

- `apps/api/src/student/guards/run-code-throttle.guard.ts` — new
- `apps/api/src/student/student.controller.ts` — `@UseGuards(JwtAuthGuard, RolesGuard,
RunCodeThrottleGuard)` on `runCode`
- `apps/api/src/execution/constants/execution.constant.ts` — per-submission resource limits
  (unchanged; this fix bounds call frequency, not per-call cost)

## 33. [FE] Sidebar header shows a hardcoded fake identity on nearly every authenticated page (fixed)

`apps/student/app/dashboard/page.tsx`, `practice/page.tsx`, `study-plan/page.tsx`, and
`study-plan/session/page.tsx` all passed `user={{ name: 'John Dela Cruz', subtitle: 'BSCS 3-A',
initials: 'JD' }}` to `AppSidebar` — a hardcoded literal, not session data. `apps/admin/app/
content-bank/page.tsx`, `dashboard/page.tsx`, `profile/page.tsx`, `user-management/page.tsx`, and
`user-management/[userId]/page.tsx` all hardcoded `'Prof. Ana Perez'`/`'AP'` the same way. Every real
signed-in student or admin saw a fabricated stranger's name and initials in the header on every
page except `/profile`, which was the _only_ page that correctly derived `fullName`/`initials` from
`getSessionIdentity()`. Same category as the already-fixed Zen Mode ribbon (#11) — a hardcoded value
masquerading as real per-user data, just far more visible since it's in the header of nearly every
screen.

Fixed by extracting the derivation the Student Profile page already got right into a shared
`deriveSidebarIdentity(identity, fallbackName)` helper (`packages/ui/src/lib/session.ts`, exported
via `@topsprep/ui/session`), then calling it from every page listed above with
`getSessionIdentity()`. Student pages pass `subtitle: ''` (no course/section data exists on those
pages yet, so — same "no fabricated data" rule as everywhere else — it's left empty rather than
re-hardcoded); Admin pages pass `subtitle: 'Administrator'`, a role label rather than fabricated
per-user data, since every Admin app user has the same role. The Admin Profile page additionally
prefers `profile.account.fullName`/`avatarInitials` (from the not-yet-built `admin/profile`
endpoint) over the session identity when present, mirroring the Student Profile page's own
overview-then-session precedence.

- `packages/ui/src/lib/session.ts` — new `deriveSidebarIdentity`
- `apps/student/app/dashboard/page.tsx`, `practice/page.tsx`, `study-plan/page.tsx`,
  `study-plan/session/page.tsx`, `profile/page.tsx` — `user` prop on `AppSidebar`
- `apps/admin/app/content-bank/page.tsx`, `dashboard/page.tsx`, `profile/page.tsx`,
  `user-management/page.tsx`, `user-management/[userId]/page.tsx` — same

## 34. [FE] No recovery path when the access token expires — a permanent, silent error state instead of a re-login prompt (fixed)

The route guard (`apps/student/proxy.ts`, `apps/admin/proxy.ts`) is purely cookie-based
(`topsprep_session`, 8-hour max-age), while the real JWT access token lives in `sessionStorage`
(`packages/ui/src/lib/auth-token.ts`, tab-scoped, 1h expiry). If a student closes and reopens the
tab, or the JWT simply expires while the session cookie is still valid, `proxy.ts` still admits them
into protected routes, but every fetch now 401s. No fetch wrapper anywhere handles a 401 by clearing
the stale cookie/redirecting to sign-in — grepping `apps/student/lib` and `apps/admin/lib` for
`401`/`clearAccessToken`/`clearSessionCookie` only matches the explicit `logout()` call. Concretely,
`apps/student/app/dashboard/page.tsx` just renders "Couldn't reach the dashboard service — showing
empty data below." forever on error, leaving the student stuck looking logged-in but unable to load
any real data, with no path back to sign-in short of manually navigating there themselves. This is
adjacent to but distinct from #2 (`/auth/refresh` missing) — even once refresh exists, something
still needs to catch the terminal case (refresh also failed/revoked) and force re-authentication
instead of degrading to a silent empty state indistinguishable from "no data yet."

Fixed as the stopgap named above: new shared `authorizedFetch` (`@topsprep/ui/authorized-fetch`) —
a thin `fetch` wrapper that, on a `401`, calls `clearAccessToken()`/`clearSessionCookie()` and does
a full-page `window.location.href = '/'` redirect back to the sign-in screen, then still returns the
response so each call site's existing `if (!response.ok) throw` behaves exactly as before. Every
guarded (`credentials: 'include'`) read/write call across both apps' `lib/*.ts` now goes through it
in place of plain `fetch` — dashboard/profile/notifications/practice/study-plan overviews, the
Practice Session start/complete writes, onboarding's exam-goal save, and every Admin Content
Bank/Dashboard/Notifications/Profile/User Management/User Profile call. Deliberately left as plain
`fetch`: `login`/`register`/the Google OAuth code exchange in `auth-api.ts` (a 401 there means wrong
credentials or an invalid code, not an expired session), `logout()` (its callers already run the
identical clear-and-redirect sequence in a `finally` block regardless of outcome), and
`completePracticeSessionOnUnload` (fired from a `pagehide` listener — the page is already tearing
down, so starting another navigation is meaningless). Group 12 (#2, `/auth/refresh`) is the expected
follow-up: attempt a silent refresh before falling back to this redirect, once that endpoint exists.

- `packages/ui/src/lib/authorized-fetch.ts` — new; exported via `packages/ui/package.json`'s
  `./authorized-fetch`
- `apps/student/lib/{dashboard,notifications,onboarding,practice,practice-session,profile,study-plan}-api.ts`
- `apps/admin/lib/{content-bank,dashboard,notifications,profile,user-management,user-profile}-api.ts`

**Follow-up landed in #41:** `authorizedFetch` now attempts a silent `POST /auth/refresh` and one
retry before falling back to this redirect.

## 35. [FE] No double-submit guard on sign-in/sign-up forms — can self-trigger the new per-account rate limit (fixed)

`apps/student/app/page.tsx`'s `handleSignIn`/`handleSignUp` passed no submitting/pending state to
`SignInScreen`, and `packages/ui/src/components/auth/SignInForm.tsx`'s submit button had no
`disabled` binding anywhere in the chain — no `isSubmitting`/`disabled`/`loading` state existed
between the form and the API call. A user double-clicking, or repeatedly hitting Enter on a slow
connection, fired concurrent `login()`/`register()` calls. Combined with the newly-shipped
per-account throttle (#1 — 5 requests/15 min via `AccountLoginThrottleGuard`), a few impatient
clicks during a slow network response could lock a legitimate user out of their own account for 15
minutes — the rate limiter working exactly as designed, but tripped by the frontend's own missing
guard rather than by abuse. `apps/admin/app/page.tsx`'s sign-in handler had the identical gap and
is fixed the same way, even though it wasn't called out separately above.

Fixed end-to-end: `SignInForm`/`SignUpForm` gained an `isSubmitting` prop that disables the submit
button, swaps its label to a pending state ("Signing in…"/"Creating account…"), and short-circuits
`handleSubmit` even if a disabled button is somehow still triggered (e.g. Enter); `SignInScreen`
threads `signInSubmitting`/`signUpSubmitting` down to each form. Both apps' `page.tsx` now track an
`isSigningIn`/`isSigningUp` boolean, set before the `login()`/`register()` call and cleared in
`.finally()`, with an early-return guard at the top of each handler as a second line of defense.

- `packages/ui/src/components/auth/SignInForm.tsx`, `SignUpForm.tsx` — new `isSubmitting` prop
- `packages/ui/src/components/auth/SignInScreen.tsx` — new `signInSubmitting`/`signUpSubmitting` props
- `apps/student/app/page.tsx` — `handleSignIn`, `handleSignUp`
- `apps/admin/app/page.tsx` — `handleSignIn`

## 36. [SETUP] CI pipeline never runs the test suite — lint/typecheck/build/format only (fixed)

`.github/workflows/ci.yml` ran `pnpm turbo run lint typecheck build` plus `pnpm format:check` on
every PR into `main` and every push to `main` — `pnpm test` (the `test` turbo task, which exists and
depends on `^build`/`generate` per `turbo.json`) was never invoked. `.husky/pre-commit` runs only
`lint-staged` and `turbo run typecheck --filter="[HEAD]"` — also no test run, by design (fast local
hook). Real test suites existed (e.g. `account-login-throttle.guard.spec.ts`,
`token-revocation.service.spec.ts`) but nothing in the merge path executed them: a PR that broke an
auth guard unit test could merge to `main` with a fully green CI. Test enforcement was effectively
"whoever's terminal happens to have run `pnpm test` recently," not a gate.

Fixed by adding a `pnpm turbo run test` step to `ci.yml` between the lint/typecheck/build step and
the format check. Confirmed green locally first (`apps/api` is the only package with a `test`
script — 12 files, 87 tests, all unit-level via `vitest run` against the default `vitest.config.ts`,
no real Postgres/Redis required) before wiring it into the gate. `apps/api/test/*.e2e-spec.ts`
(the separate `test:e2e` script, needing real infra) is intentionally still out of scope for CI —
that's its own follow-up, not bundled into this fix.

- `.github/workflows/ci.yml` — new `Test` step running `pnpm turbo run test`

## 37. [API] `run-code` trusts client-supplied item content instead of resolving `itemId` server-side

`RunCodeDto` takes arbitrary client-supplied `sourceCode`/`testCases` straight from the request
body and executes them via Judge0 (`execution/`) rather than loading an item's real hidden test
cases by `itemId` — `content-bank/` has no `itemId`-lookup logic for this yet. Flagged during PR
#20 review (github.com/rrraine/topsprep/pull/20#issuecomment-5665471795) and addressed in `2aca8ec`,
which fixed the other 4 findings from that review (rate limiting, key-in-URL logging, a
timeout-specific test, and documenting the route) but correctly left this one as an explicit
documented limitation rather than a partial/fake fix — there's no real seeded Content Bank item yet
to resolve `itemId` against.

This item originally covered a sibling gap in `explain-item`/`ExplainItemDto` too (the same
client-supplied-content shape, for the AI Gateway's per-item explanation call). That half is now
moot — `explain-item` was deleted outright as orphaned/superseded dead code rather than fixed (see
#43) — so only `run-code` remains open here.

Not implementing now — blocked on Content Bank having real seeded items. The blocker got heavier
on 2026-11-03: the `docs/question_bank/` import scripts and source spreadsheets this was waiting on
being "updated and re-run" were deleted outright (dead `PERFORMANCE`-type tooling, swept up
together with its still-live-type siblings — see `docs/CODE-MAP.md`), so unblocking this now needs
a from-scratch importer, not a re-run of anything that still exists. Fix once Content Bank ships
real data: have `StudentService` load the item's real hidden test cases by `itemId` from
`content-bank/` before calling `execution/`, instead of trusting the client's.

- `apps/api/src/student/student.service.ts` — `runCode`
- `apps/api/src/student/student.controller.ts` — `runCode` route comments
- `docs/API-ENDPOINTS.md` — "Demo/stepping-stone route — client-supplied item content" section

## 38. [API] Diagnostic response grading (`isCorrect`) is client-supplied, not server-graded (moot)

`POST /student/practice/sessions/:id/diagnostic-responses` (the Initial Knowledge Graph
Calculation — `ProgressSyncService.recordDiagnosticResponses`) takes `isCorrect` straight from
`SubmitDiagnosticResponsesDto` rather than grading the student's actual answer against the item's
stored correct answer. Same root cause, and same precedent, as #37: `PracticeItem.payload` has no
typed schema yet (`content-bank.service.ts`'s own `QUESTION_TEXT_KEYS` comment says as much — "MCQ
options/correct index" is informally described in `docs/DATA-MODEL.md`, never formalized), so there
is no server-side "correct answer" to grade an MCQ response against. The BKT math itself
(`bkt.util.ts`) is correct and fully tested against whatever `isCorrect` it's handed — this gap is
strictly about who decides that boolean, not the mastery calculation built on top of it.

Not implementing now — blocked on the same typed-payload-schema work #37 is blocked on. Fix once
`PracticeItem.payload` has a real MCQ shape (e.g. `{ options: [...], correctOptionId }`): trim
`DiagnosticResponseDto` to just `itemId` + the student's selected option, and have
`ProgressSyncService` resolve correctness server-side from the Content Bank before it ever reaches
the BKT fold.

Same ticket also left three other DATA-MODEL.md-documented `ItemResponse` columns off the shipped
table for the same "no real data source yet" reason, not silently dropped: `clientResponseId`
(A5's confirmed offline-replay idempotency key — meaningless for this endpoint's single-shot online
submission; relevant once an offline-capable Study Area/Zen client exists), `answeredAt` (the
client-clock timestamp D5's offline-reconciliation design depends on — no client exists to source
it from yet), and `timeSpentMs` (no client-side timer exists yet). `recordedAt` (server clock) is
the only timestamp on `item_responses` today. Add all three columns, non-nullable where the
document specifies, once a real client exists to populate them — don't backfill with fabricated
values in the meantime.

- `apps/api/src/student/dto/submit-diagnostic-responses.dto.ts` — `isCorrect` currently
  client-supplied
- `apps/api/src/progress-sync/progress-sync.service.ts` — `recordDiagnosticResponses`
- `packages/db/schema.prisma` — `ItemResponse` (`clientResponseId`/`answeredAt`/`timeSpentMs` not
  yet columns)

**Moot as of the 2026-10-31 questions/review-queue/session schema rewrite** (see
`CLOSED_DECISIONS.md` DATABASE): `SessionMode.DIAGNOSTIC` and the whole
`practice/sessions/:id/diagnostic-responses` route this item is about were deleted outright, not
fixed in place — `docs/CODE-MAP.md`'s "Removed 2026-10-31" note confirms. The pre-assessment
feature that replaced the Diagnostic (`GET/POST /student/pre-assessment`,
`PreAssessmentService`) grades for real: `correctOptionId` is read server-side from the question
file and compared against the student's `chosenOptionId`, never trusted from the client. The
underlying principle this item raised (grade server-side, not from a client-supplied boolean) is
satisfied by the feature that exists today — there's nothing left to fix here.

## 39. [DASHBOARD] Student dashboard's `competencyProfile` (M1–M4) still isn't wired to real `MasteryEstimate` data (fixed)

This ticket ("Implement Initial Knowledge Graph Calculation") shipped the calculation engine —
`ItemResponse`/`MasteryEstimate`/`MasterySnapshot` tables, the BKT fold, and
`POST .../diagnostic-responses` — but deliberately did not wire
`StudentService.getDashboardOverview`'s `competencyProfile` card to the real numbers. Two blockers,
both pre-existing:

1. `StudentDashboardCompetencyProfile.modules` is hardcoded to exactly 4 TOPCIT modules (`M1`
   Software Dev, `M2` Data Management, `M3` Systems & Security, `M4` IT Business —
   `TopcitModuleCode` in `student-dashboard.interface.ts`), but the schema's `CompetencyDomain`
   table (per `docs/DATA-MODEL.md` D2) has exactly 2 seeded rows (`TECHNOLOGY`,
   `BUSINESS_STRATEGY` — `packages/db/src/seed.ts`). Mapping 4 dashboard modules onto a 2-domain
   schema means picking an answer to D3 ("is a competency node the same as a syllabus topic, or is
   there a division/topic hierarchy?") — explicitly deferred in `DATA-MODEL.md`, not this ticket's
   call to make.
2. `SyllabusTopic` has zero seeded rows (`seed.ts`'s own comment: "the authoritative TOPCIT topic
   list isn't in the repo yet"), so even a correctly-scoped card would have no real topic to point
   at yet.

Not implementing now — blocked on D3's resolution plus a real `SyllabusTopic` seed list. Fix once
both land: resolve each `MasteryEstimate` row's domain aggregate (D2: "domain-level mastery is
calculated from the topic scores on read") into whatever shape D3 settles on, and replace
`getDashboardOverview`'s hardcoded `competencyProfile.modules` array with a real query.

Fixed once D3 resolved (the 4-level `Domain → Section → Subsection → Topic` taxonomy — see
`CLOSED_DECISIONS.md` DATABASE, 2026-10-31) and the pre-assessment shipped real domain scores:
`getDashboardOverview`'s `competencyProfile` now comes from `toCompetencyProfile(radar)`, backed
by `ProgressInsightsService`'s real per-domain `MasteryEstimate` aggregates — no hardcoded
literal left.

- `apps/api/src/student/student.service.ts` — `getDashboardOverview`'s `competencyProfile` (now
  `toCompetencyProfile(radar)`)
- `apps/api/src/roadmap/progress-insights.service.ts` — the real radar/competency-profile source
- `packages/types/src/interfaces/student-dashboard.interface.ts` — `TopcitModuleCode`,
  `StudentDashboardCompetencyProfile`

## 40. [ADMIN] Admin Profile's 2FA, Active Sessions revoke, and Notification preferences have no backend — controls disabled

The Admin Profile page (`apps/admin/app/profile/page.tsx`) ships three controls whose endpoints
were never built: the Security tab's 2FA Enable/Disable (`PATCH /admin/profile/security`), per-
session Revoke (`DELETE /admin/profile/sessions/:id`), and the Notifications tab's preference
toggles + Save (`PUT /admin/profile/notifications`). All three returned 404, so every click ended
in an error toast. Nothing in the schema backs them either: no 2FA secret/flag on `User`, no
per-device session table (refresh tokens are tracked only as a Redis revocation list — see #2 —
so there's nothing to _list_), and no notification-preference storage.

Not built now — disabled instead. `SecurityTabPanel` gained `twoFactorAvailable` /
`sessionRevokeAvailable` and `NotificationsTabPanel` gained `available` (all default `true`, so
other hosts are unaffected); the Admin Profile page passes `false` for all three. The controls
render disabled with a "Coming soon" note, and no request is sent. `GET /admin/profile` already
returns `twoFactorEnabled: false`, `activeSessions: []`, `notificationPreferences: []`.

To build later, each needs its own schema decision first:

- **2FA** — a TOTP secret (encrypted) + enabled flag on `User`, enrol/verify routes, and a login
  step that asks for the code. Remember `/auth/*` hardening rules (CLAUDE.md rule 7).
- **Active Sessions** — a per-refresh-token session record (device, IP/location, last seen) so
  sessions can be listed; revoke = revoke that token's `jti`. Overlaps #2's design.
- **Notification preferences** — a per-user preference table keyed by the four
  `ADMIN_NOTIFICATION_PREFERENCE_DEFINITIONS` ids, consulted by `notifications/` before sending.

Re-enable each control by dropping its `false` prop once its route exists.

- `apps/admin/app/profile/page.tsx` — passes the three `false` flags
- `packages/ui/src/components/profile/SecurityTabPanel.tsx`, `NotificationsTabPanel.tsx` — new props
- `apps/admin/lib/profile-api.ts` — `updateAdminTwoFactor`, `revokeAdminSession`,
  `updateAdminNotificationPreferences` (still call the unbuilt routes; unreachable while disabled)

## 41. [FE] Active users signed out every hour — `/auth/refresh` existed but no client called it (fixed)

Access tokens last `JWT_EXPIRES_IN` (1h). #2 built `POST /auth/refresh` and #34 added
`authorizedFetch`, but `authorizedFetch` still treated any 401 as "session over": it cleared the
token and redirected to sign-in. So every student/admin was bounced to the sign-in screen an hour
after logging in, even mid-practice or mid-Mock Exam, despite holding a valid 7-day refresh cookie.

Fixed: on a 401, `authorizedFetch` now calls `POST /auth/refresh` (the httpOnly refresh cookie,
path-scoped to that route, is sent via `credentials: 'include'`), stores the new access token, and
retries the original request once with it. It only clears the session and redirects if the refresh
fails (cookie missing/expired/revoked — logout-all, a password change elsewhere — or throttled) or
the retry is still 401. Details:

- **One refresh at a time per tab.** The backend rotates the refresh token on every call, so
  parallel refreshes would race (the second presents an already-revoked token). Concurrent 401s
  share one in-flight refresh promise (`refreshAccessToken`).
- **No per-app config.** The refresh URL is derived from the failed request's URL by cutting at the
  `/api/v1` prefix both apps' `API_BASE_URL` ends in.
- **Password change** (`password-change.ts`, plain `fetch` by design) does the same refresh-and-
  retry on a 401 before treating it as an expired session.
- Bonus: a newly opened tab (empty `sessionStorage`) now recovers via the refresh cookie instead of
  being sent to sign-in.

Known limit: two _tabs_ refreshing at the same instant can still race on rotation, since the
in-flight dedupe is per tab — the losing tab gets signed out. Rare (needs two tabs whose tokens
expire together); fixing it needs cross-tab coordination (e.g. `BroadcastChannel` or a Web Lock).

Verified live against the local stack: register → refresh-cookie path `/api/v1/auth/refresh` →
refresh returns a working access token → a second refresh with the rotated cookie also succeeds.

- `packages/ui/src/lib/authorized-fetch.ts` — refresh-and-retry, `refreshAccessToken`,
  `signOutLocally`
- `packages/ui/src/lib/password-change.ts` — refresh-and-retry on 401

## 42. [CONTENT-BANK] Redesigned AI-grading rubric for Descriptive/Critical Thinking — open, deferred

While importing the Pebble question bank and simplifying `MCQOption`/`ModelAnswer` to flat
`String[]` columns (see `CLOSED_DECISIONS.md` DATABASE, 2026-11-04), `LeniencyLevel` and the
per-item lenient/standard/strict leniency pick were removed outright — there's no JSON object left
to hold it, and the developer confirmed "no more Leniency levels, absolutely." AI-rubric grading
for Descriptive/Critical Thinking still runs (`GradingService.withRubric`/`AiGatewayService
.gradeWithRubric`), but now against one fixed standard (`RUBRIC_QUALITY_THRESHOLDS`, the old
"standard" leniency row) rather than an admin-chosen band. `DescriptionGradingConfig` (the
singleton table that backed the old leniency-band picker) is now unused — nothing reads or writes
`bands` — but wasn't dropped, since removing a whole model wasn't explicitly requested.

Not a bug — the current fixed-standard grading works end to end (AI call, rubric scoring, points).
This is tracking that a **redesigned rubric** is planned for later: what replaces the removed
leniency concept (if anything), whether criteria/weights become admin-configurable again, and
whether `DescriptionGradingConfig` gets repurposed or dropped. Revisit when that design exists —
until then, `DESCRIPTIVE_RUBRIC`'s current static criteria and the one fixed threshold set are the
deliberate placeholder, not a bug to fix opportunistically.

- `packages/types/src/constants/grading-rubric.constant.ts` — `RUBRIC_QUALITY_THRESHOLDS`,
  `DESCRIPTIVE_RUBRIC`
- `apps/api/src/content-bank/grading/grading.service.ts`, `rubric-score.util.ts`
- `apps/api/src/ai-gateway/ai-gateway.service.ts` — `GRADING_STANDARD_GUIDANCE`
- `packages/db/schema.prisma` — `DescriptionGradingConfig` (now unused, not dropped)

## 43. [STUDENT] `explain-item` (the live per-answer AI explanation call) has no caller left — orphaned, not dropped (resolved — deleted)

The Student practice templates' AI Explanation panel (`AiExplanationPanel`, shown in
`McqPractice.tsx`/`ShortAnswerPractice.tsx`) was rewired, per the developer's explicit
instruction, to read `question.explanation` (`Question.aiExplanationText`, already present on the
graded response) directly instead of calling the AI Gateway per answer — "It must never call the
AI Gateway." That removed the only two real call sites of this path:
`AdaptivePracticeHost.tsx`'s `onExplainAnswer: explainItem` wiring, and the Results page's
now-removed stub (`onExplainAnswer: async () => ({ succeeded: false, explanation: '' })`).

**2026-11-10:** deleted outright, end to end, during an AI-prompt/token-cost review — every link in
the chain was confirmed to have zero callers, so there was nothing left to orphan:

- `apps/student/lib/explain-item-api.ts` — deleted (`explainItem()`, the fetch wrapper).
- `POST /student/practice/explain-item` (`StudentController.explainItem`) — route deleted.
- `StudentService.explainItem` — deleted, along with its only dependency on `AiGatewayService`
  (`apps/api/src/student/student.module.ts` no longer imports `AiGatewayModule`).
- `AiGatewayService.explainItem`/`buildExplanationPrompt` — deleted. `gradeWithRubric` was
  unaffected at the time and still has a real caller; `writeRoadmapReason` was also deleted shortly
  after in the same review (see the note below).
- `ContentBankService.getExplanation` — deleted (its only caller was `StudentService.explainItem`;
  the real explanation path, `Question.aiExplanationText` served directly on graded responses, is
  untouched).
- `ExplainItemDto`, `ExplanationRequest`/`ExplanationResult` (`@topsprep/types`) — deleted.
- `AiCallThrottleGuard` — kept (still exported from `ai-gateway/`, documented as currently unused),
  since it's a generic per-account AI-call rate limiter meant for reuse by the next route that
  calls the AI Gateway directly, not something specific to `explain-item`.

Revisit if this per-answer personalized-explanation feature is wanted again — or remove the whole
chain (route, DTO, service methods, frontend wrapper) if it's confirmed dead for good.

## 44. [UI] `ExamToolButtons` (the old combined tool-popover button) has no caller left — orphaned, not dropped

The Mock Exam footer (`MockExamShell.tsx`) now opens its Compiler/Diagram tools as docked panels
(`MockExamToolButtons`/`ToolDock` in `MockExamToolDock.tsx`), with only the Calculator staying a
floating popover (`ExamCalculatorPopover` in `ExamToolsMenu.tsx`). That left the older
`ExamToolButtons` component in `ExamToolsMenu.tsx` — which opened Calculator/Compiler/UML all as
popovers together — with zero callers in `apps/` or `packages/`.

Left in place, not deleted, since removing it wasn't explicitly asked, and `ExamToolsMenu`/
`ExamToolsRail` (the other exports from the same file) are still real: used by
`apps/student/app/pre-assessment/page.tsx`, `ExamShell.tsx` (Diagnostic Assessment), and
`PracticeSessionFrame.tsx` (Zen Mode) — only the combined-button variant is dead.

Revisit if those other exam screens are ever meant to switch to the docked-panel pattern too — or
remove `ExamToolButtons` on its own if it's confirmed dead for good.
