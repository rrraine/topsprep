# CLOSED_DECISIONS

Log of decisions the developer made when the agentic AI asked them to choose. See
`.claude/CLAUDE.md` ("Logging developer decisions").

## BACKEND

- **2026-10-29 — Pebble handoff implementation: test interface architecture.** Build one shared
  `QuestionRenderer` (question text, examples, answer types, feedback) plus two layouts — Zen
  (covers Zen, the diagnostic, targeted sessions and the read-only view) and Mock — instead of a
  single `TestSession` shell per `BUILD_SCREENS.md` §5.7. Chosen over a full single-shell rewrite
  to limit regression risk while still removing the duplication between
  `practice-zen/*`, `mock-exam/*` and the stand-alone diagnostic quiz.
- **2026-10-29 — Pebble handoff implementation: legacy screen removal.** Delete `/concepts`, the
  `/practice/zen/{mcq,short-answer,programming,diagramming}` demo pages (and their stub APIs/
  hooks), `/mission` and `/practice/coming-soon` as part of the handoff build-out — all are
  superseded by Library (S11) and the shared test interface, per `BUILD_SCREENS.md` Phase 0 rule
  6 and the `README.md` open-items list.
- **2026-10-30 — Dashboard Benchmark tab: overrides non-negotiable design rule #1.** The
  prototype's Dashboard Benchmark tab ("Top 29% of all users", a score-distribution curve vs.
  every student's Mock Exam score) is peer/cohort comparison, which
  `.claude/CLAUDE.md` design rule #1 says never to build ("no leaderboards, rankings, peer/cohort
  comparison, ever"). Flagged to the developer before building it; they explicitly chose to
  implement it exactly as shown, overriding the rule for this one tab. Built as an aggregate-only
  computation (a percentile rank and anonymized score distribution) — no other student's identity,
  individual score, or any other per-student field is ever returned to the client.
- **2026-10-31 — Mock Exam weekly limit removed (behavior change).** The one-attempt-per-Mon–Sun
  -week rule (SRS UC-3.3, `docs/FEATURES.md`, the prototype's "1 of 1 left this week" chip) is
  dropped entirely: students can take as many Mock Exams as they want. The only remaining
  constraint is that one attempt can be in progress at a time — starting again resumes the open
  attempt. The developer was told the prototype itself shows the weekly limit and chose to remove
  it anyway. The weekly "Mock Exam" notification stays as a once-a-week nudge (only when no
  attempt started that week), reworded so it no longer implies a limit.

- **2026-10-31 — apps/api fallout from the questions/review-queue/session schema rewrite.**
  Rewrote `content-bank/`, `progress-sync/`, `mock-exam/`, `student/`, `roadmap/`, `admin/`,
  `auth/`, `notifications/` to compile and pass against the new schema (0 `tsc` errors outside one
  pre-existing, unrelated vitest-mock-typing issue in `prisma-exception.filter.spec.ts`; all 409
  tests across 43 files pass). Notable judgment calls made while doing this, not separately
  confirmed with the developer: `Domain.code` (`M1`–`M4`) is now always derived as `` `M${domain.id}` `` — relies on the seed script's fixed M1→4 insertion order, never stored; the Diagnostic
  Assessment flow (`recordDiagnosticResponses`, `listDiagnosticItems`, the
  `/practice/diagnostic-items` and `/practice/sessions/:id/diagnostic-responses` routes) is deleted
  outright, not just disabled, since `SessionMode.DIAGNOSTIC` is gone; `explainItem`'s three-step
  cascade (authored → `ItemExplanation` cache → AI Gateway) collapses to two steps (stored
  `aiExplanationText` → AI Gateway), since there's no more cache table and explanations are meant
  to be generated at authoring time now; Zen/Targeted item routing's difficulty-distance step
  (`item-routing.util.ts`) is dropped entirely, since `Question.difficulty` no longer exists —
  routing now only prefers items not answered recently; Mock Exam's paper-type weighting keeps only
  MCQ/SHORT_ANSWER/DESCRIPTION (`CRITICAL_THINKING` still has no paper slot, same as before;
  `PERFORMANCE`'s old 48% weight share is simply absorbed by the shortfall-redistribution the
  blueprint already had, not reassigned to another type). **Known gap, not resolved:**
  `QuestionDraft` has no `mcqOption`/`modelAnswer`/`contextBlock` relations (per the schema as
  specified), so `ContentBankService.createItem` silently drops a draft's type-specific content
  (options, model answer text, context block) when `status` isn't `'published'` — flagged in code
  with a `KNOWN GAP` comment; revisit if/when the schema grows a place to stash that.

- **2026-11-01 — apps/admin fallout from the questions schema rewrite.** `packages/ui`'s `main`/
  `types` point straight at `./src/index.ts`, so any consumer (here, `apps/admin`) type-checks the
  _entire_ barrel's dependency graph, not just what it imports — fixing `apps/admin` meant fixing
  all of `packages/ui`, including student-only components (`practice-zen/*`), as a side effect
  (confirmed with the developer before starting: "Fix apps/admin fully now"). Rewrote
  `AddQuestionModal`/`ImportCsvModal`/`ContentBankTable` for the new type set (dropped `difficulty`
  and `performance` entirely, added `critical-thinking` with its model-answer-text + score
  fields); deleted `RubricEditor`/`ReferenceDiagramUpload`/`TestCasesUpload` (Performance-only,
  unused elsewhere). `DiagrammingPractice`/`ProgrammingPractice` (student-only, Performance-only)
  are now permanently unreachable — no question type routes to them — but were left in place
  rather than deleted, since removing them would mean editing `apps/student`'s routing too, out of
  scope for this pass; their `AiExplanationPanel` request now sends `itemType: 'description'` as a
  placeholder, flagged in code. `KnowledgeMapGraph`/`KnowledgeMapPanels` show a topic/section's
  1-based position within its parent now instead of `Section.code`/`Topic.code` (both removed from
  the schema). 0 `tsc` errors in `apps/admin`/`packages/ui`; `apps/api`'s 409 tests still pass
  unaffected. Side effect: `apps/student`'s own error count dropped from 104 to 43 just from the
  shared `packages/ui` fixes, though student itself is still a separate, not-yet-done pass.

## API-ENDPOINTS

- **2026-10-29 — Pebble handoff implementation: route map.** Keep the student app's existing
  routes (`/practice`, `/practice/zen`, `/sessions/[id]/results`, `/profile`) rather than renaming
  to `SCREEN_SPECS.md`'s suggested paths (`/review`, `/session/zen`, `/session/:id/results`,
  `/account/:tab`). Only new route added: `/account/[tab]` for S14 (Profile/Study Goal/Settings/
  Privacy), since no existing route covers it. `/profile` redirects to `/account/profile`.
- **2026-10-29 — Pebble handoff implementation: screens with no backing data.** Several S5/S13/S14
  elements have no backend support yet (per-day study plan lessons, weekly focus, mock score
  history/range/trend, focus-area storage, notification prefs/reminder time, report-a-problem,
  delete account, CSV/PDF export). Decision: frontend only — ship these screens against typed mock
  data in `apps/student/lib/mock-data/`, each file flagged `// MOCK: backend endpoint not built
yet`, swappable for a real endpoint later without touching the component layer. No new Prisma
  migrations or NestJS endpoints in this pass.
- **2026-10-30 — Reopened for S5/S13/S14: real backend built.** Supersedes the 2026-10-29 entry
  above for every item except CSV/PDF export (still a client-built CSV — no real "scores, sessions
  and study plan" export endpoint). Mock Exam score history/range/trend and the biggest-gain-topic
  card now come from `GET /student/mock-exam/history` (`MockExamService.getHistory`), sourced from
  the existing `MockExamReport`/`MasterySnapshot` tables — no new schema. Study Plan's per-day
  lessons and weekly focus are new fields (`todayQueue`, `weekdayLessonCount`, `weeklyFocus`) on
  the already-real `StudyPlanOverview`/`RoadmapService.buildStudyPlan` — also no new schema; this
  also wired `/study-plan` to that endpoint for the first time (the Pebble rebrand had left it
  unconnected). The Diagnostic now starts a real `DIAGNOSTIC` session and fetches a stratified MCQ
  sample via `GET /student/practice/diagnostic-items` (`ContentBankService.listDiagnosticItems`),
  with `POST .../diagnostic-responses` grading server-side against the real answer key instead of
  trusting a client-supplied `isCorrect` (closes docs/TO-RESOLVE.md #38) — real MCQ content import
  (`pnpm import:mcq-items`) is a separate, deliberately deferred follow-up, so the Diagnostic stays
  non-functional in practice until that runs. Account Settings: notification prefs are a new
  **Student-only** `StudentNotificationPreference` table (`GET/PUT /student/notifications/
preferences`) — does not close Admin's identical gap (docs/TO-RESOLVE.md #40); report-a-problem
  is a new, minimal, store-only `support/` module (`POST /student/report-problem`, no triage
  workflow or Admin review UI); delete-account is a soft-delete/anonymize
  (`DELETE /auth/account`, `User.deletedAt` — scrubs email/name/password/googleId, keeps
  session/response history intact, since both are `onDelete: Restrict` from `User` by design).
- **Mock Exam attempt payload for the prototype exam screen (2026-10-31):** header "Test date"
  = the attempt's start date (`meta.startedAt`); "Session no." = the student's Nth Mock Exam,
  counted like "Mock Session #N" (`meta.sessionNumber`); timer total = `meta.totalSeconds`; each
  question carries its real content-bank `points`, `typeLabel`, `subjectCode`/`subjectName`.
  Scope: the exam-taking screen only (`/practice/mock-exam/[attemptId]`).

## DATABASE

- **2026-10-31 — Questions/review-queue/session schema rewrite.** Renamed `PracticeItem` →
  `Question`, `ItemDraft` → `QuestionDraft`, `ItemResponse` → `QuestionResponse`, `ItemType` →
  `QuestionType`; dropped `Subtopic`, `ItemExplanation`, `ItemOrigin`. Confirmed with the
  developer: (1) `PERFORMANCE` (`CODING`/`UML_DIAGRAM`/`CASE_ANALYSIS`) is cut from
  `QuestionType` — `execution/` (Judge0) and draw.io have no backing item type until/unless this
  is revisited; (2) `QuestionDraft` drops the submitter/reviewer/notes/timestamp audit trail
  `ItemDraft` had — `status` is now its only workflow state; (3) `User.password` stays nullable
  (Google-only accounts still have no password) despite the pasted spec's `NOT NULL`; (4)
  `User.firstName`/`lastName` are now required (changed from nullable-until-onboarding). Also
  confirmed: `SessionMode` drops `DIAGNOSTIC` and `STUDY_AREA` (only `TARGETED`/`ZEN`/`MOCK_EXAM`
  remain), and `PracticeSession` drops `topicId` (Study Area's attach point) and
  `timeLimitSeconds` (Mock Exam's 150 min is now fixed in app code, never stored) — this directly
  supersedes the 2026-10-30 BACKEND entry's real `DIAGNOSTIC` session flow, which is now dead
  until/unless Diagnostic Assessment is reintroduced. `QuestionResponse` also drops
  `countsTowardMastery`/`gradingDetail` (no developer confirmation sought on this one specifically
  — inferred from the pasted full-table replacement, same as the draft audit-trail cut).
  Syllabus taxonomy (`Domain`/`Section`/`Subsection`/`Topic`) drops `code`/`displayOrder`
  throughout, drops `Topic.referenceUrl` (design rule #4's link-out has no column anywhere now),
  and adds a placeholder `description` on `Section`/`Subsection` (`seed.ts`'s
  `PLACEHOLDER_DESCRIPTION`, no real text exists yet). New `RegistrationDate`/`CompetencyLevel`
  lookup tables back `User.targetExamDate`/`goalCompetencyLevel` (replacing a free date and a
  1–5 CHECK). Also fixed two latent bugs in already-applied migrations
  (`20261031040000`/`20261031050000`) that would have broken `migrate deploy` on any fresh
  database — a `RENAME CONSTRAINT` that should have been `RENAME INDEX`, and a `DROP CONSTRAINT`
  ordering issue — and reset the local dev DB (with developer consent) to pick up the fix.

- **2026-11-02 — `Question`/`QuestionItem`/`QuestionDraft` class-table-inheritance split.**
  Requested by the developer to fix a known gap: `QuestionDraft` (the 2026-10-31 rewrite's shape)
  duplicated `Question`'s content columns but had no `mcqOption`/`modelAnswer`/`contextBlock`
  relations, so a draft silently lost its type-specific content until promoted. Restructured so
  `Question` is the shared content parent for both published and in-review rows (no column
  changes to `Question` itself, just two new reverse relations); added `QuestionItem` (`id` only,
  shared PK) marking a `Question` as the real admin-approved/published bank item; trimmed
  `QuestionDraft` to `id` + `status` only (shared PK, no more domain/topic/type/text/explanation/
  score duplication, no own `createdAt`/`updatedAt` — `Question`'s cover both). Removed the
  `questionDrafts` reverse relation from `Domain`/`Topic` (no longer has `domainId`/`topicId`).
  `QuestionResponse`/`MockExamItem` deliberately keep pointing at `Question.id`, not
  `QuestionItem.id` — a response/mock-exam-slot must stay valid historical data even if the
  question's publish state later changes. Introduced `PUBLISHED_QUESTION_FILTER` (`@topsprep/db`,
  `{ questionItem: { isNot: null } }`) as the one mechanism every "published-only" read of
  `Question` spreads into its `where` — content-bank.service.ts's `fetchQuestions`/
  `getStudentItems`/`getGradableItems`/`listMockExamCandidates`/`getContentBankTotals`/
  `listItemsCreatedSince`/`getContentStats` and the Topic-relation-nested
  `listTopicsWithItemCounts`/`listSyllabusTopicsInOrder`/`listLibraryTopics`, plus
  progress-sync.service.ts's `routeNextItemIds`/`routeTargetedItemIds` — since `Question` now
  physically holds draft/rejected content too and no longer implicitly means "published" by
  virtue of being a separate table. One exception pivots instead of filtering:
  `getExplanation` now queries `QuestionItem.findUnique` (a bare `findUnique` can't take a
  relation filter). No `review-queue/` module exists yet — this is schema-only + the minimum
  adaptation of existing `content-bank.service.ts`/`progress-sync.service.ts` code to keep
  working correctly; no approve/reject endpoint was built. Both `questions`/`question_drafts`
  tables were empty at migration time — no data migration needed. The generated migration
  (`20261102201738_question_item_class_table_inheritance`) bundles this with several previously
  un-migrated schema edits from the same session (the `code` columns on `Domain`/`Section`/
  `Subsection`/`Topic`, `ReportedProblem.isResolved`, `MockExamReport`'s `narrative`/`model`
  removal) — all confirmed empty tables, no data loss.
