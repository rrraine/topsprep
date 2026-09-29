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

## 2. [AUTH] `/auth/refresh` endpoint is missing

`buildRefreshTokenCookieOptions()`'s `path` (`REFRESH_TOKEN_COOKIE_PATH`,
`/api/v1/auth/refresh`) scopes the refresh cookie to that path, but no route
serves it yet. Refresh-token rotation (required by rule 7) can't happen until
this exists.

- `apps/api/src/auth/constants/auth.constant.ts`
- `apps/api/src/auth/auth.controller.ts`

## 3. [AUTH] Email verification flow is absent

`User.emailVerifiedAt` is set automatically for Google sign-ins (Google
already verified the email) but stays `null` after password registration —
there's no verification endpoint or email-sending step. `docs/ARCHITECTURE.md`
§9 requires email verification before an account is fully active.

- `apps/api/src/auth/auth.service.ts` — `register()`
- `packages/db/schema.prisma` — `User.emailVerifiedAt`

## 4. [SETUP] No CORS configuration (fixed)

`main.ts` never called `app.enableCors(...)`. CORS lockdown is called out
explicitly in `CLAUDE.md` rule 7 as required, not optional hardening, for the
public `/auth/*` surface. Fixed: `main.ts` now calls
`app.enableCors({ origin: config.corsAllowedOrigins, credentials: true })`
before the global validation pipe, locked to configured client origins rather
than wildcarded; `credentials: true` is required for the refresh-token cookie
to be sent cross-origin from the Student/Admin clients.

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

## 7. [AUTH] No CSRF `state` parameter on the Google OAuth flow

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

- `apps/api/src/auth/strategies/google.strategy.ts` — `super({...})` call

## 8. [AUTH] Google callback returns JSON instead of redirecting to the frontend

`googleAuthCallback()` returns `AuthSession` as a JSON response body, but the
browser reaches this route via a full top-level page navigation from Google
(not a fetch/XHR from the Student PWA), so the SPA has no way to read
`accessToken` out of that response — the tab would just render raw JSON
instead of landing back in the app authenticated. There's no
redirect-to-frontend handoff mechanism (e.g. a redirect to a frontend route
with a short-lived exchange code). `docs/ARCHITECTURE.md` doesn't spec this
either. Same root cause means a denied-consent/failed-auth case also renders
a bare 401 JSON instead of redirecting to a login page with an error.

- `apps/api/src/auth/auth.controller.ts` — `googleAuthCallback()`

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

## 14. [AUTH] Student profile and password update endpoint

The Student Profile page now displays the identity captured by the current frontend session and
keeps Student ID, Course, Year & Section, and header study stats empty until their backend sources
exist. `Save Changes` remains disabled because Auth has no authenticated profile-update or
password-change endpoint yet. Add this as a TOPS-Auth Sprint 3 story covering an authenticated
profile read/update contract, password verification and hashing, validation, and token/session
handling after a successful password change.

- `apps/api/src/auth/auth.controller.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/student/app/profile/page.tsx`

## 15. [FE] `student/practice/overview` contract should cap `recentSessions` server-side

`RecentSessionsList` now defensively slices to `MAX_VISIBLE_SESSIONS` (5) client-side, so an
unbounded `recentSessions` payload no longer renders unbounded rows. Still open: whether
`student/practice/overview` should cap the result server-side once it's implemented (preferred,
since `recentSessions` is otherwise unpaginated) rather than relying solely on the client's
defensive slice.

- `apps/student/lib/practice-api.ts` — `PRACTICE_AREA_OVERVIEW_ENDPOINT` contract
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

## 17. [API] Student dashboard endpoint's response shape reconciled with the FE — real data dropped, needs a real implementation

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

## 20. [API] Content Bank `topic` filter has no real topic list to draw from — needs a topics endpoint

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

- `apps/api/src/admin/admin.controller.ts` — add `GET /admin/content-bank/topics`
- `apps/api/src/content-bank/content-bank.service.ts` — existing topic-listing query (currently
  only called by `AdminService.getDashboardOverview`)
- `apps/admin/app/constants/content-bank.constant.ts` — `CONTENT_BANK_FILTER_GROUPS` topic
  options, `CONTENT_BANK_TOPICS`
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

## 22. [API] Content Bank `listItems`'s `total` undercounts once a status bucket exceeds `MAX_MERGE_FETCH`

`ContentBankService.listItems` merges `PracticeItem` and `ItemDraft` rows in application code
(D1's two-table split — see `docs/API-ENDPOINTS.md`'s Content Bank gaps). `fetchPracticeItems`/
`fetchItemDrafts` each fetch `take: MAX_MERGE_FETCH` (1000) rows per table, then `listItems`
returns `total: merged.length` — the length of that capped, in-memory-merged array, not
`prisma.count()` against the actual `where` clause. The existing doc note ("correct at this
project's pilot scale... not built to scale past it") reads like a performance caveat, but the
actual effect is sharper than slow: once a status bucket's true row count exceeds 1000, `total`
silently underreports the real count (wrong last-page number in the Admin table's pagination),
and rows past the 1000-row fetch window become permanently unreachable — no page will ever
include them, not just a slower page load.

Low-priority at current volume (NFR target ≥600 items, comfortably under the 1000 cap per table),
but worth fixing before content volume approaches the cap rather than after a real item goes
missing from the table. Two ways to close it: run a `prisma.count()` with the same `where` clause
alongside each `findMany` and sum those for `total` (still doesn't fix the "unreachable past 1000"
half), or replace the fetch-1000-then-merge-in-memory approach with a real cross-table query once
volume justifies the complexity.

- `apps/api/src/content-bank/content-bank.service.ts` — `listItems`, `fetchPracticeItems`,
  `fetchItemDrafts`, `MAX_MERGE_FETCH`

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

## 24. [API] `PracticeSession` cleanup is a lazy per-`startSession` sweep, not a scheduled job

A review of the Study Streak feature found that most real study sessions never reached
`status: SUBMITTED` at all: `/study-plan/session` only completed a session from its explicit
"Exit Session" button — every sidebar link, Logout, the Profile icon, browser back, and tab close
all navigated away without ever calling `completePracticeSession`, leaving those rows permanently
`IN_PROGRESS`. Fixed the frontend gap (all in-SPA exit paths now complete the session before
navigating; a `pagehide` listener with a `keepalive` fetch covers tab close/refresh/back, since
`sendBeacon` can't carry the `Authorization` header the backend requires).

That still leaves a backstop question: what happens to a session that's abandoned anyway (crash,
`keepalive` fetch dropped, a Strict-Mode dev artifact)? Rather than a scheduled job — no
cron/scheduler infrastructure exists in this codebase, and one felt disproportionate for a
5-person capstone team's pilot scale — `ProgressSyncService.startSession` now lazily flips any of
the same user's `IN_PROGRESS` sessions older than 6 hours to `ABANDONED` before creating a new
one. This is self-healing but not exhaustive: a student who never starts another session leaves
their last abandoned row `IN_PROGRESS` forever, and `getStudyActivitySummary`'s streak/heatmap
already ignore anything but `SUBMITTED`, so this has no correctness impact today — it's purely
data hygiene for future Admin analytics that might query `PracticeSession` more broadly (e.g. the
"Active this week" KPI in `docs/API-ENDPOINTS.md`'s Deferred table). Revisit with a real scheduled
sweep (or a query that treats stale `IN_PROGRESS` as `ABANDONED` at read time) if Admin ever needs
an accurate count of currently-abandoned sessions rather than just excluding them from student-
facing streak math.

- `apps/api/src/progress-sync/progress-sync.service.ts` — `startSession`'s lazy cleanup,
  `STALE_SESSION_HOURS`
- `apps/student/app/study-plan/session/page.tsx` — `completeCurrentSession`, the `pagehide`
  listener

## 25. [API] No UUID validation on `:id` route params is a codebase-wide pattern, not just the new session-complete route

While closing #24, `POST /student/practice/sessions/:id/complete` got a `ParseUUIDPipe` on its
`:id` param (a non-UUID value previously reached Prisma directly, which would throw a raw
validation error uncaught by any exception filter). The same gap exists elsewhere — e.g. Admin's
`revokeUserSessions` (`@Param('id') id: string`, no pipe) — and wasn't fixed there, since this
pass was scoped to the Study Streak feature. Worth a dedicated sweep adding `ParseUUIDPipe` (or
equivalent) to every `:id`-shaped route param across `apps/api/src`, rather than fixing them one
at a time as each gets touched.

- `apps/api/src/admin/admin.controller.ts` — `revokeUserSessions`, and any other bare
  `@Param('id') id: string` in the codebase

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

- **No editable exam-date field on `/profile`.** Onboarding is the only place a student can set
  or change `targetExamDate`/`goalLevel` today. Revisit once Profile has a real edit flow.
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

**The scoped `@topsprep/types` fix has since shipped:** `packages/types/package.json` now has
`"dev": "tsc -p tsconfig.build.json --watch"`, and `turbo.json` wires `api#dev` with
`"with": ["@topsprep/types#dev"]`. Only the general fix's `@topsprep/db` half remains open —
`packages/db/package.json` still has no `dev` script, so a clean checkout's `pnpm dev` still relies
on `dist/` existing as a side effect of a prior `typecheck`/`build`/pre-commit run, not on the `dev`
task itself.

- `turbo.json` — `api#dev`/`@topsprep/types#dev` done; no equivalent for `@topsprep/db` yet
- `packages/db/package.json` — has `build` but still no `dev` (watch) script
- `packages/types/package.json` — fixed, now has a `dev` watch script

---

Gaps found in a proactive sweep of the codebase (not tied to a specific ticket/commit) looking for
issues not already covered above — auth internals, backend module authorization/validation,
frontend session/identity handling, and CI/infra enforcement.

## 28. [AUTH] JWT revocation check fails **closed** on a Redis outage — the opposite of the rate limiter's documented fail-open behavior

`TokenRevocationService.isTokenRevoked`/`isUserSessionRevoked`
(`apps/api/src/auth/token-revocation.service.ts`) call `RedisService.exists`/`.get` with no
try/catch, and `RedisService` itself doesn't catch ioredis errors either. `JwtStrategy.validate`
(`apps/api/src/auth/strategies/jwt.strategy.ts`) awaits both directly, also uncaught. If Redis is
unreachable, every guarded request throws inside the Passport strategy; Nest's default filter turns
this into a 500, not a graceful 401 — a Redis outage locks every logged-in Student/Admin out of
every protected route site-wide. This is the opposite of `RedisRateLimiterService`/
`AccountLoginThrottleGuard` (item #1), which explicitly fail **open** on Redis errors. Fail-closed
may be the right call for auth specifically (vs. fail-open for rate limiting), but it's currently an
accident of missing error handling, not a documented/tested decision, and it makes Redis a hard
single point of failure for the entire authenticated surface — not just login/register.

- `apps/api/src/auth/token-revocation.service.ts` — `isTokenRevoked`, `isUserSessionRevoked`
- `apps/api/src/redis/redis.service.ts`
- `apps/api/src/auth/strategies/jwt.strategy.ts` — `validate()`

## 29. [AUTH] No check that `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` are distinct

`env.validation.ts` validates each secret's length (`@MinLength(32)`) independently but never
cross-checks they differ. `AuthService.issueSession`'s own comment states the refresh token "gets
its own secret so it can never be presented as a valid access token" — but nothing enforces that,
and confirmed by reading `issueSession`: both tokens are signed from the identical payload shape
(`{ sub, role, jti }`, no `type`/`aud` discriminator claim), so secret uniqueness is the _only_
thing keeping a refresh token from validating as an access token. A copy-paste `.env` mistake (both
vars accidentally set to the same value) would silently defeat this design with no startup error —
a stolen refresh token could then authenticate as a full access token against `JwtStrategy`, which
only checks signature + `jti` revocation, not a token-type claim.

- `apps/api/src/config/env.validation.ts` — `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
- `apps/api/src/auth/auth.service.ts` — `issueSession`
- `apps/api/src/auth/strategies/jwt.strategy.ts` — no token-type check as a second line of defense

## 30. [AUTH] `GoogleStrategy.validate` throws a plain `Error`, not an `HttpException`, on a missing email

`google.strategy.ts` calls `done(new Error('Google account has no email'))` when a Google profile
has no email (e.g. a Workspace account with a restricted email scope). Since this isn't an
`HttpException`, `@nestjs/passport`'s default `handleRequest` rethrows it as-is, and Nest's default
filter turns it into an opaque 500 instead of a meaningful 4xx. Same root pattern as #8 (Google
callback error handling) — worth fixing together, since both need a real error→response/redirect
mapping for the OAuth callback route rather than letting framework defaults produce an unhandled 500.

- `apps/api/src/auth/strategies/google.strategy.ts` — `validate()`

## 31. [API] No global exception filter — a body-supplied foreign key that doesn't exist leaks a raw Prisma error

`StartPracticeSessionDto.topicId` validates only that the value is UUID-_shaped_ (`@IsUUID()`),
never that the referenced `SyllabusTopic` row actually exists. `StudentController.startPracticeSession`
→ `StudentService.startPracticeSession` → `ProgressSyncService.startSession` passes it straight
into `prisma.practiceSession.create()` with no existence check or try/catch. `PracticeSession.topicId`
has an `onDelete: Restrict` FK to `SyllabusTopic`, so a well-formed-but-nonexistent `topicId` throws
Prisma's raw `P2003` foreign-key-violation error straight through to the client. Grepped the whole
`apps/api/src` tree for `ExceptionFilter`/`useGlobalFilters`/`PrismaClientKnownRequestError` — the
only hit is a local try/catch in `auth.service.ts` for the register endpoint's unique-email conflict.
There is no global exception filter normalizing Prisma errors codebase-wide, so `CLAUDE.md`'s "never
leak raw Prisma/DB errors to the client" convention is only honored ad-hoc, wherever a service author
remembered to catch it — not structurally guaranteed. Broader than the already-tracked #25 (missing
`ParseUUIDPipe` on route `:id` params): this is a syntactically-valid UUID in a request _body_
referencing a nonexistent row, which #25's fix wouldn't catch.

- `apps/api/src/student/dto/start-practice-session.dto.ts` — `topicId`
- `apps/api/src/progress-sync/progress-sync.service.ts` — `startSession`
- `apps/api/src/main.ts` or a new `apps/api/src/common/filters/` — missing global
  `PrismaClientExceptionFilter`-equivalent

## 32. [API] `run-code` (Judge0 proxy) has no per-account or cost-aware rate limit

`POST /student/practice/run-code` carries `@UseGuards(JwtAuthGuard, RolesGuard)` but no `@Throttle`,
so it falls back to `app.module.ts`'s global default (`{ ttl: 60_000, limit: 60 }`, IP-scoped). Each
call can fan out to up to 25 Judge0 submissions (`RunCodeDto.testCases`, `ArrayMaxSize(25)`), each
burning real CPU/memory on the self-hosted Judge0 sandbox pool. At the global cap that's up to 1,500
Judge0 submissions/minute from a single IP — no per-account dimension the way `/auth/login`/
`/auth/register` now have (item #1), and no throttle that accounts for this route's actual
per-request cost being far higher than a typical API call. Lower severity since this route is itself
a demo/stepping-stone pending real item-based submission, but it's the only route in the codebase
that triggers external-service compute per call and currently shares the same generic budget as
every other GET.

- `apps/api/src/student/student.controller.ts` — `runCode`
- `apps/api/src/execution/constants/execution.constant.ts` — per-submission resource limits, no
  per-user/session throttle

## 33. [FE] Sidebar header shows a hardcoded fake identity on nearly every authenticated page

`apps/student/app/dashboard/page.tsx`, `practice/page.tsx`, `study-plan/page.tsx`, and
`study-plan/session/page.tsx` all pass `user={{ name: 'John Dela Cruz', subtitle: 'BSCS 3-A',
initials: 'JD' }}` to `AppSidebar` — a hardcoded literal, not session data. `apps/admin/app/
content-bank/page.tsx`, `dashboard/page.tsx`, `profile/page.tsx`, `user-management/page.tsx`, and
`user-management/[userId]/page.tsx` all hardcode `'Prof. Ana Perez'`/`'AP'` the same way. Every real
signed-in student or admin sees a fabricated stranger's name and initials in the header on every
page except `/profile`, which is the _only_ page that correctly derives `fullName`/`initials` from
`getSessionIdentity()` (confirmed: `apps/student/app/profile/page.tsx` imports and calls
`getSessionIdentity()` from `@topsprep/ui/session` and builds `fullName`/`initials` from it).
Same category as the already-fixed Zen Mode ribbon (#11) — a hardcoded value masquerading as
real per-user data, just far more visible since it's in the header of nearly every screen.

- `apps/student/app/dashboard/page.tsx`, `practice/page.tsx`, `study-plan/page.tsx`,
  `study-plan/session/page.tsx` — hardcoded `user` prop on `AppSidebar`
- `apps/admin/app/content-bank/page.tsx`, `dashboard/page.tsx`, `profile/page.tsx`,
  `user-management/page.tsx`, `user-management/[userId]/page.tsx` — same
- `apps/student/app/profile/page.tsx` — the one page already doing this correctly via
  `getSessionIdentity()`, usable as the fix pattern

## 34. [FE] No recovery path when the access token expires — a permanent, silent error state instead of a re-login prompt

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

- `apps/student/proxy.ts`, `apps/admin/proxy.ts` — cookie-based guard, unaware of JWT expiry
- `packages/ui/src/lib/auth-token.ts` — token storage, no expiry-aware helper
- `apps/student/app/dashboard/page.tsx` and other pages' fetch-error handling — no 401-specific path

## 35. [FE] No double-submit guard on sign-in/sign-up forms — can self-trigger the new per-account rate limit

`apps/student/app/page.tsx`'s `handleSignIn`/`handleSignUp` pass no submitting/pending state to
`SignInScreen`, and `packages/ui/src/components/auth/SignInForm.tsx`'s submit button has no
`disabled` binding anywhere in the chain — no `isSubmitting`/`disabled`/`loading` state exists
between the form and the API call. A user double-clicking, or repeatedly hitting Enter on a slow
connection, fires concurrent `login()`/`register()` calls. Combined with the newly-shipped
per-account throttle (#1 — 5 requests/15 min via `AccountLoginThrottleGuard`), a few impatient
clicks during a slow network response can lock a legitimate user out of their own account for 15
minutes — the rate limiter working exactly as designed, but tripped by the frontend's own missing
guard rather than by abuse.

- `apps/student/app/page.tsx` — `handleSignIn`, `handleSignUp`
- `packages/ui/src/components/auth/SignInForm.tsx` — submit button, no `disabled`/pending state

## 36. [SETUP] CI pipeline never runs the test suite — lint/typecheck/build/format only

`.github/workflows/ci.yml` runs `pnpm turbo run lint typecheck build` plus `pnpm format:check` on
every PR into `main` and every push to `main` — `pnpm test` (the `test` turbo task, which exists and
depends on `^build`/`generate` per `turbo.json`) is never invoked. `.husky/pre-commit` runs only
`lint-staged` and `turbo run typecheck --filter="[HEAD]"` — also no test run. Real test suites exist
(e.g. `apps/api/test/auth.e2e-spec.ts`, `account-login-throttle.guard.spec.ts`) but nothing in the
merge path executes them: a PR that breaks the Google OAuth e2e test or an auth guard unit test can
merge to `main` with a fully green CI. Test enforcement today is effectively "whoever's terminal
happens to have run `pnpm test` recently," not a gate.

- `.github/workflows/ci.yml` — missing a `pnpm turbo run test` (or equivalent) step
- `.husky/pre-commit` — pre-commit also skips tests, by design (fast local hook), so CI is the only
  place this could realistically be enforced

## 37. [API] `explain-item`/`run-code` trust client-supplied item content instead of resolving `itemId` server-side

`ExplainItemDto` takes `itemId`, `itemType`, `question`, `correctAnswer?`, `studentAnswer` straight
from the request body — `StudentService.explainItem` passes it through unchanged to
`AiGatewayService.explainItem`, and `content-bank/` has no `itemId`-lookup logic at all yet
(grepped: zero hits for `itemId` under `apps/api/src/content-bank/`). `itemId` is accepted but never
used to look anything up, so a client can currently ask the AI Gateway to "explain" arbitrary
unrelated text rather than a real item's content — the same client-supplied-content gap
`RunCodeDto`/`runCode` already had (arbitrary source against arbitrary client-supplied test cases,
not an item's real hidden test cases). Flagged during PR #20 review
(github.com/rrraine/topsprep/pull/20#issuecomment-5665471795) and addressed in `2aca8ec`, which fixed
the other 4 findings from that review (rate limiting, key-in-URL logging, a timeout-specific test,
and documenting both routes) but correctly left this one as an explicit documented limitation rather
than a partial/fake fix — there's no real seeded Content Bank item yet to resolve `itemId` against.

Not implementing now — blocked on Content Bank having real seeded items (item #20 has the same root
blocker: `packages/db/src/seed.ts` seeds no real content yet). Fix once Content Bank ships real data:
trim `ExplainItemDto` to `itemId` + `studentAnswer`, and have `StudentService` resolve the real
item's `question`/`correctAnswer` server-side from `content-bank/` before calling the AI Gateway,
same shape as `run-code`'s eventual fix (load hidden test cases by item id instead of trusting the
client's).

- `apps/api/src/student/dto/explain-item.dto.ts` — `itemId`, `question`, `correctAnswer` currently
  client-supplied and unvalidated against any real item
- `apps/api/src/student/student.service.ts` — `explainItem`, `runCode`
- `apps/api/src/student/student.controller.ts` — `explainItem`, `runCode` route comments
- `docs/API-ENDPOINTS.md` — "Demo/stepping-stone routes — client-supplied item content" section

## 38. [API] Diagnostic response grading (`isCorrect`) is client-supplied, not server-graded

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

## 39. [DASHBOARD] Student dashboard's `competencyProfile` (M1–M4) still isn't wired to real `MasteryEstimate` data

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

- `apps/api/src/student/student.service.ts` — `getDashboardOverview`'s `competencyProfile` literal
- `packages/types/src/interfaces/student-dashboard.interface.ts` — `TopcitModuleCode`,
  `StudentDashboardCompetencyProfile`
- `packages/db/src/seed.ts` — `CompetencyDomain`/`SyllabusTopic` seeding
- `docs/DATA-MODEL.md` — D3 (deferred)
