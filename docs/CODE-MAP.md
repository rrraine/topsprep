# Code map

**Last verified:** 2026-10-31, against `feat/rebrand-backend-plumb`, by reading the actual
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

| Module           | State                                                                                                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth/`          | Full: register/login/refresh/logout, Google OAuth, profile/password update, **`DELETE /auth/account`** (soft-delete)                                                                |
| `student/`       | Full route surface — see below                                                                                                                                                      |
| `admin/`         | Full except 2FA/active-sessions-revoke/notification-prefs (deliberately disabled, "Coming soon" — TO-RESOLVE #40, not mocked)                                                       |
| `content-bank/`  | Full for `Question`/`QuestionDraft` (MCQ/short-answer/description/critical-thinking only — `PERFORMANCE` and the Diagnostic sampler were both cut in the 2026-10-31 schema rewrite) |
| `progress-sync/` | Full, incl. `getTopicsCompletedToday` (re-derived from any-mode `QuestionResponse`s today, not a Study-Area-scoped session — that mode is gone)                                     |
| `roadmap/`       | Full — `RoadmapService.buildStudyPlan` now also returns `todayQueue`/`weeklyFocus`/`weekdayLessonCount`; `ProgressInsightsService` (Knowledge Map, Radar)                           |
| `mock-exam/`     | Full, incl. `getHistory` (score history/score-card/biggest-gain/by-section-change)                                                                                                  |
| `execution/`     | Full (Judge0 proxy only)                                                                                                                                                            |
| `ai-gateway/`    | Full                                                                                                                                                                                |
| `notifications/` | Full, incl. student notification preferences (`getPreferences`/`updatePreferences`)                                                                                                 |
| `support/`       | **New** — store-only, no controller. `submitProblemReport`. No triage/Admin review UI.                                                                                              |
| `mail/`          | Full                                                                                                                                                                                |
| `review-queue/`  | **Does not exist as a module.** AI-drafted-item approval workflow is unimplemented.                                                                                                 |

### `student/` routes (base `/student`, `JwtAuthGuard`+`RolesGuard('STUDENT')` unless noted)

- `notifications/overview`, `notifications/read-all`, `notifications/:id/read`
- `notifications/preferences` GET/PUT
- `dashboard/overview`, `profile/overview`, `library`, `profile/exam-goal` PATCH
- `practice/sessions` POST, `practice/sessions/:id/complete` POST
- `study-plan/overview`, `progress/knowledge-map`, `progress/radar`, `practice/overview`
- `mock-exam/eligibility`, `mock-exam/attempts` POST, `mock-exam/attempts/:id` GET,
  `.../answers/:itemId` PUT, `.../flags/:itemId` PUT, `.../submit` POST, `.../result` GET,
  `mock-exam/history` GET
- `practice/items/:id` GET, `practice/run-code` POST, `practice/explain-item` POST
- `practice/sessions/:id/next-items`, `.../reveal`, `.../responses`
- `report-problem` POST
- `status` (public)

**Removed 2026-10-31** (the questions/review-queue/session schema rewrite dropped
`SessionMode.DIAGNOSTIC` entirely): `practice/diagnostic-items` GET and
`practice/sessions/:id/diagnostic-responses` POST, plus `StudentService.getDiagnosticItems`/
`submitDiagnosticResponses` and `ContentBankService.listDiagnosticItems`/
`ProgressSyncService.recordDiagnosticResponses`. The Pre-Assessment (Diagnostic) feature has no
backend support anymore — not mocked, deleted.

## Database (`packages/db/schema.prisma`)

Current as of migration `20261031060000_rebrand_questions_schema` — a full rename/restructure:
`PracticeItem` → `Question`, `ItemDraft` → `QuestionDraft`, `ItemResponse` → `QuestionResponse`,
`ItemType` → `QuestionType`. Notable models beyond the obvious (`User`, `Question`,
`PracticeSession`, `QuestionResponse`, `MasteryEstimate`/`MasterySnapshot`): `Domain → Section →
Subsection → Topic` (the TOPCIT syllabus taxonomy, now 4 levels — `Subtopic` was removed; `Domain`
has no `code` column anymore, so `M1`–`M4` is always derived as `` `M${domain.id}` `` relying on
the seed script's fixed insertion order), `MCQOption`/`ModelAnswer`/`ContextBlock`/
`ContextBlockImage` (a `Question`'s type-specific content, normalized out of the old single
`contentData` JSON blob), `RegistrationDate`/`CompetencyLevel` (back `User.targetExamDate`/
`goalCompetencyLevel`), `MockExamItem`/`MockExamReport`, `Notification`,
`StudentNotificationPreference` (student-only), `ReportedProblem`. `User.softDeletedAt`/
`isSoftDeleted` mark a soft-deleted account (email/name/password/googleId scrubbed;
session/response history kept — both are `onDelete: Restrict` from `User` by design).

Also gone in this rewrite: the `PERFORMANCE` question type (Coding/UML-Diagram/Case-Analysis —
`execution/`'s Judge0 client and draw.io have no backing item type until/unless revisited);
`SessionMode.DIAGNOSTIC`/`STUDY_AREA` (`PracticeSession.topicId`, Study Area's attach point, is
gone too); `QuestionResponse.countsTowardMastery`/`gradingDetail`; `QuestionDraft`'s
submitter/reviewer/notes/timestamp audit trail (`status` is its only state now — and it has no
`mcqOption`/`modelAnswer`/`contextBlock` relations, a known gap: a draft loses its type-specific
content until it's published). See `CLOSED_DECISIONS.md` (DATABASE, 2026-10-31) for the full
rationale.

`Question` content import (`pnpm import:mcq-items` and sibling `import:*-items` scripts in root
`package.json`) has not been re-run against this new shape — it still targets the old
`PracticeItem.contentData` JSON and needs updating before it can write real content again.

## Frontend data layer (`apps/student/lib/`)

Every `*-api.ts` file is real (calls the actual backend via `authorizedFetch`) unless noted.
`apps/student/lib/mock-data/` has exactly one file left: `account.mock.ts`, and it's down to
`buildStudyDataCsv` only — a client-built CSV from real data, not a backend gap.

| Screen                      | Data file(s)                                                                                | Status                                                                                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dashboard                   | `dashboard-api.ts`, `use-student-dashboard-overview.ts`                                     | Real; empty state (not fabricated data) on fetch error                                                                                                                                           |
| Library                     | `library-api.ts`                                                                            | Real                                                                                                                                                                                             |
| Practice / Mock Exam        | `practice-api.ts`, `practice-routing-api.ts`, `practice-session-api.ts`, `mock-exam-api.ts` | Real                                                                                                                                                                                             |
| Progress                    | `progress-api.ts`, `mock-exam-api.ts` (history)                                             | Real                                                                                                                                                                                             |
| Study Plan                  | `study-plan-api.ts`                                                                         | Real — including `todayQueue`/`weeklyFocus`; page only started calling this endpoint 2026-10-30                                                                                                  |
| Pre-Assessment (Diagnostic) | `diagnostic-api.ts`                                                                         | **Backend removed 2026-10-31** — calls routes that no longer exist; this screen is broken until the frontend is updated to match (out of scope for that rewrite, apps/api + packages/types only) |
| Session results             | `session-results-api.ts`                                                                    | Real                                                                                                                                                                                             |
| Notifications               | `notifications-api.ts`                                                                      | Real                                                                                                                                                                                             |
| Profile / exam goal         | `profile-api.ts`, `onboarding-api.ts`                                                       | Real                                                                                                                                                                                             |
| Account Settings            | `account-api.ts`                                                                            | Real — notification prefs, report-a-problem, delete-account                                                                                                                                      |
| Explain-item (AI)           | `explain-item-api.ts`                                                                       | Real, but `explain-item`/`run-code` still trust client-supplied item content (TO-RESOLVE #37 — unresolved)                                                                                       |

Admin app (`apps/admin/lib/`): fully real, no `mock-data/` directory. The only gaps are the
explicitly-disabled Admin Profile controls noted above (TO-RESOLVE #40) — not mocked, just off.

## Known stale docs

`docs/TO-RESOLVE.md` and `docs/API-ENDPOINTS.md` lag behind the code in places (e.g. they
describe the dashboard's `competencyProfile` and the Study Plan's `priority`/`topics` as stubbed —
both are real now, wired through `RoadmapService`/`ProgressInsightsService`). Treat both as
historical narrative, not a live contract; verify against the actual controller/service before
trusting either.
