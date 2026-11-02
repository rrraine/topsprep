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
- **2026-11-02 — Benchmark tab gains "My region" and "My school" groups (further override of
  design rule #1).** Flagged to the developer that this widens the peer comparison the
  2026-10-30 entry allowed for one tab; they chose to add it, with the school and region
  collected. Built as: optional `User.school` (free text, grouped case- and
  spacing-insensitively) and `User.region` (one of the 18 `PH_REGIONS` codes), asked in a new,
  skippable onboarding step 3 and editable in Account › Profile. The Benchmark tab switches between
  All users / My region / My school. Region and school groups show no numbers until at least
  `MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE` (5) other students are in them, so a small group's averages
  can't give away one classmate's score; still aggregate-only, never another student's identity.
- **2026-10-31 — Mock Exam weekly limit removed (behavior change).** The one-attempt-per-Mon–Sun
  -week rule (SRS UC-3.3, `docs/FEATURES.md`, the prototype's "1 of 1 left this week" chip) is
  dropped entirely: students can take as many Mock Exams as they want. The only remaining
  constraint is that one attempt can be in progress at a time — starting again resumes the open
  attempt. The developer was told the prototype itself shows the weekly limit and chose to remove
  it anyway. The weekly "Mock Exam" notification stays as a once-a-week nudge (only when no
  attempt started that week), reworded so it no longer implies a limit.
- **Pre-assessment from a JSON file (2026-11-01):** the Diagnostic is a fixed 20-question MCQ
  set in `apps/api/src/content-bank/pre-assessment/pre-assessment.json`, tagged by domain (M1–M4)
  with per-question points; questions and options shuffled per student (stable across reloads);
  an "I don't know" choice scores 0; taken once. Production serves it only when every item is
  `reviewStatus: "approved"` (design rule 3); development serves pending items with a banner.
  Each domain's clamped score (0.05–0.95) is the BKT prior for every topic in it.
- **2026-11-01 — Official TOPCIT exam dates stay hard-coded (no scraping, no admin table yet).**
  `DEFAULT_EXAM_DATE_OPTIONS` (`packages/ui/src/constants/onboarding.constant.ts`) holds one
  official date, Nov 26, 2026, updated by hand when a new date is announced. Passed dates are
  hidden automatically. Onboarding step 1 and Account → Study Goal also offer "Pick another date"
  (any date from today up to 5 years ahead, saved to the same `User.targetExamDate`) and "Not sure
  yet". Scraping the official site was rejected as fragile for ~2 dates a year; an admin-managed
  exam-dates table remains the option if hand-editing becomes a burden.

- **Library card descriptions + Targeted session names (2026-11-03):** a Library Subtopic
  card's one-line description is built from the Topic's own Subtopic names (`Covers: A, B, C +2
more`) instead of a new `Topic.description` column, so no new syllabus copy is written (rule
  #4). A Targeted session in Recent sessions is named by its Topic name (`Name +N more` when
  several), not its Subsection's; falls back to `Targeted practice`.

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
- **Practice Results — skipped questions and topic breakdown (2026-11-01):** a Zen/Study
  Area/Targeted session's Results list every question the student was given, not just answered
  ones — skipped ones show as `status: 'unanswered'` ("Not answered", 0 points, reviewable with
  the answer key) and count toward the score ring's total at 0 points; mastery is untouched since
  no response is recorded. TARGETED Results add `topicDeltas` — one row per chosen topic with its
  mastery change (same rule as the domain rows) plus "N of M correct"; a chosen topic with
  nothing answered is muted "Not answered in this session". Derived, no extra storage.
- **`GET/POST /student/pre-assessment` (2026-11-01):** replaces `GET /student/practice/diagnostic-items`
  and `POST /student/practice/sessions/:id/diagnostic-responses`. Error codes:
  `PRE_ASSESSMENT_VERSION_CHANGED` (409), `PRE_ASSESSMENT_ALREADY_COMPLETED` (409),
  `PRE_ASSESSMENT_NOT_REVIEWED` (503).

## DATABASE

- **`PracticeSession.servedItemIds` (2026-11-01):** a `uuid[]` column (default empty) recording,
  in order, every item the server handed out for a Zen/Study Area/Targeted session (appended by
  `next-items`). Results use it to list skipped questions; sessions from before the column just
  list their answered items, as before. Chosen over recording skips as misses on finish, which
  would have lowered mastery for questions never attempted.
- **`DiagnosticResult` (2026-11-01):** one row per user (`@unique userId`) storing responses
  (choice or idk, time per question), domain scores computed at submit, totals and the
  question-set version/form. Replaces DIAGNOSTIC-mode practice sessions for the pre-assessment.
