# Code map

**Last verified:** 2026-10-30, against `feat/rebrand-visual-fidelity`, by reading the actual
controllers/services/frontend files — not by trusting `TO-RESOLVE.md`/`API-ENDPOINTS.md`, both of
which were found stale in places as of this date (they describe the state when each entry was
written, not necessarily now). **Check this file first** when you need to know what's real vs.
mocked or who owns what; fall back to reading the code directly (this file, not those two, if they
disagree) rather than re-running a full exploration pass. Update this file's "Last verified" date
and the relevant section whenever you wire something real or add/move a route — that's the whole
point of it existing.

## Backend modules (`apps/api/src/`)

Only `auth/`, `student/`, and `admin/` have controllers (public routes). Everything else is
internal-only, called module-to-module — see `.claude/CLAUDE.md`'s module table for ownership.

| Module           | State                                                                                                                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth/`          | Full: register/login/refresh/logout, Google OAuth, profile/password update, **`DELETE /auth/account`** (soft-delete)                                      |
| `student/`       | Full route surface — see below                                                                                                                            |
| `admin/`         | Full except 2FA/active-sessions-revoke/notification-prefs (deliberately disabled, "Coming soon" — TO-RESOLVE #40, not mocked)                             |
| `content-bank/`  | Full, incl. `listDiagnosticItems` (stratified MCQ sampler)                                                                                                |
| `progress-sync/` | Full, incl. `getTopicsCompletedToday`                                                                                                                     |
| `roadmap/`       | Full — `RoadmapService.buildStudyPlan` now also returns `todayQueue`/`weeklyFocus`/`weekdayLessonCount`; `ProgressInsightsService` (Knowledge Map, Radar) |
| `mock-exam/`     | Full, incl. `getHistory` (score history/score-card/biggest-gain/by-section-change)                                                                        |
| `execution/`     | Full (Judge0 proxy only)                                                                                                                                  |
| `ai-gateway/`    | Full                                                                                                                                                      |
| `notifications/` | Full, incl. student notification preferences (`getPreferences`/`updatePreferences`)                                                                       |
| `support/`       | **New** — store-only, no controller. `submitProblemReport`. No triage/Admin review UI.                                                                    |
| `mail/`          | Full                                                                                                                                                      |
| `review-queue/`  | **Does not exist as a module.** AI-drafted-item approval workflow is unimplemented.                                                                       |

### `student/` routes (base `/student`, `JwtAuthGuard`+`RolesGuard('STUDENT')` unless noted)

- `notifications/overview`, `notifications/read-all`, `notifications/:id/read`
- `notifications/preferences` GET/PUT
- `dashboard/overview`, `profile/overview`, `library`, `profile/exam-goal` PATCH
- `practice/sessions` POST, `practice/sessions/:id/complete` POST
- `pre-assessment` GET/POST — 20 questions from `content-bank/pre-assessment/pre-assessment.json`
  (shuffled per student, answer keys server-only, unreviewed items blocked in production); one
  `DiagnosticResult` per student; domain scores seed every topic's mastery prior
- `pre-assessment/review` GET — the stored result plus each question in the order the student saw
  it, with their answer, the answer key and explanation (built from `DiagnosticResult.responses`);
  404 until taken
- `study-plan/overview`, `progress/knowledge-map`, `progress/radar`, `practice/overview`
- `mock-exam/eligibility`, `mock-exam/attempts` POST, `mock-exam/attempts/:id` GET,
  `.../answers/:itemId` PUT, `.../flags/:itemId` PUT, `.../submit` POST, `.../result` GET,
  `mock-exam/history` GET — `attempts/:id` GET's questions carry `subjectCode`/`subjectName`/
  `points`/`typeLabel` and its meta `startedAt`/`sessionNumber`/`totalSeconds` (the exam
  screen's question list, tracking table, timer, Test date and Session no. — all real)
- `practice/items/:id` GET, `practice/run-code` POST, `practice/explain-item` POST
- `practice/sessions/:id/next-items`, `.../reveal`, `.../responses` — `next-items` also appends
  what it serves to `PracticeSession.servedItemIds`
- `practice/sessions/:id/results` (+ `/:index`) — lists every served question, skipped ones as
  `status: 'unanswered'`; TARGETED adds `topicDeltas` (chosen topics' mastery change + correct
  counts)
- `report-problem` POST
- `status` (public)

## Database (`packages/db/schema.prisma`)

Current as of migration `20261030035807_account_settings_notifications_reports_soft_delete`.
Notable models beyond the obvious (`User`, `PracticeItem`, `PracticeSession`, `ItemResponse`,
`MasteryEstimate`/`MasterySnapshot`): `Area → Section → Subsection → Topic → Subtopic` (the real
5-level TOPCIT syllabus taxonomy — seeded, ~391 Topics), `MockExamItem`/`MockExamReport`,
`Notification`, `StudentNotificationPreference` (student-only), `ReportedProblem`. `User.deletedAt`
marks a soft-deleted account (email/name/password/googleId scrubbed; session/response history kept
— both are `onDelete: Restrict` from `User` by design).

`PracticeItem` content import: `pnpm import:mcq-items` (and sibling `import:*-items` scripts in
root `package.json`) pull real, team-authored content from `docs/question_bank/
TOPSPREP_Question_Bank.xlsx` into `PracticeItem` — dry-run by default, `--commit`-gated,
idempotent. **As of 2026-10-30 this has not been run**, so practice sessions return zero items
until it runs. The pre-assessment does not depend on this import (see `pre-assessment` above).

## Frontend data layer (`apps/student/lib/`)

Every `*-api.ts` file is real (calls the actual backend via `authorizedFetch`) unless noted.
`apps/student/lib/mock-data/` has exactly one file left: `account.mock.ts`, and it's down to
`buildStudyDataCsv` only — a client-built CSV from real data, not a backend gap.

| Screen               | Data file(s)                                                                                | Status                                                                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard            | `dashboard-api.ts`, `use-student-dashboard-overview.ts`                                     | Real; empty state (not fabricated data) on fetch error                                                                                                                                       |
| Library              | `library-api.ts`                                                                            | Real                                                                                                                                                                                         |
| Practice / Mock Exam | `practice-api.ts`, `practice-routing-api.ts`, `practice-session-api.ts`, `mock-exam-api.ts` | Real                                                                                                                                                                                         |
| Progress             | `progress-api.ts`, `mock-exam-api.ts` (history)                                             | Real                                                                                                                                                                                         |
| Study Plan           | `study-plan-api.ts`                                                                         | Real — including `todayQueue`/`weeklyFocus`; page only started calling this endpoint 2026-10-30                                                                                              |
| Pre-Assessment       | `pre-assessment-api.ts`, `pre-assessment-progress.ts`                                       | Real; served from `pre-assessment.json` (not the MCQ import); review page at `/pre-assessment/review`                                                                                        |
| Roadmap (`/roadmap`) | `pre-assessment-api.ts`, `study-plan-api.ts`, `roadmap-view.ts`                             | Real — readiness/focus areas from the pre-assessment's domain scores (weighted by official TOPCIT points, level via `topcitLevelForScore`); sequence/next action from the Study Plan ranking |
| Session results      | `session-results-api.ts`                                                                    | Real                                                                                                                                                                                         |
| Notifications        | `notifications-api.ts`                                                                      | Real                                                                                                                                                                                         |
| Profile / exam goal  | `profile-api.ts`, `onboarding-api.ts`                                                       | Real                                                                                                                                                                                         |
| Account Settings     | `account-api.ts`                                                                            | Real — notification prefs, report-a-problem, delete-account                                                                                                                                  |
| Explain-item (AI)    | `explain-item-api.ts`                                                                       | Real, but `explain-item`/`run-code` still trust client-supplied item content (TO-RESOLVE #37 — unresolved)                                                                                   |

Admin app (`apps/admin/lib/`): fully real, no `mock-data/` directory. The only gaps are the
explicitly-disabled Admin Profile controls noted above (TO-RESOLVE #40) — not mocked, just off.

## Known stale docs

`docs/TO-RESOLVE.md` and `docs/API-ENDPOINTS.md` lag behind the code in places (e.g. they
describe the dashboard's `competencyProfile` and the Study Plan's `priority`/`topics` as stubbed —
both are real now, wired through `RoadmapService`/`ProgressInsightsService`). Treat both as
historical narrative, not a live contract; verify against the actual controller/service before
trusting either.
