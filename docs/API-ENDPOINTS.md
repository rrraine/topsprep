# API Endpoints — Student & Admin Dashboards

Finalized contract for the endpoints backing the Student dashboard and the Admin dashboard
(overview, Content Bank list, User Management list). Written 2026-09-03 against schema Phase 1
(`User`, `CompetencyDomain`, `SyllabusTopic`, `PracticeItem`, `ItemDraft`, `ItemExplanation`),
updated 2026-09-07 for schema Phase 2 (`PracticeSession`, DATA-MODEL.md D4 resolved — see
"Study Streak" under Student Dashboard). Seven endpoints are implemented against that schema;
everything else a full dashboard eventually needs is listed under "Deferred" with the exact
blocking decision, so scope doesn't quietly drift into an assumption.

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

| Field                                    | Source                                                                                                     | Notes                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `summary.students.total`                 | `User.count({role: STUDENT})`                                                                              |                                                             |
| `summary.students.activeThisWeek`        | Distinct students with a `PracticeSession` started this study week                                         | `ProgressSyncService.getPlatformActivity`                   |
| `summary.students.withRoadmap`           | Distinct students with an answer-backed `MasteryEstimate`                                                  | The roadmap is computed from these on read                  |
| `summary.questionBank.published`         | `PracticeItem.count()`                                                                                     |                                                             |
| `summary.questionBank.mockExamPool`      | Same as `published`                                                                                        | Every published item is eligible for Mock Exam papers today |
| `summary.questionBank.mockExamsThisWeek` | Submitted `MOCK_EXAM` sessions this study week                                                             |                                                             |
| `summary.review.pending`                 | `ItemDraft.count({status: PENDING})`                                                                       |                                                             |
| `summary.avgSessionsPerStudent`          | Submitted sessions ÷ registered students, one decimal                                                      |                                                             |
| `userGrowth`                             | `User.createdAt` bucketed by trailing 6 months                                                             |                                                             |
| `weeklySessions`                         | Sessions started per day, Mon–Sun of the study week                                                        |                                                             |
| `contentDistribution`                    | `SyllabusTopic` × published `PracticeItem` count, topics with 0 items dropped                              |                                                             |
| `recentActivity`                         | Merge of 5 most-recent registrations + 5 most-recent `ItemDraft` submit/review events, sorted, capped at 8 |                                                             |
| `studentMastery`                         | Answer-backed `MasteryEstimate`s of Student accounts, banded per topic and per module (Area)               | `ProgressSyncService.getCohortMastery`, see below           |

`studentMastery` is the cohort-wide strengths and weaknesses view. Each estimate is labelled Weak
(< 55%), Building (55–74%) or Strong (≥ 75%) via `MASTERY_BAND_THRESHOLDS` in `@topsprep/types`.
A topic's split counts each student's estimate on that topic; a module's split counts each student
once, by the average of their estimates across the module's topics. Every module and topic is
always returned in syllabus order. `bands` stays `null` until `MIN_STUDENTS_FOR_COHORT_STATS` (5)
students are behind it, so a small group's numbers can't point back to one student. Aggregate
only: no student names or per-student values are returned. Each topic also carries its Content
Bank `itemCount`, so a weak topic with few questions stands out.

### `GET /admin/content-bank/items`

Query: `page` (default 1), `pageSize` (default 20, max 100), `topic`, `type`
(`multiple-choice|short-answer|description|coding|diagramming`), `difficulty` (`easy|medium|hard`), `status`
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

- `difficulty` is a bucketed guess (`1–2→easy`, `3→medium`, `4–5→hard`) over the bare 1–5 integer
  — tier naming is deferred (DATA-MODEL.md A2); revisit the bucketing once A2 resolves.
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

### Content Bank actions: view, status, delete, import

All `ADMIN`-only, on `AdminController`, served by `AdminContentBankService`
(`apps/api/src/admin/admin-content-bank.service.ts`), which calls `ContentBankService`.

| Route                                        | Body                                              | Returns                                                                                                                               |
| -------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /admin/content-bank/items`             | `CreateContentBankItemInput`                      | 201, empty                                                                                                                            |
| `POST /admin/content-bank/items/import`      | `{ items: CreateContentBankItemInput[] }` (1–500) | 201 `{ created, failed: { row, message }[] }` (rows saved one by one)                                                                 |
| `GET /admin/content-bank/items/:id`          |                                                   | `ContentBankItemDetail`: every answer key, `allowedStatuses`, `statusNote`, `deleteBlockedReason`; 404 if missing                     |
| `PUT /admin/content-bank/items/:id`          | `CreateContentBankItemInput` (`status` ignored)   | 204; edits a **published** question in place (`ADMIN` and `ADMIN_REVIEWER`); 409 for a draft or a type change on an answered question |
| `PATCH /admin/content-bank/items/:id/status` | `{ status }`                                      | `{ id, status }`; `id` is new after an approval (see below)                                                                           |
| `DELETE /admin/content-bank/items/:id`       |                                                   | 204; 409 with the reason if it can't be deleted; 404 if missing                                                                       |

**Status moves** (`content-bank/content-bank-rules.util.ts`, `statusMovesFor`):

- Draft ↔ Under review: any admin, any time (only `ItemDraft.status` changes).
- Under review → Published is an **approval**, by an admin other than the submitter (403
  otherwise, matching the `reviewer_id ≠ submitted_by_id` DB check). In one transaction the draft
  becomes `APPROVED` with this admin as reviewer and is copied into a new `PracticeItem`
  (`draftId` links back), so the response carries the live item's new `id`. AI drafts therefore
  only go live through a second admin (design rule #3).
- Draft → Published directly: 400. Published → anything: 409 (students may have answered it).

**Delete:** drafts can always be deleted. A published item only while no `ItemResponse` or
`MockExamItem` references it (both FKs are `Restrict`), otherwise 409 with the reason.

**Notifications:** every successful add, import, status change and delete pushes one
`QUESTION_BANK_ACTIVITY` notification to every other admin (not the one who made it), naming who
did it and quoting the question (`admin/question-bank-notice.util.ts`). An import is one
notification for the whole file. Pushing is best-effort: a failure is logged, never returned.

### `GET /admin/profile` / `PATCH /admin/profile` — the Admin's own Profile page

`@Roles('ADMIN')`, always the caller's own record (`user.id` from the JWT — no id parameter).

`GET` returns `AdminProfileOverview`. Real: `account.firstName`/`lastName` (`''` when unset),
`fullName` (the two joined, for display), `email`, `role`, `avatarInitials`,
`accountDetails.memberSince`. Empty, not fabricated — no column or table backs them yet: `department`, `accountDetails.lastLogin`,
`security.twoFactorEnabled` (`false`), `security.activeSessions` (`[]`),
`notificationPreferences` (`[]`).

`PATCH` body `UpdateAdminProfileDto` (`firstName`/`lastName`/`email`, each optional), 204. Same
write and 409-on-taken-email as `PATCH /auth/profile`; names are trimmed.

**Password change** isn't an admin route: the Admin client calls the shared
`POST /auth/change-password`, which revokes every older token and returns a new session — the
client must store the returned `accessToken`. Both apps call it through the shared
`changePassword` (`@topsprep/ui/password-change`), which does that and maps each failure to its
own message. Status contract: **401 only means the session expired** (the client signs out); a
wrong current password is a **400** "Current password is incorrect" — not a 401, so it never
looks like an expired session; a Google-only account and a weak `newPassword` are also 400s, told
apart by message; 429 is the per-IP throttle (5 per 15 min). Still unbuilt: `PATCH /admin/profile/security` (2FA),
`DELETE /admin/profile/sessions/:id`, `PATCH /admin/profile/notifications` — the Admin Profile
page disables those controls ("Coming soon") until they exist; see docs/TO-RESOLVE.md #40.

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

### `POST /admin/users` — Add User modal

`@Roles('ADMIN')`, body `CreateUserDto` (mirrors `CreateUserInput`), 201, no body. Creates a
`STUDENT` or `ADMIN` account (`role: 'student' | 'admin'`) through `AuthService.createAccount` —
the same bcrypt hashing, password rules (`RegisterDto`'s length + upper/lower/digit), and
409-on-taken-email as `POST /auth/register`. Unlike registration it issues **no session**: the
Admin stays signed in as themselves, and the new user signs in with the password they were given.
Taking `role` from the body is safe only because the route is Admin-only — self-registration
still never accepts one. Names and email are trimmed. `studentId`/`yearLevel`/`program` are
validated but not stored (no columns — docs/TO-RESOLVE.md #14). A new Admin won't appear in
`GET /admin/users`, which lists students only.

### `GET /admin/users/:id` — Single User Profile

`@Roles('ADMIN')`, `:id` is a UUID. Returns `UserProfileDetail` for a `STUDENT` account (404 for
an unknown id or an Admin account). Served by `AdminUserProfileService`.

Students agree to this view at sign-up (the Student app's `/terms` page — PREPCIT-SRS.md
Security NFR); nothing is stored per student.

`domainScores`/`strengths`/`focusAreas` come from the Study Profile Radar (subject
mastery percent vs. the student's own goal target); `stats.preTestScore`/`currentScore` are the
mean baseline/current subject mastery (0–100); `scoreTrajectory`/`scoreHistory` are Mock Exam
projected scores (0–1000); `roadmapProgress` is the Study Plan's per-module questions completed;
weekly figures bucket completed sessions by study week (Mon–Sun, Asia/Manila) numbered from the
enrollment week. `header.studentId`/`program`/`year` stay `''` and `level` stays `null` (not
modeled on `User`); `status` is always `'active'` (no suspension column yet).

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

`StudentService.getDashboardOverview` returns real data for `streak` (see "Study Streak" below),
`daysUntilExam`/`countdown`, and `goal.levelLabel` (see "TOPCIT Countdown" below) now — the rest
stays the all-empty/zero stub it already defines as its honest empty state (mirrors
`EMPTY_STUDENT_DASHBOARD_OVERVIEW` in `apps/student/lib/dashboard-api.ts`), since `mission` and
the rest of `goal`/`weeklyProgress`/`competencyProfile` aren't derivable without the
`MasteryEstimate`/`Roadmap` tables, which remain unshipped:

| Field               | Value                                                                     |
| ------------------- | ------------------------------------------------------------------------- |
| `daysUntilExam`     | Real — see "TOPCIT Countdown" below                                       |
| `goal`              | `levelLabel` real (see "TOPCIT Countdown" below), points/progress all `0` |
| `mission`           | `moduleLabel`/`description`/`reasonText: null`, counts `0`                |
| `weeklyProgress`    | `accuracyPercent: null`, counts `0`, all 7 `days` inactive                |
| `countdown`         | Real — see "TOPCIT Countdown" below                                       |
| `streak`            | Real — see "Study Streak" below                                           |
| `competencyProfile` | All 4 modules `percent: null`, `status: 'none'`                           |

Real data for the remaining fields is a schema change first — see "Deferred" below for what
unblocks each.

### TOPCIT Countdown (`countdown`, `daysUntilExam`, `goal.levelLabel`)

`User` gained two nullable columns (migration `20260907140106_add_target_exam_date_and_goal_level`):
`targetExamDate` (`@db.Date`, onboarding step 1) and `goalLevel` (`smallint` 1–5, CHECK-constrained,
onboarding step 2). Both are `null` until the student completes onboarding or edits them later.

`apps/api/src/student/exam-countdown.util.ts`'s `toExamCountdown` derives the card from these two
columns: the exam is treated as starting at 00:00 in `STUDY_DAY_TIME_ZONE` (Asia/Manila, the same
constant Study Streak uses for calendar-day bucketing) — TOPCIT's real sitting time isn't modeled
anywhere. `daysUntilExam` is derived from the same countdown (`daysUntilExamFrom`) so the two
fields can never disagree. A date already in the past clamps to all-zero rather than going
negative. `goalLevelLabel`/`goal.levelLabel` both come from the shared
`TOPCIT_GOAL_LEVEL_LABELS` map in `@topsprep/types`, so onboarding's goal-level picker and the
dashboard can never drift on wording.

Write side: `PATCH /student/profile/exam-goal`, `@Roles('STUDENT')`, body
`{ targetExamDate?: string | null, goalLevel?: number }`, `204`. Both fields are independently
optional — an omitted field leaves the existing value untouched; `targetExamDate: null` explicitly
records "haven't decided yet" (the onboarding wizard's "I haven't decided yet" option). Owned by
`AuthService.updateStudentExamGoal` (writes `users`), called from `StudentService.updateExamGoal`
(validates the date isn't in the past or more than 5 years out).

`apps/student/app/onboarding/page.tsx` calls this (via `lib/onboarding-api.ts`'s `saveExamGoal`)
best-effort when the wizard completes — a failed save doesn't block the exit route, it just means
the countdown stays empty until the student revisits onboarding. The dashboard ticks the snapshot
down locally between refetches via `lib/hooks/use-exam-countdown.ts`, so `hours`/`minutes` don't
go stale between polls.

Deferred, not built here: an editable exam-date field on `/profile` (today only onboarding can set
it), and a real `ExamSchedule` table for admin-managed official sittings with "Registration Open"
status — `DEFAULT_EXAM_DATE_OPTIONS` (`packages/ui/src/constants/onboarding.constant.ts`) is still
a static, hand-maintained list.

### Study Streak (`streak`, and `GET /student/profile/overview`'s `stats`)

`docs/DATA-MODEL.md` D4 (one `PracticeSession` table vs. one per mode) is resolved — option A,
one table, migration `20260907110931_practice_sessions`. `ProgressSyncService.getStudyActivitySummary`
computes the streak from it (a calendar day counts if the student completed, i.e.
`status: SUBMITTED`, at least one session that day — starting one isn't enough) and backs both:

- `StudentDashboardOverview.streak` (`currentStreakDays`/`activeDaysThisWeek`/`heatmap`/`hasData`)
- `StudentProfileOverview.stats.studyStreakDays` / `.sessionCount`

Calendar-day bucketing uses a fixed `Asia/Manila` timezone constant (the pilot audience), not the
API server's local `TZ` — see `apps/api/src/progress-sync/study-day.util.ts`.

The write side — two new routes, both `@Roles('STUDENT')`:

| Route                                          | Body                                      | Returns             |
| ---------------------------------------------- | ----------------------------------------- | ------------------- |
| `POST /student/practice/sessions`              | `{ mode: SessionMode, topicId?: string }` | `{ id, startedAt }` |
| `POST /student/practice/sessions/:id/complete` | —                                         | `204`               |

Only `apps/student/app/study-plan/session/page.tsx` (Study Area) calls these so far — it starts a
session on mount and completes it on "Exit Session", best-effort (a failed call never blocks
navigation). Zen Mode, Mock Exam, and Diagnostic still route to `/practice/coming-soon` and record
nothing.

### Demo/stepping-stone route — client-supplied item content

One more `@Roles('STUDENT')` route exists, explicitly **not** the finalized contract — it trusts
item content the client sends instead of resolving it from `content-bank/` by id, because there's
no real seeded Content Bank yet (frontend-only placeholders). Don't treat it as safe against a
client sending arbitrary/unrelated content until the Content Bank blocker below clears.

| Route                             | Body                                            | Returns                                    | Blocked on                                |
| --------------------------------- | ----------------------------------------------- | ------------------------------------------ | ----------------------------------------- |
| `POST /student/practice/run-code` | `{ language, sourceCode, testCases, context? }` | `CodeExecutionResult \| MockExamRunResult` | Content Bank — hidden test cases per item |

`run-code` executes arbitrary client-supplied source against client-supplied test cases (Judge0,
via `execution/`) rather than an item's real hidden test cases.

The sibling demo route, `POST /student/practice/explain-item` (a live, billed per-item AI
explanation call), was dropped — every real item now gets its explanation from an authoring-time
`Question.aiExplanationText` instead, and the route had been orphaned (zero frontend callers) ever
since (see TO-RESOLVE #43, resolved by deletion). `roadmap/`'s "why this topic" line was dropped
too — it was a plain numbers-only template already, so an AI call added phrasing variety, never
substance (see the Study Roadmap section below). The AI Gateway's only live caller now is
`gradeWithRubric` (Description/Critical Thinking grading, `content-bank/`) — the one genuinely
free-text judgement call left; everything else in the app is deterministic.

### `GET /student/study-plan/overview` — AI-Guided Study Roadmap (UC-4.1)

Returns `StudyPlanOverview` (the shape `apps/student/lib/study-plan-api.ts` already parses).
**Computed on read, not stored** — no `Roadmap`/`RoadmapEntry` table: the ranking is a pure
function of `MasteryEstimate` + the student's `goalLevel` (`roadmap/roadmap-ranking.util.ts`), so
"re-rank after every session" is automatic. Order: up to 3 `priority` topics (practiced topics
furthest below the goal's target mastery, then unpracticed topics in syllabus order; never a topic
with no published items), then `developing`, `not-started`, `strong`. Target mastery by goal level:
1→50%, 2→60%, 3→70% (also the default), 4→80%, 5→90% — assumed values, to recalibrate from pilot
data. Only Topics under Areas `M1`–`M4` are listed.

`priority.reasonText` (`roadmap.service.ts`'s `templateReason`) is a deterministic template —
`"Recommended because your estimated mastery here is X%, below the Y% your goal calls for"` — not
an AI call. It was AI-generated and Redis-cached until 2026-11-10 (an async-background, cache-miss
design kept it off the ≤500 ms p95 request path); dropped since the inputs are a handful of plain
numbers with no real judgement call for a model to make, so the AI call only bought phrasing
variety at a real token cost, never better information.

### Adaptive routing — Study Area and Zen Mode

| Route                                            | Body / returns                                                                    |
| ------------------------------------------------ | --------------------------------------------------------------------------------- |
| `GET /student/practice/sessions/:id`             | → `PracticeSessionSummary` (title source, "Session N", answered item ids)         |
| `POST /student/practice/sessions/:id/next-items` | `{ count ≤ 10, servedItemIds? }` → `NextPracticeItemsResult` (keys stripped)      |
| `POST /student/practice/sessions/:id/reveal`     | `{ itemId }` → `PracticeResponseResult` — reveal-as-miss (records a 0-point miss) |

Routing (`progress-sync/item-routing.util.ts`): the four TOPCIT types rotate equally among the
types the bank holds (MCQ-only today, the rest join as they're imported); Zen picks a competency
domain, then a topic, weighted by each one's gap to the student's goal mastery (weighted-random,
so strong areas still come up for review); difficulty matches the topic estimate (estimate 0 → 1,
1 → 5); items answered in the last 7 days are deprioritized. Study Area sessions now require a
`topicId`; an item can be answered once per session (409 after). `POST /student/practice/sessions`
refuses `MOCK_EXAM` — Mock Exams start only through the routes below.

### Mock Exam — `mock-exam/`

| Route                                                 | Body / returns                                    |
| ----------------------------------------------------- | ------------------------------------------------- |
| `GET /student/mock-exam/eligibility`                  | → `MockExamEligibility` (+ official structure)    |
| `POST /student/mock-exam/attempts`                    | `{ confirmed: true }` → `StartMockExamResult`     |
| `GET /student/mock-exam/attempts/:id`                 | → `MockExamAttempt` (no keys; 409 once submitted) |
| `PUT /student/mock-exam/attempts/:id/answers/:itemId` | `{ value, language? }` → 204                      |
| `PUT /student/mock-exam/attempts/:id/flags/:itemId`   | `{ flagged }` → 204                               |
| `POST /student/mock-exam/attempts/:id/submit`         | → `SubmitMockExamResult` (grades everything)      |
| `GET /student/mock-exam/attempts/:id/result`          | → `MockExamResult`                                |

Unlimited attempts (weekly limit removed 2026-10-31, see CLOSED_DECISIONS.md); an open attempt is
resumed, not duplicated (per-student advisory lock). A fresh start (not a resume) is rejected for
`MOCK_EXAM_COOLDOWN_MS` (30 min) after the student's last submission — `submitAttempt` grades
every answered item at once, which can mean an AI call per answered Description/Critical Thinking
item, a volume no per-request throttle on `submit` alone can see (2026-11-10, see
CLOSED_DECISIONS.md). `GET .../eligibility` reports this ahead of a click via
`availability: 'cooldown'` + `cooldownEndsAt`; `startAttempt` enforces it server-side regardless
(409 if bypassed). Papers fill the official per-subject counts
(M1 21, M2 19, M3 18, M4 17) aiming at the bank's own type mix (MCQ 19% / SA 12% / Description 21%
/ Critical Thinking 48% of points — Critical Thinking's share stands in for the real exam's
Performance, which has no backing item type — as question counts via typical item points), spread
across topics, avoiding items from the student's earlier papers. Scoring: each subject's share of raw points
earned × its official points (365/265/235/135) → 0–1000 projected score → level (0–199 → 1 …
800–1000 → 5). Unanswered = 0; AI-ungraded items are left out of their subject's scale. The
deadline is server-enforced (60 s grace) and an expired attempt auto-submits the next time it's
touched; the stale-session sweep never abandons a Mock Exam.

### Dashboards

- **Student** (`GET /student/dashboard/overview`): goal = latest Mock Exam projected score vs. the
  goal level's score floor; mission = the roadmap's top priority (`mission.topicId` starts it);
  weekly progress = this study week's answers and graded accuracy; TOPCIT Profile = the student's
  own topic estimates averaged per module (focus = lowest, best = highest, once two have data).
- **Admin** (`GET /admin/dashboard/overview`): Active This Week, Mon–Sun Weekly Sessions, Mock Exam
  pool + attempts this week, completed sessions per student, students with an answer-backed
  roadmap — aggregate-only (`ProgressSyncService.getPlatformActivity`).

### Progress views and Recent Sessions

| Route                                 | Returns                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------- |
| `GET /student/progress/knowledge-map` | `KnowledgeMapOverview` — subject → section → topic mastery and statuses |
| `GET /student/progress/radar`         | `StudyProfileRadar` — per-subject now / baseline / last week            |
| `GET /student/practice/overview`      | `PracticeAreaOverview` — last 5 completed sessions + Zen recommendation |

Knowledge Map (`roadmap/progress-insights.*`): mastery at every level is the mean over _practiced_
topics; statuses roll up from the roadmap ranking (a section holding a priority topic is
`priority`, otherwise `strong` at/above the goal's target, else `developing`; `not-started`
before any answer). Radar: current = `MasteryEstimate`; baseline = each topic's diagnostic
baseline snapshot, or its first snapshot without a diagnostic; last week = each topic's latest
snapshot at or before seven days ago. Recent Sessions: Mock Exam rows show the projected score's
share of 1000 and link to the result; Zen is "Recommended" until a Zen session is completed in
the current study week. Rendered on `/progress` (Knowledge Map, Study Profile Radar) — a custom
SVG radial map rather than React Flow, for full control over motion and a smaller bundle.

### Notifications — `notifications/` (header bell, both apps)

| Route                                                                      | Returns                                                                |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `GET /student/notifications/overview`, `GET /admin/notifications/overview` | `NotificationsOverview` — newest 30, each with `href` and `occurredAt` |
| `PATCH /{student,admin}/notifications/:id/read`                            | 204; 404 if the notification isn't the caller's                        |
| `POST /{student,admin}/notifications/read-all`                             | 204                                                                    |

In-browser only (no email/push). Reading the overview first refreshes the caller's notifications
from current data — at most once a minute per user (Redis) — idempotently by `dedupeKey`; the
client polls every 60 s and toasts new arrivals. Student notifications are about the student's own
study (welcome, diagnostic/study reminders, Mock Exam open/result, exam countdown, topic goal
reached, weekly summary, new items) — never a comparison with others. Admin notifications are
daily digests of platform events (students registered, Mock Exams submitted — aggregate scores
only, no student named — review queue pending, AI grading failures, Mock Exam pool too thin), plus
one pushed `QUESTION_BANK_ACTIVITY` notification per Content Bank change by another admin (see
"Content Bank actions" above; this replaced the admin "items added" digest). The Admin bell opens a
notification's full message in a modal and never navigates to `href`. Schema:
`docs/SCHEMA-CHANGES.md` §7.

### `GET /student/practice/items/:id`

Returns `StudentPracticeItem` — one published item with every answer key stripped
(`toStudentItemContent`): MCQ `answer`, Identification `answers`, Written concepts/reference,
all but the first 3 Coding test cases, rubric level wording and model answers.

### `POST /student/practice/sessions/:id/responses` — server-graded practice answers

Body `{ itemId, answer: PracticeItemAnswer }` → `PracticeResponseResult`
(`{ grading, reveal, explanation, mastery }`). Study Area/Zen sessions only (Diagnostic has its own
batch route; Mock Exam withholds feedback — design rule #5); a Study Area session only accepts
items from its own topic. Correctness is **never** client-supplied here.

| Item type                   | Grading (`content-bank/grading/`)                                           | Points | Mastery |
| --------------------------- | --------------------------------------------------------------------------- | ------ | ------- |
| MCQ                         | exact option match                                                          | 5      | yes     |
| Short Answer/Identification | normalize → exact/alias → fuzzy; `10 / requiredCount × hits`                | 10     | yes     |
| Short Answer/Written        | concept checker; AI concept check only if that can't confirm full credit    | 10     | yes     |
| Description                 | AI rubric (static `DESCRIPTIVE_RUBRIC`) vs. `explanation`, at item leniency | 30     | no      |
| Performance/Case Analysis   | AI rubric (item's own rubric) vs. `modelAnswer`                             | 40–100 | no      |
| Performance/UML Diagram     | draw.io XML → Mermaid text → AI rubric vs. `modelAnswer`                    | 40–100 | no      |
| Performance/Coding          | Judge0 test cases (40%) + AI `PROGRAMMING_RUBRIC` (60%)                     | 40–100 | no      |

The AI only returns per-criterion match percentages; points come from
`LENIENCY_THRESHOLDS` → quality level → `RUBRIC_QUALITY_CREDIT` in code. If an AI-only step fails
the response is stored `status: 'ungraded'` (no guessed score, mastery untouched). Per-IP
`@Throttle` 120/5 min; a per-account AI budget (30/10 min) is charged only for item types that can
call the AI, so a fast MCQ session is never blocked by it.

`GET /student/practice/ai-budget` → `AiGradingBudgetStatus`
(`{ remaining, limit, percentRemaining, resetsInSeconds }`) — a read-only peek at that same
per-account budget, never a charge. Backs the "AI Grading Usage" bar (`AiTokensBar`) shown in the
Zen/Targeted session header (compact), the Dashboard, and the Review tab — all three read it off
one shared `useAiGradingBudget` query (20 s poll) so they agree. `resetsInSeconds` is the live
countdown's starting point; the bar ticks it down locally every second rather than polling for
it. Mock Exam's post-submission cooldown (`mock-exam/eligibility`'s `cooldownEndsAt`) is a
separate mechanism — this bar never reflects it.

### `GET /student/profile/overview`

Returns `StudentProfileOverview`. `identity.firstName`/`lastName`, `program`, `university` stay
`null` — still no backing column on `User` (same gap `docs/TO-RESOLVE.md` #18 described).
`identity.email` and `stats.memberSinceLabel` now come from `AuthService.findSafeUserById`
(revived — see `docs/TO-RESOLVE.md` #18, closed). `stats.studyStreakDays`/`.sessionCount` are the
Study Streak data described above.

## Deferred — not endpoints yet, and why

Each of these is a real Student dashboard need (per `apps/student/app/dashboard/page.tsx`'s own
comment: "Study Roadmap, Knowledge Map, and review modes") that has no backing table yet, or has
a table but no write path recording it yet. Listed so a future ticket doesn't have to rediscover
the blocker.

| Feature                                   | Blocked on                                      | DATA-MODEL.md ref                             |
| ----------------------------------------- | ----------------------------------------------- | --------------------------------------------- |
| Study Roadmap widget (Dashboard)          | Nothing — reuse `RoadmapService.buildStudyPlan` | Roadmap is computed on read, no table needed  |
| `level` filter on User Management (Admin) | `MasteryEstimate` + a level-tier mapping        | D2 (shipped shape), A2 (tier names, deferred) |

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

**Added for Study Streak (Phase 2, 2026-09-07):**

- `packages/db/schema.prisma`, migration `20260907110931_practice_sessions` — `PracticeSession`,
  `SessionMode`, `SessionStatus` (DATA-MODEL.md D4 resolved); `packages/db/src/index.ts` extended
- `apps/api/src/progress-sync/` — `study-day.util.ts` (new), `progress-sync.service.ts` rewritten
  with `getStudyActivitySummary`/`startSession`/`completeSession`
- `apps/api/src/student/` — `student.service.ts`/`student.controller.ts` extended with
  `getProfileOverview`, `startPracticeSession`, `completePracticeSession`, and real `streak` data;
  `dto/start-practice-session.dto.ts` (new)
- `apps/student/lib/profile-api.ts`, `dashboard-api.ts` — **fixed:** both were missing the
  `Authorization` header entirely, so every guarded Student fetch 401'd silently
- `apps/student/lib/practice-session-api.ts` (new); `app/constants/study-plan.constant.ts` extended
- `apps/student/app/study-plan/session/page.tsx` — starts/completes a session around the page visit
- `packages/ui/src/components/profile/StudentProfileCards.tsx` — pluralize "day"/"days"
- `packages/types/src/interfaces/student-dashboard.interface.ts` — `heatmap` doc comment clarified

## Student Simulation Exam

All `@Roles('STUDENT')`, served by `StudentController`. See `docs/CODE-MAP.md` for the owning services.

- `GET /student/simulation-exams`: published papers (`SimulationExamOption[]`: id, name, itemCount, totalPoints); empty until a paper is fully published.
- `GET /student/simulation-exams/open`: the student's own open attempt, if any (`OpenSimulationSessionResult`).
- `GET /student/practice/sessions/:id/resume`: saved answers for an open attempt (`SimulationResumeState`); no key under feedback "end".
- `POST /student/practice/sessions/:id/abandon`: 204, abandons the student's own open attempt.
- Starting and answering reuse the TARGETED routes: `simulationExamId` in the start body, limits 0/60/90/120/180; under feedback "end" answer/reveal return `{ saved, feedbackWithheld }` and results are 403 until submit; past the limit plus 30 s the session returns 409.
