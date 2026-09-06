# API Endpoints — Student & Admin Dashboards

Finalized contract for the endpoints backing the Student dashboard and the Admin dashboard
(overview, Content Bank list, User Management list). Written 2026-09-03 against schema Phase 1
(`User`, `CompetencyDomain`, `SyllabusTopic`, `PracticeItem`, `ItemDraft`, `ItemExplanation` —
see `docs/DATA-MODEL.md`). Four endpoints are implemented against that schema; everything else a
full dashboard eventually needs is listed under "Deferred" with the exact blocking decision, so
scope doesn't quietly drift into an assumption.

## Auth model

Every endpoint below except `GET /*/status` requires:

```
Authorization: Bearer <accessToken>
```

Enforced by `JwtAuthGuard` (verifies the token against `JWT_ACCESS_SECRET`, the same secret
`AuthService.issueSession` signs with) plus `RolesGuard` + `@Roles('ADMIN' | 'STUDENT')`
(`apps/api/src/auth/guards/`, `apps/api/src/auth/decorators/`). A missing/expired/invalid token
is a 401; a valid token for the wrong role is a 403. This is new infrastructure — before this
work, no route anywhere in `apps/api` verified a JWT at all (`JwtService` was only ever used to
_sign_ tokens in `AuthService`, never to verify one on a protected route).

**Frontend wiring (done):** `apps/admin/app/page.tsx` and `apps/student/app/page.tsx` now call the
real `POST /auth/login` (and, on the Student app, `POST /auth/register`) instead of the old
frontend-only demo credential check, and store the returned `accessToken` via
`@topsprep/ui/auth-token` (`sessionStorage`, dependency-free — see that file's doc comment for why
not `localStorage`). All three Admin `fetch` wrappers (`apps/admin/lib/dashboard-api.ts`,
`content-bank-api.ts`, `user-management-api.ts`) attach it via that module's `authHeader()`. The
route-guard cookie (`@topsprep/ui/session`, read by each app's `proxy.ts`) is unchanged in
mechanism but now set from the real role the backend returns, not a hardcoded demo credential
check — `resolveRoleFromCredentials`/`DEMO_ADMIN_CREDENTIALS` were deleted as dead code once
nothing called them anymore.

**Fixed:** a failed login/registration (wrong password, duplicate email, weak password) now shows
a user-facing message on the form itself, not just a `console.error`. `SignInForm`/`SignUpForm`
(`packages/ui`) each take an `errorMessage` prop rendered above their submit button;
`SignInScreen` threads it through as `signInError`/`signUpError`. Each app's `lib/auth-api.ts`
throws a typed `AuthApiError` (carries the HTTP status) instead of a bare `Error`, so
`apps/{admin,student}/app/page.tsx` can map status codes to copy (401 → invalid credentials,
409 → duplicate email, 400 on sign-up → password complexity) without parsing the error string.

**Still a gap:** nothing signs the token out on 401/expiry yet — no sign-out action exists in the
UI to hook that into.

## Admin Dashboard

Owning route layer: `AdminController` (`apps/api/src/admin/admin.controller.ts`). Internal modules
called: `AuthService` (`users` table), `ContentBankService` (`practice_items`/`item_drafts`).

### `GET /admin/dashboard/overview`

Returns `AdminDashboardOverview` (`packages/types/src/interfaces/admin-dashboard.interface.ts`).

| Field                                                                                | Source                                                                                                     | Notes                                                        |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `kpis[total-users]`                                                                  | `User.count({role: STUDENT})`                                                                              |                                                              |
| `kpis[total-questions]`                                                              | `PracticeItem.count()`                                                                                     |                                                              |
| `kpis[awaiting-review]`                                                              | `ItemDraft.count({status: PENDING})`                                                                       |                                                              |
| `kpis[active-this-week]`                                                             | **omitted**                                                                                                | Needs `PracticeSession` — not shipped (DATA-MODEL.md D4)     |
| `userGrowth`                                                                         | `User.createdAt` bucketed by trailing 6 months                                                             | Real data — registration timestamps exist today              |
| `weeklySessions`                                                                     | **empty array**                                                                                            | Needs `PracticeSession` — not shipped (D4)                   |
| `contentDistribution`                                                                | `SyllabusTopic` × published `PracticeItem` count, topics with 0 items dropped                              | Real data                                                    |
| `recentActivity`                                                                     | Merge of 5 most-recent registrations + 5 most-recent `ItemDraft` submit/review events, sorted, capped at 8 | Real data                                                    |
| `quickStats[content-published]`                                                      | `PracticeItem.count()`                                                                                     |                                                              |
| `quickStats[mock-exam-questions, avg-study-sessions-per-user, active-roadmap-users]` | **omitted**                                                                                                | No item/mock-exam split, no sessions, no `Roadmap` table yet |

An omitted `kpis`/`quickStats` id is not an oversight — the frontend already renders a per-id
empty state for exactly this case (`mergeAdminDashboardKpis`/`mergeAdminDashboardQuickStats` in
`apps/admin/lib/dashboard-api.ts`), so omission is the correct signal, not a fabricated `0`.

### `GET /admin/content-bank/items`

Query: `page` (default 1), `pageSize` (default 20, max 100), `topic`, `type`
(`multiple-choice|coding|short-answer|diagramming`), `difficulty` (`easy|medium|hard`), `status`
(`published|draft|under-review`) — all optional, matching `CONTENT_BANK_FILTER_GROUPS`
(`apps/admin/app/constants/content-bank.constant.ts`).

Returns `ContentBankListResponse`. Merges two tables per D1 (`practice_items` = published,
`item_drafts` = review-queue) into one row shape:

- `status: 'published'` ← every `PracticeItem` row
- `status: 'under-review'` ← `ItemDraft` where `status = PENDING`
- `status: 'draft'` ← `ItemDraft` where `status = REJECTED`
- `ItemDraft` rows with `status = APPROVED` are excluded — already promoted and represented as a
  `PracticeItem` row (via `PracticeItem.draftId`); including both would double-list.

**Known gaps, not papered over:**

- `type: 'short-answer'` has no schema equivalent (`ItemType` is `MCQ | CODING | DIAGRAM` only) —
  requesting it returns an empty page rather than erroring or silently matching something else.
- `difficulty` is a bucketed guess (`1–2→easy`, `3→medium`, `4–5→hard`) over the bare 1–5 integer
  — tier naming is deferred (DATA-MODEL.md A2); revisit the bucketing once A2 resolves.
- `question` (display text) is read from `payload.question ?? .prompt ?? .stem ?? .title` — there
  is no formal payload schema per item type yet, so this is a defensive guess, not a contract.
  Needs a real answer once item-authoring defines typed payloads per `ItemType`.
- `topic` filters by exact `SyllabusTopic.name` match. The filter's placeholder option values
  (`CONTENT_BANK_FILTER_GROUPS`) won't match anything until real topics are seeded with the same
  names — no topics are seeded yet (`packages/db/src/seed.ts` only seeds the two domains). Fix
  (deferred until topics are seeded, see `docs/TO-RESOLVE.md` #20): expose the existing
  topic-listing query in `ContentBankService` (currently only called internally, by
  `AdminService.getDashboardOverview` for the Content Distribution chart) as a real
  `GET /admin/content-bank/topics` route, and have the Admin frontend's filter dropdown fetch its
  `topic` options from that endpoint instead of the hardcoded list in `content-bank.constant.ts` —
  so the value sent can never drift from a real `SyllabusTopic.name`.
- Merge-and-paginate happens in application code (fetch up to 1000 rows per table, merge-sort,
  slice) rather than one cross-table SQL query — correct at this project's pilot scale (NFR
  target: ≥600 items), not built to scale past it.

### `GET /admin/users`

Query: `page` (default 1), `pageSize` (default 20, max 100), `search` (email substring, optional).

Returns `UserManagementListResponse`, scoped to `role = STUDENT` only (this is student account
management, not a general user list — Admin accounts are never listed). Several `UserManagementRow`
fields don't exist on `User` yet and fall back to placeholders rather than fabricated values:

| Field                 | Value               | Why                                                              |
| --------------------- | ------------------- | ---------------------------------------------------------------- |
| `name`                | `= email`           | No display-name column on `User`                                 |
| `program` / `year`    | `''`                | Not modeled on `User`                                            |
| `level`               | `null`              | Needs `MasteryEstimate` aggregated to a tier — table not shipped |
| `isRecentlyActive`    | `false`             | No last-active tracking — needs `PracticeSession`                |
| `lastActiveLabel`     | `'Not tracked yet'` | Same                                                             |
| `stats.activeLast48h` | `0`                 | Same                                                             |

The `level` filter group (`USER_MANAGEMENT_FILTER_GROUPS`, Level 1–6) is not implemented
server-side — every row's `level` is always `null`, so a level filter would only ever return
empty. Add it once `MasteryEstimate` and a level-tier mapping (A2/D2 follow-through) exist.

## Student Dashboard

Owning route layer: `StudentController` (`apps/api/src/student/student.controller.ts`).

### `GET /student/dashboard/overview`

Returns `StudentDashboardOverview` (`packages/types/src/interfaces/student-dashboard.interface.ts`)
— the `goal`/`mission`/`weeklyProgress`/`countdown`/`streak`/`competencyProfile` widget shape the
Student Home UI (`WelcomeGoalCard`, `TodaysMissionCard`, `WeeklyProgressCard`, `TopcitCountdownCard`,
`StreakHeatmapCard`, `TopcitProfileCard`) already renders against, per the merge reconciliation in
`docs/TO-RESOLVE.md` #17. An earlier version of this doc described a different `user`/`domains`/
`topics`/`roadmapAvailable`/`knowledgeMapAvailable` shape from this branch's own last commit — that
shape lost the reconciliation and was never shipped; `AuthService.findSafeUserById`, written to
back it, is now dead code (`docs/TO-RESOLVE.md` #18).

`StudentService.getDashboardOverview` currently returns the all-empty/zero stub every field
already defines as its honest empty state (mirrors `EMPTY_STUDENT_DASHBOARD_OVERVIEW` in
`apps/student/lib/dashboard-api.ts`), since none of `goal`/`mission`/`weeklyProgress`/`streak`/
`competencyProfile` are derivable without the `MasteryEstimate`/`PracticeSession`/`Roadmap` tables
(DATA-MODEL.md D3/D4), which Phase 1 hasn't shipped:

| Field               | Value                                                               |
| ------------------- | ------------------------------------------------------------------- |
| `daysUntilExam`     | `null`                                                              |
| `goal`              | `levelLabel: null`, points/progress all `0`                         |
| `mission`           | `moduleLabel`/`description`/`reasonText: null`, counts `0`          |
| `weeklyProgress`    | `accuracyPercent: null`, counts `0`, all 7 `days` inactive          |
| `countdown`         | `examDateLabel`/`goalLevelLabel: null`, `days`/`hours`/`minutes: 0` |
| `streak`            | `hasData: false`, all-zero heatmap                                  |
| `competencyProfile` | All 4 modules `percent: null`, `status: 'none'`                     |

Real data for any of these fields is a schema change first — see "Deferred" below for what
unblocks each.

## Deferred — not endpoints yet, and why

Each of these is a real Student dashboard need (per `apps/student/app/dashboard/page.tsx`'s own
comment: "Study Roadmap, Knowledge Map, and review modes") that has no backing table yet. Listed
so a future ticket doesn't have to rediscover the blocker.

| Feature                                                      | Blocked on                                | DATA-MODEL.md ref                              |
| ------------------------------------------------------------ | ----------------------------------------- | ---------------------------------------------- |
| Study Roadmap widget                                         | `Roadmap` / `RoadmapEntry` tables         | D4 (session shape), not yet migrated           |
| Knowledge Map / Study Profile Radar                          | `MasteryEstimate` table                   | D2 resolved, schema not shipped (Phase 1 note) |
| Session History Log                                          | `PracticeSession` / `ItemResponse` tables | D4                                             |
| Review-mode entry points (Study Area/Zen/Mock Exam)          | Same — needs a session to start           | D4                                             |
| Mock Exam report                                             | `MockExamReport`, plus the above          | D4, A3                                         |
| "Active This Week" / weekly-sessions KPIs (Admin)            | `PracticeSession`                         | D4                                             |
| "Avg Study Sessions/User", "Users w/ Active Roadmap" (Admin) | `PracticeSession`, `Roadmap`              | D4                                             |
| `level` filter on User Management (Admin)                    | `MasteryEstimate` + a level-tier mapping  | D2 (shipped shape), A2 (tier names, deferred)  |

Building any of these is a schema change first (a new migration under Content Bank/Progress
Sync/Roadmap ownership per `docs/DATA-MODEL.md` Part 4), not something to approximate against the
current tables.

## Files touched

- `apps/api/src/auth/` — `strategies/jwt.strategy.ts`, `guards/jwt-auth.guard.ts`,
  `guards/roles.guard.ts`, `decorators/roles.decorator.ts`, `decorators/current-user.decorator.ts`,
  `interfaces/authenticated-user.interface.ts` (new); `auth.module.ts`, `auth.service.ts`,
  `index.ts` (extended)
- `apps/api/src/content-bank/content-bank.service.ts`, `index.ts` — domain/topic/item queries
- `apps/api/src/admin/` — `admin.controller.ts`, `admin.service.ts` (rewritten);
  `dto/list-content-bank-items.dto.ts`, `dto/list-users.dto.ts` (new)
- `apps/api/src/student/` — `student.controller.ts`, `student.service.ts` (rewritten)
- `packages/types/src/interfaces/student-dashboard.interface.ts` (new), `index.ts` (extended)
- `apps/api/package.json` — added `passport-jwt` / `@types/passport-jwt`
- `packages/ui/src/lib/auth-token.ts` (new, exported as `@topsprep/ui/auth-token`);
  `session.ts` — dropped the now-dead `resolveRoleFromCredentials`/`DEMO_ADMIN_CREDENTIALS`
- `apps/admin/app/page.tsx`, `apps/student/app/page.tsx` — real `/auth/login`(`/register`) calls
- `apps/admin/lib/auth-api.ts`, `apps/student/lib/auth-api.ts` (new)
- `apps/admin/lib/dashboard-api.ts`, `content-bank-api.ts`, `user-management-api.ts` — attach
  `Authorization` header
