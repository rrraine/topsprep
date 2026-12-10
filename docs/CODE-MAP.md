# Code map

**Last verified:** 2026-11-03, against `feat/rebrand` (the `school/` module addition and the
email-verification flow below), by reading the actual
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

| Module           | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth/`          | Full: register/login/refresh/logout, Google OAuth, profile/password update, **`DELETE /auth/account`** (soft-delete), email verification (`GET /auth/verify-email`, `POST /auth/resend-verification` — soft, doesn't gate login/routes yet)                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `student/`       | Full route surface — see below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `admin/`         | Full except 2FA/active-sessions-revoke/notification-prefs (deliberately disabled, "Coming soon" — TO-RESOLVE #40, not mocked). `ADMIN_REVIEWER` gets a trimmed dashboard (no sign-ups/growth/sessions) and question-bank notifications only, plus its own profile                                                                                                                                                                                                                                                                                                                                                                                           |
| `content-bank/`  | Full for `Question`/`QuestionDraft` (MCQ/short-answer/description/critical-thinking only — `PERFORMANCE` and the Diagnostic sampler were both cut in the 2026-10-31 schema rewrite). **Practical questions** are critical-thinking items with `Question.practicalKind` (diagram kinds or `CODE`); model diagram in `ModelAnswer.modelDiagramXml`, `CODE` model source in `modelText[0]` (admin field `criticalThinking.modelAnswerText`); list filter `practicalKind`. `grading/item-content.util.ts` builds diagram (draw.io XML → Mermaid) and code content for AI grading — no Judge0 grading; a blank canvas/comment-only code scores 0 with no AI call |
| `progress-sync/` | Full, incl. `getTopicsCompletedToday` (re-derived from any-mode `QuestionResponse`s today, not a Study-Area-scoped session — that mode is gone)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `roadmap/`       | Full — `RoadmapService.buildStudyPlan` now also returns `todayQueue`/`weeklyFocus`/`weekdayLessonCount`; `ProgressInsightsService` (Knowledge Map, Radar)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `mock-exam/`     | Full, incl. `getHistory` (score history/score-card/biggest-gain/by-section-change)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `execution/`     | Full (Judge0 proxy only)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `ai-gateway/`    | Full                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `notifications/` | Full, incl. student notification preferences (`getPreferences`/`updatePreferences`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `support/`       | **New** — store-only, no controller. `submitProblemReport`. No triage/Admin review UI.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `mail/`          | Full                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `review-queue/`  | Full — no controller; `admin/` exposes `GET /admin/review-queue`, approve/reject/submit/`PUT`, and `GET /admin/question-bank/activity{,/summary,/people}`. Owns `question_drafts` review fields + `question_activities`. Nobody approves own question/own edit (also enforced on Content Bank publish). No AI-draft generator writes to it yet.                                                                                                                                                                                                                                                                                                             |
| `school/`        | **New** — no controller; owns `schools` table (replaces free-text `User.school`). `suggest`/`resolveForUser` wired into `student/`/`auth/`. `listPendingSchools`/`approveSchool`/`rejectSchool` provisioned but unwired — no admin route/UI yet.                                                                                                                                                                                                                                                                                                                                                                                                            |

### `student/` routes (base `/student`, `JwtAuthGuard`+`RolesGuard('STUDENT')` unless noted)

- `notifications/overview`, `notifications/read-all`, `notifications/:id/read`
- `notifications/preferences` GET/PUT
- `dashboard/overview`, `profile/overview`, `library`, `profile/exam-goal` PATCH, `terms/accept` POST
- `schools/suggest` GET — `?q=` typeahead for onboarding step 3 / Account › Profile's school field
  (`school/`'s `SchoolService.suggest`); `PATCH /auth/profile` takes the pick as `schoolId`, or a
  manual `schoolName` resolved server-side (exact-canonical reuse, else a new `PENDING` row)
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
- `practice/items/:id` GET, `practice/run-code` POST
- **Practical Playground** — no new route: `practice/sessions` POST with a `TARGETED` mode and
  `config.practicalOnly: true` (`progress-sync/` picks only practical items; 400 `No practical
questions are available yet` when none are published; a fill-in-the-blank `CODE` item — `isCodeBlankItem`, 2+ `modelText` entries — is always served first when one is published, and `assemblePaper` likewise puts one on every Mock Exam paper). Frontend: Review-page card
  (`PracticeModeCardWide`) → `/practice/practical` creates/opens the session; diagram answers use
  `DiagramPractice` + `DrawioCanvas`, code answers `CodePractice`. Mock Exam answers carry an
  optional `language` and render the same diagram/code panels (`MockExamQuestionPanels`); the
  attempt payload never includes the model answer.
- `practice/ai-budget` GET — the AI Grading Usage bar's data (`AiGradingBudgetStatus`): a
  read-only peek (never a charge) at the same per-account `ai-grading` Redis budget
  `submitPracticeResponse` charges, shown in the Zen/Targeted session header, Dashboard and Review
  tab. Mock Exam's cooldown is a separate mechanism — see `mock-exam/eligibility` above.
- `practice/sessions/:id/next-items`, `.../reveal`, `.../responses` — `next-items` also appends
  what it serves to `PracticeSession.servedItemIds`
- `practice/sessions/:id/results` (+ `/:index`) — lists every served question, skipped ones as
  `status: 'unanswered'`; TARGETED adds `topicDeltas` (chosen topics' mastery change + correct
  counts)
- `report-problem` POST
- `status` (public)

**Removed 2026-10-31** (the questions/review-queue/session schema rewrite dropped
`SessionMode.DIAGNOSTIC` entirely): `practice/diagnostic-items` GET and
`practice/sessions/:id/diagnostic-responses` POST, plus `StudentService.getDiagnosticItems`/
`submitDiagnosticResponses` and `ContentBankService.listDiagnosticItems`/
`ProgressSyncService.recordDiagnosticResponses`. The Pre-Assessment (Diagnostic) feature has no
backend support anymore — not mocked, deleted.

## Database (`packages/db/schema.prisma`)

Current as of migration `20261102201738_question_item_class_table_inheritance` — building on the
`20261031060000_rebrand_questions_schema` rename/restructure (`PracticeItem` → `Question`,
`ItemDraft` → `QuestionDraft`, `ItemResponse` → `QuestionResponse`, `ItemType` → `QuestionType`).
Notable models beyond the obvious (`User`, `Question`, `PracticeSession`, `QuestionResponse`,
`MasteryEstimate`/`MasterySnapshot`): `Domain → Section → Subsection → Topic` (the TOPCIT syllabus
taxonomy, now 4 levels — `Subtopic` was removed; each level has a real `code` column again,
seed-assigned in insertion order — `Domain` "M1"-"M4", `Section` "1.1", `Subsection` "1.1.1",
`Topic` "1.1.1.1"), `MCQOption`/`ModelAnswer`/`ContextBlock`/`ContextBlockImage` (a `Question`'s
type-specific content, normalized out of the old single `contentData` JSON blob), `ExamDate`/
`CompetencyLevel` (back `User.targetExamDate`/`goalCompetencyLevel`), `MockExamItem`/
`MockExamReport`, `Notification`, `StudentNotificationPreference` (student-only),
`ReportedProblem`. `User.softDeletedAt` marks a soft-deleted account (email/name/passwordHash/
googleId scrubbed; session/response history kept — both are `onDelete: Restrict` from `User` by
design); `null` means active, reset to `null` on reinstatement.

`Question`/`QuestionItem`/`QuestionDraft` are a class-table-inheritance split: `Question` holds
all content (syllabus placement, type, text, AI explanation, critical-thinking score, and the
`mcqOption`/`modelAnswer`/`contextBlock` children) for both published and in-review rows alike;
`QuestionItem` (shared PK, `id` only) marks a `Question` as the real admin-approved/published bank
item, and `QuestionDraft` (shared PK, `id` + `status`) marks one still in the review workflow, plus the
Review queue's audit fields (author, last editor, submitted-at, rejection reason/by/at). A
`REJECTED` row with no `rejectionReason` predates those fields and is treated as a Draft.
`QuestionActivity` holds the Review queue's Activity tab history. This fixes a
former known gap where a draft lost its type-specific content until promoted (content now always
lives on `Question`, regardless of lifecycle state). Every read of `Question` that must never
surface draft/rejected content (design rule #3) filters with `PUBLISHED_QUESTION_FILTER`
(`@topsprep/db`) rather than assuming every row is published. Pool reads (routing, topic/bank counts,
Library, Mock Exam candidates) use `POOL_QUESTION_FILTER` instead, which also drops questions on the
fixed Simulation Exam paper; id-based serve/grade reads and admin views keep the published filter.

Also gone in the `20261031060000` rewrite: the `PERFORMANCE` question type (Coding/UML-Diagram/
Case-Analysis — `execution/`'s Judge0 client and draw.io have no backing item type for now).
Both modules stay in the codebase: confirmed 2026-11-03 they're being kept specifically for a
future practice-compiler feature (`execution/`/Judge0) and a future diagramming-tool feature
(draw.io), not speculative retention. Also gone: `SessionMode.DIAGNOSTIC`/`STUDY_AREA`
(`PracticeSession.topicId`, Study Area's attach point, is gone too);
`QuestionResponse.countsTowardMastery`/`gradingDetail`. See `CLOSED_DECISIONS.md` (DATABASE,
2026-10-31 and 2026-11-03) for the full rationale.

**No `Question` content import tooling exists anymore (removed 2026-11-03).** The old
`docs/question_bank/` tree (per-type `import:*-items` scripts in root `package.json`, the source
spreadsheets, and the `coding/`/`diagramming/` reference content) was deleted wholesale — the
`PERFORMANCE`-type (`CODING`/`UML_DIAGRAM`/`CASE_ANALYSIS`) half was genuinely dead (targeted a
question type cut from the schema in the 2026-10-31 rewrite), but the still-live-type importers
(`MULTIPLE_CHOICE`/`SHORT_ANSWER`/`DESCRIPTIVE`) and their source spreadsheets went with it too.
Practice sessions return zero real items, and there is currently no path to import any — rebuilding
an importer against the current `Question`/`QuestionItem` shape is a from-scratch effort, not a
re-run of anything that still exists. The pre-assessment doesn't depend on this — it's served from
`content-bank/pre-assessment/pre-assessment.json` instead (see `pre-assessment` above).

**Content Bank image uploads go through the API to Backblaze B2 (2026-12-07), no repo commit
needed.** New `storage/` module (`StorageService`, mirrors `mail/`'s external-choke-point pattern)
wraps B2's S3-compatible API via `@aws-sdk/client-s3` — B2 over Cloudflare R2 because both require
a card on file to enable a _Public_ bucket (R2 needs one even for _any_ bucket), so the bucket here
is kept **Private**. Both directions are proxied through the API rather than a direct
browser-to-B2 URL: Uploads — `POST /admin/content-bank/images` (multipart, field `file`;
`AdminContentBankService.uploadImage`, ADMIN/ADMIN_REVIEWER) reads the file into memory (Multer,
size-capped at `CONTENT_BANK_IMAGE_MAX_BYTES`) and forwards it to B2 server-side via
`StorageService.uploadContentBankImage`, returning the object's public URL — deliberately not a
presigned direct-to-B2 PUT, since B2's dashboard CORS presets only cover download operations (a
custom rule allowing uploads needs Backblaze's own CLI) and a server-to-server call sidesteps CORS
(and that extra tooling dependency) entirely. Reads — a Private bucket has no public URL of its
own, so the returned `publicUrl` points at this API's own `StorageController`
(`GET /api/v1/images/content-bank/:filename`, public/unauthenticated by design — same posture the
legacy static files had), which proxies the object from B2. Either way the saved `imageUrl` is
just a URL, exactly like a hand-typed one — `ContextBlockImage.imagePath` needed no schema change,
it already stored any `http(s)://` URL (loosened from `https://`-only so a local-dev API without
TLS still validates — `question-child-rows.util.ts`). Wired into `AddQuestionModal` and the
Preview edit flow's `PreviewSettingsForm` via an `onUploadContextImage`/`onUploadImage` prop and
the shared `useImageUpload` hook (`packages/ui`); both still show the old plain URL/path field as
a fallback (and the only option when `B2_*` env vars are unset in dev). The Simulation Exam
importer's
copy-to-`apps/student/public/question-images/` path (see "Importing and publishing the simulation
exam paper" in `docs/DEPLOYMENT.md`) is unrelated and unchanged.

## Practical Playground UI and scripts

- `packages/ui`: `DrawioCanvas` (iframe to `embed.diagrams.net`; `frame-src` allowed in both Next
  CSPs), `DiagramPractice`, `CodePractice`, `PracticalResultPanel`, `PracticeModeCardWide`;
  admin authoring in `AddQuestionModal` + `PracticalTaskFields` (Practical toggle); the Review
  queue shows the model and has a "Practical tasks" filter. Items still go through the normal
  draft/review flow (no auto-publish).
- `packages/db/src`: root scripts `pnpm import:practical-questions` and
  `pnpm list:practical-candidates` (`import-practical-questions.ts`, `list-practical-candidates.ts`).
  An import entry names its topic by `topicId` OR `topicCode` (exactly one; codes are stable across databases). `packages/db/seed-data/practical-dev-questions.json` (built by `build-practical-dev-questions.ts`) holds 10 original diagram questions for dev testing; `seed-data/code-blank-questions.json` holds 14 original fill-in-the-blank `CODE` questions (`blankAnswers`, one per blank, plus an `explanation`); imports are DRAFTs only, approved in Admin > Review queue.
- Admin Content Bank **Preview** (`apps/admin/app/content-bank/preview/`): lists questions 20 at a time (same search/filters/sort, carried in the `q` URL parameter) and draws the selected one with the real Mock Exam `MockExamQuestion` via `toExamQuestionView` (`packages/ui`). Edit swaps in `PreviewEditCard` (the Mock Exam layout with each text an editable box) plus `PreviewSettingsForm` (context, syllabus, type, score). Save: published → `PUT /admin/content-bank/items/:id`, draft/under review → `PUT /admin/review-queue/:id`. Save is gated by `findEditProblem` (wraps the server's `buildQuestionChildRows`). No student code or API changed.
- `packages/db/src/import-simulation-exam.ts` + `simulation-exam.util.ts`: `pnpm import:simulation-exam <private.json> [--dry-run]`. Loads a private fixed paper (`{ name, items[{ position, points, topicCode, type, question, ...}] }`) as DRAFT + QuestionDraft rows plus `SimulationExamItem`s in one transaction (idempotent by exam name). Input must be outside the repo or under git-ignored `packages/db/seed-data/private/`; image contexts are copied to `apps/student/public/question-images/simulation-<slug>-<position>.<ext>`. Child rows come from the shared `buildQuestionChildRows` in `@topsprep/types` (also used by `content-bank.service.ts`).

## TOPCIT Simulation Exam

- Student routes (`StudentController`): `GET /student/simulation-exams` (published papers),
  `GET /student/simulation-exams/open` (own open attempt), `GET /student/practice/sessions/:id/resume`
  (saved answers), `POST /student/practice/sessions/:id/abandon`. The attempt itself reuses the
  TARGETED practice-session routes with `simulationExamId` in the start body.
- Services: `progress-sync/` (fixed-paper routing, `simulation-exam.util.ts`, time limit with a 30 s
  grace, `listAvailableSimulationExams`), `student.service.ts` (feedback withheld for "end", results
  locked until submit, paper points on grading). Mastery is untouched; streaks still count.
- Data: `simulation_exams` + `simulation_exam_items`; pool reads use `POOL_QUESTION_FILTER`.
- Rules: a paper question is rejected (400) when answered or revealed inside any non-simulation
  session (`getPaperPoints`); a second start while an attempt is open is a 409 (per-student advisory
  lock); the hourly sweep SUBMITS an expired timed attempt and abandons only untimed ones after 14
  days; leaving a `check: 'end'` attempt waits for the completion before opening Results.
- Scripts: `pnpm import:simulation-exam` (drafts) then `pnpm publish:simulation-exam --exam "<name>"
--approved-by "<who>" [--dry-run] [--yes]` (`publish-simulation-exam.ts`): the only publisher of
  the paper; refuses unless every item is a clean draft, one transaction, no-op when published.
- Student pages: card on `app/practice/page.tsx`, options + start at `app/practice/simulation/page.tsx`,
  attempt at `/practice/targeted`, which hands a simulation config to
  `app/practice/_components/SimulationExamHost.tsx` (the Mock Exam screen: `MockExamLayout`,
  `MockExamHeader`, flat `MockExamSidebar`, `MockExamQuestion`; engine = `useAdaptivePracticeSession`,
  view helpers in `lib/simulation-exam-view.ts`), results at `app/sessions/[id]/results`.
- Original question numbers: each paper slot carries `displayNumber` (1..20) and `partNumber`
  (1..k, or null). `lib/simulation-exam-numbers.ts` groups slots by number: the side list has one
  row per number (total points, partly/fully answered), the header and Previous/Next go by number,
  and a split number (Q9, Q19, Q20) shows "Part 1 | Part 2 | Part 3" tabs via `MockExamQuestion`'s
  optional `parts` prop. Results group rows under "Question N — x / y pts" (`groupResultRows`);
  the Review card and options page read `numberedQuestionCount`.
  Counting by number: the open-attempt summary returns `answeredNumberCount` / `partialNumberCount` /
  `numberedQuestionCount` (`countAnsweredNumbers`), Recent Sessions rows use `answeredNumberCount`,
  and the results page / review navigation count via `resultNumberStatus`, `countResultNumbers` and
  `filterResultRowsByNumber` (right = every gradable part right; missed = any part wrong or
  unanswered; self-checked parts ignored).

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

Admin app (`apps/admin/lib/`): fully real, no `mock-data/` directory. The only gaps are the
explicitly-disabled Admin Profile controls noted above (TO-RESOLVE #40) — not mocked, just off.

## Known stale docs

`docs/API-ENDPOINTS.md` lags behind the code in places (e.g. it describes the Study Plan's
`priority`/`topics` as stubbed — real now, wired through `RoadmapService`/`ProgressInsightsService`).
Treat it as historical narrative, not a live contract; verify against the actual controller/
service before trusting it. `docs/TO-RESOLVE.md` was swept and its stale entries marked
`(fixed)`/`(moot)` as of 2026-11-03 (#17, #20, #38, #39) — still worth a skeptical read on
anything not marked, since new drift accumulates between sweeps.
