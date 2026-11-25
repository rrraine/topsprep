# TOPCIT Simulation Exam Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new Review-page card, "TOPCIT Simulation Exam", that runs a fixed, ordered paper of practice questions written in TOPCIT's style, scored in raw points, where the student first chooses instant-or-end feedback (default instant) and no-time-limit or a time limit (default none).

**Architecture:** A simulation attempt is a `TARGETED` `PracticeSession` whose `config` carries `simulationExamId` (no new enum value, no new session column), exactly as the Practical Playground carries `practicalOnly`. A new `simulation_exams` / `simulation_exam_items` pair stores the fixed paper (ordered questions with a per-paper points value). The routing function serves the paper in order. Simulation questions are excluded from every other pool by a new pool filter, and simulation attempts never touch mastery. Feedback-at-end and the time limit are enforced on the server for simulation sessions (the current engine only hides them in the browser).

**Tech Stack:** NestJS + Prisma 7.10.0 (`@topsprep/db`), Next.js student app, `@topsprep/ui`, `@topsprep/types`, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-25-topcit-simulation-exam-design.md` (the plan's names win where they differ; see "Deviations from the spec").

## Global Constraints

- **Real TOPCIT question text and answer keys stay out of git.** They live only under git-ignored paths: `docs/TOPCIT Simulation Pre-Assessment Exam Questions.txt`, `docs/Simulation Question Images/` (the source figures) and `packages/db/seed-data/private/` (the import file). Never `git add` them; never write question text into a spec, test, fixture, CHANGELOG, commit message or log. Tests use invented placeholder questions. **Exception (developer decision 2026-11-25, "do the same as the current image import"):** the figure images themselves are copied into the tracked `apps/student/public/question-images/` folder, like every other question image, and referenced as `/question-images/<file>`.
- Design rule 3: imported items are `DRAFT` + `QuestionDraft` only (no `QuestionItem`). Approval of this set is by the developer's chat review; how it is recorded is task 11. No code path may publish without that explicit step.
- Mock Exam rule 5 is unchanged for the real Mock Exam. A simulation session is `TARGETED`, never `MOCK_EXAM`.
- Schema changes already confirmed (`CLOSED_DECISIONS.md` DATABASE 2026-11-25); the task that edits `schema.prisma` must still produce the CLAUDE.md schema report afterwards.
- Raw points only: show `earned / paper total` and a percentage. No TOPCIT level, no `readinessEstimate`.
- Defaults: feedback = instant after each question; time limit = none. Time-limit choices for this exam: **60, 90, 120, 180 minutes**.
- No gamification, no leaderboard or percentile. AI only through `ai-gateway/`.
- Conventions: explicit return types, JSDoc, constants in `constants/`, no `console.log` (scripts use `console.warn`/`console.error`), commit `[MODULE] <type>: <Sentence case>`, Husky never bypassed.

## Review Focus

- A refresh, tab close or `pagehide` must not submit a simulation attempt (the current engine submits on `pagehide`).
- `check = 'end'`: the API response for a simulation answer must contain no answer key, explanation, correctness or per-item score until the attempt is completed (today only the browser hides it).
- Time limit: answers after the limit are rejected by the server; the timer survives a reload (derived from `startedAt`).
- Simulation questions never appear in Zen, targeted, Playground, Mock Exam, library, study-plan totals or admin "published" counts used for those pools; simulation responses never change `MasteryEstimate`/snapshots or the pre-assessment/Mock Exam recompute.
- A student who skipped or never opened a question still sees the paper total as the denominator.
- Points per paper item (e.g. 50 or 20) are honoured by grading, reveal, results and the skipped-question path.

## Deviations from the spec

- No `questions.simulation_exam_id` column: membership is the `simulation_exam_items` row (unique on `question_id`); the pool filter is `simulationExamItems: { none: {} }`. Smaller schema, same effect.
- Time options are simulation-specific (60/90/120/180), not Zen's 5-60.
- Uneven multi-part questions are split into separate linked questions, because sub-question points are always equal shares. Q9 (10/20/20) and Q20 (40/30/30) split like Q19; the even ones (Q3, Q4, Q8, Q14, Q18, 2 parts each) stay multi-part.
- Figures follow the existing image convention (tracked `public/question-images/`, path `/question-images/...`): the importer copies them from the private source folder, as the Pebble importer does. No external hosting.

---

### Task 1: Schema — the fixed paper

**Files:** Modify `packages/db/schema.prisma`; Create the migration via `pnpm --filter @topsprep/db migrate:dev` (local DB only); Modify `packages/db/src/index.ts` exports if needed; Modify `docs/SCHEMA-CHANGES.md`.

**Interfaces:**

- Produces: models `SimulationExam { id uuid, name, createdAt }` (`@@map("simulation_exams")`) and `SimulationExamItem { id uuid, examId FK onDelete Cascade, questionId FK onDelete Restrict @unique, position Int, points Int }` (`@@unique([examId, position])`, `@@map("simulation_exam_items")`); `Question.simulationExamItem SimulationExamItem?`.

- [ ] **Step 1:** Write the models above with doc comments (position starts at 1; `points` is the paper value shown and scored for that item). CHECK `points > 0` and `position > 0` added by hand in the migration; list both in `docs/SCHEMA-CHANGES.md` §7a-style bullet.
- [ ] **Step 2:** Local DB only: confirm `DATABASE_URL` is localhost, run `migrate:dev --name simulation_exam`, then `generate && build`. Never run against Neon.
- [ ] **Step 3:** Produce the CLAUDE.md schema report (tables, constraints, migration name/status, commands run, downstream types) in the task report.
- [ ] **Step 4:** Commit `[DB] feat: Add the simulation exam paper tables`.

### Task 2: Pool exclusion

**Files:** Modify `packages/db/src/published-question-filter.ts` (add `POOL_QUESTION_FILTER`), `packages/db/src/index.ts`, and the pool sites in `apps/api/src/content-bank/content-bank.service.ts` and `apps/api/src/progress-sync/progress-sync.service.ts`; Test: a spec per changed site.

**Interfaces:**

- Produces: `export const POOL_QUESTION_FILTER: Prisma.QuestionWhereInput = { ...PUBLISHED_QUESTION_FILTER, simulationExamItem: { is: null } }`. `PUBLISHED_QUESTION_FILTER` itself is **not** changed (`getStudentItems`/`getGradableItems` must still serve simulation questions).

- [ ] **Step 1:** Failing tests: a published simulation question is absent from Zen routing, targeted routing, the practicalOnly count, Mock Exam candidates, library topics/questions, `listTopicsWithItemCounts`, `getContentBankTotals`/`getContentStats`, and present in `getStudentItems`, `getGradableItems` and the admin list/review-queue reads.
- [ ] **Step 2:** Swap `POOL_QUESTION_FILTER` into the pool sites listed (content-bank.service ~614/622 only if student-facing — leave the admin list on the published filter; ~1069, 1123, 1295, 1345, 1422, 1442-1446; progress-sync ~651, 1594, 1676-1678). Pre-assessment uses fixtures, no change.
- [ ] **Step 3:** Run api tests; commit `[CONTENT-BANK] feat: Keep simulation questions out of every other pool`.

### Task 3: Mastery and stats isolation

**Files:** Modify `apps/api/src/progress-sync/progress-sync.service.ts` (`recordPracticeResponse`, `completeSession`, `loadTopicObservations`, `getPracticeOnlyMasteryEstimates`, `getAnswerStatsSince`, `getTopicsCompletedToday`, `getAnsweredItemCountsByTopic`), `packages/types/src/interfaces/library.interface.ts` (`PracticeConfig.simulationExamId?: string`); Test: progress-sync specs.

**Interfaces:**

- Produces: `isSimulationConfig(config: unknown): config is { simulationExamId: string }` (next to `isPracticalOnly`).

- [ ] **Step 1:** Failing tests: answering/revealing in a simulation session creates the `QuestionResponse` but no `MasteryEstimate` change and returns no mastery; `completeSession` writes no snapshots for it; `loadTopicObservations` (used by Mock Exam recompute and pre-assessment recompute) ignores responses whose session config has `simulationExamId`; answer-stats/topic-completed/answered-count reads ignore them. Streak/active-day counts **do** still count a completed simulation session (decision: it is study activity).
- [ ] **Step 2:** Implement. Derive the flag from the session's `config` inside the same transaction as `questionResponse.create` (select `config` there). Filter the listed reads with the config JSON path.
- [ ] **Step 3:** Commit `[PROGRESS-SYNC] feat: Keep simulation attempts out of mastery and answer stats`.

### Task 4: Start, fixed-paper routing and per-paper points

**Files:** Modify `apps/api/src/student/dto/start-practice-session.dto.ts`, `progress-sync.service.ts` (`startSession`, `routeTargetedItemIds` ~1661, `getSessionResponseDetails`, `completeSession`), `apps/api/src/content-bank/grading/grading.service.ts` + `item-content.util.ts` (points override), `apps/api/src/student/student.service.ts` (`submitPracticeResponse`, `revealPracticeItem`, `skippedQuestionMaxPoints` path); Create `apps/api/src/student/simulation-exam.util.ts`; Test alongside.

**Interfaces:**

- Consumes: Task 1 tables, Task 3 `isSimulationConfig`.
- Produces: `PracticeConfig` accepts `{ simulationExamId, check, timeLimitMin, count, types: [], domain: '', subtopicIds: [] }` where `timeLimitMin` for a simulation may be `0 | 60 | 90 | 120 | 180` (widen the type and DTO `@IsIn` for simulation only; unknown keys must survive the global `ValidationPipe`, check the pipe settings and add a real-pipe test like the `practicalOnly` one); `loadSimulationPaper(prisma, examId): Promise<{ questionId; position; points }[]>`; `GradingService.grade(item, answer, options?: { maxPoints?: number })`; session summary gains `paperTotalPoints`.

- [ ] **Step 1:** Failing tests: starting a simulation session 400s when the exam id is unknown or has no items; `config.count` is forced to the paper length; `routeTargetedItemIds` returns paper items in `position` order, skipping answered/served ones and never applying pool filters; grading with `maxPoints: 20` caps the score at 20, uneven descriptive parts still split the override evenly; `revealPracticeItem` and skipped items use the paper points; `getSessionResponseDetails` lists the whole paper in order; `completeSession` for a simulation treats every paper item as viewed (unopened questions still appear, at 0).
- [ ] **Step 2:** Implement the above; `maxPoints = override ?? maxPointsFor(content)`; `QuestionResponse.maxPoints` stores the override.
- [ ] **Step 3:** Commit `[PROGRESS-SYNC] feat: Run a fixed simulation paper in a practice session`.

### Task 5: Server-enforced feedback timing and time limit

**Files:** Modify `student.service.ts` (`submitPracticeResponse`, `revealPracticeItem`, `assertReviewable`), `progress-sync.service.ts` (`assertPracticeSessionOpen`, session summary adds `startedAt` and `timeLimitMin`), `packages/types` (`PracticeResponseResult`, `PracticeSessionSummary`), the student client types; Test alongside.

- [ ] **Step 1:** Failing tests (simulation sessions only; Zen/targeted behaviour must not change): with `check: 'end'`, a graded answer returns the accepted-and-saved acknowledgement but **no** `reveal`, `explanation`, `isCorrect`, per-item points or feedback; the Results/review reads for that session are refused (403) while `IN_PROGRESS`; after completion everything is returned. With `timeLimitMin > 0`, answers and reveals after `startedAt + limit` (+ a 30 s grace constant) are rejected with a clear message, and `completeSession` is still allowed; with `check: 'each'` behaviour is unchanged.
- [ ] **Step 2:** Implement; widen `PracticeResponseResult` fields as optional only for the withheld case and make `applyGradedResult` in the student app tolerate their absence.
- [ ] **Step 3:** Commit `[STUDENT] feat: Enforce feedback timing and the time limit on the server for simulation attempts`.

### Task 6: Results — raw points out of the paper total

**Files:** Modify `apps/api/src/student/session-result.util.ts` (`MODE_TITLE`/`sessionResultTitle`: "TOPCIT Simulation Exam #N", numbered among simulation sessions only, like the Playground), `packages/types` (`SessionResult`: `paperTotalPoints?: number`; `PracticeSessionMode` gains `'TOPCIT Simulation Exam'`), `apps/student/lib/practice-api.ts` (`VALID_SESSION_MODES`: add the new label **and** the missing `'Practice'` label — pre-existing bug), `apps/student/app/sessions/[id]/results/page.tsx` + `q/[index]/page.tsx` (denominator = `paperTotalPoints` when present; percentage line), `toRecentSession` label; Test alongside.

- [ ] **Step 1:** Failing tests: title/numbering util; a session where the student answered 1 of 26 questions shows `earned / 510` not `earned / answered-max`; a simulation result with ungraded (AI-failed) items keeps the paper total as the denominator and flags how many were not graded; no level/readiness text appears.
- [ ] **Step 2:** Implement; commit `[STUDENT] feat: Show simulation results in raw points out of the paper total`.

### Task 7: Student entry, options screen and host behaviour

**Files:** Create `apps/student/app/practice/simulation/page.tsx` (options + start), `apps/student/lib/simulation-exam.ts` (+ spec: `buildSimulationConfig(examId, { check, timeLimitMin })`, `SIMULATION_TIME_LIMIT_OPTIONS = [0, 60, 90, 120, 180]`, defaults `{ check: 'each', timeLimitMin: 0 }`); Modify `apps/student/app/practice/page.tsx` (new `PracticeModeCardWide` in `<div id="r-simulation">` between `#r-practical` and `#r-recent`), `apps/student/lib/guided-tours.constant.ts` (new step), `AdaptivePracticeHost.tsx`, `use-adaptive-practice-session.ts`, `apps/api` exam list endpoint `GET /student/simulation-exams` returning the single available exam `{ id, name, itemCount, totalPoints }` (404/empty state when none is published).

**Interfaces:** Consumes Tasks 4–6. Reuse `PbChoiceGridCell`/`PbRadioCard` from `@topsprep/ui` as `practice/setup/page.tsx` does; copy "After each question" (default) / "At the end"; time grid "No time limit" (default) + the four options.

- [ ] **Step 1:** TDD the config builder spec. Implement the endpoint, card (copy: title "TOPCIT Simulation Exam", eyebrow "TOPCIT-style paper · Raw points", chips "Fixed paper" / "Choose your feedback and timer"), options page (Start → `startPracticeSession('TARGETED', config)` with the same single-start guard as `/practice/practical`; empty/error states; "Back to Review"), tour step.
- [ ] **Step 2:** Host/hook changes **for simulation sessions only**: no `pagehide` completion and a `beforeunload` warning; timer remaining = `limit - (now - session.startedAt)` (survives reload) and at 0 the host completes; `revealFeedback` also driven by the server withholding; the question grid/sidebar lists all paper questions; show practical diagram/code answer screens already built.
- [ ] **Step 3:** Commit `[STUDENT] feat: Add the TOPCIT Simulation Exam card, options screen and attempt behaviour`.

### Task 8: Resume with prior answers

**Files:** Modify `use-adaptive-practice-session.ts` (`resumeOrStart`), `AdaptivePracticeHost.tsx`, `practice-session-api.ts`; `apps/api` session summary (`answeredItemIds` already returned) plus a read of the student's saved answers for the session (`getSessionResponseDetails` or a new light route restricted to the owner and to `IN_PROGRESS` + `check: 'each'` or own answers only — never the key for `check: 'end'`).

- [ ] **Step 1:** Failing tests (pure helper: merge the saved answers into the paper state). Implement: reopening an `IN_PROGRESS` simulation session restores the whole paper with each already-answered item shown as answered (with feedback only if the session is `check: 'each'`), unanswered ones open, and the timer correct.
- [ ] **Step 2:** If this proves disproportionate, stop and report: the fallback is Task 7's `beforeunload` warning only (a reload then abandons the attempt after the 6 h sweep). Do not ship a half-working resume silently.
- [ ] **Step 3:** Commit `[STUDENT] feat: Resume an in-progress simulation attempt with its answers`.

### Task 9: Private importer and the paper

**Files:** Create `packages/db/src/import-simulation-exam.ts` + `simulation-exam.util.ts` (+ spec with **invented** placeholder questions); root script `import:simulation-exam`; Modify `docs/CODE-MAP.md`.

**Interfaces:** Input is a private JSON (path argument; refuses a path inside a tracked directory): `{ name, items: [ { position, points, topicCode, type: 'multiple-choice'|'short-answer'|'description'|'critical-thinking', question, ...type fields as `CreateContentBankItemInput`(options/correctAnswer, shortAnswer.answers, description.modelAnswerText, criticalThinking.modelAnswerText, criticalThinkingScore), practicalKind?/modelDiagramXml?, context?: { type:'text', ... } | { type:'image', sourceFile (a file under the private source folder, copied to`apps/student/public/question-images/simulation-<name>.png`; stored `imagePath`is`/question-images/simulation-<name>.png`), altText } } ] }`.

- [ ] **Step 1:** TDD validation (duplicate/missing positions, `points` ≤ 0, unknown topicCode, image source file missing or not a PNG/JPG, MCQ answer not among options, sub-question markers/model-answer parts mismatch). Implement one transaction: create the `SimulationExam` (idempotent by name), each question as `DRAFT` + `QuestionDraft` (no `QuestionItem`), the `SimulationExamItem` rows; reuse the content-bank child-create logic by exporting it from one place (do not copy the practical importer's NUL-prone key; use `JSON.stringify`).
- [ ] **Step 2:** Local dry run with the invented fixture file (never the real set): drafts created, none published, second run is a no-op, bad entry aborts everything; clean the rows up.
- [ ] **Step 3:** Commit `[DB] feat: Import a private simulation exam paper as drafts`.

### Task 10: Real content and answer key (controller task, in chat, not committed)

- [ ] **Step 1:** Convert the 20 questions (figures: Q4 circular seating, Q15 critical path; Q18's missing scenario is a **team-written supplement** marked as such) into the private JSON under `packages/db/seed-data/private/`, splitting Q9 and Q20 per part and Q19 into activity diagram / ERD / SQL (points 30 / 50 / 20), keeping each question's paper points. Q20 part 2's "Functional requirement" is read as "Performance requirement". Draft the model answers (Q15 answer: G–H–I–F = 13).
- [ ] **Step 2:** Post the answer key to the developer in chat in batches; revise until approved. Nothing is imported or published before approval.
- [ ] **Step 3:** Copy the two figures (Q4, Q15) via the importer; the committed image files are the only real-exam artefact in git (developer decision above).

### Task 11: Approval, publish step, docs and verification

**Files:** Modify `CHANGELOG.md` (`Student` line, `(PR #N)` filled when the PR exists), `docs/CODE-MAP.md`, `CLOSED_DECISIONS.md` (record how the chat approval was applied), `docs/SCHEMA-CHANGES.md`, `docs/DATA-MODEL.md` (provenance note for simulation-set items); Create `packages/db/src/publish-simulation-exam.ts` (explicit, per-exam, refuses unless every item is `DRAFT`, logs who approved and when; the only code that creates `QuestionItem` for the paper).

- [ ] **Step 1:** TDD the publish script (refuses a partly-published or empty paper; idempotent; leaves other drafts alone). Update docs; `pnpm changelog:check`.
- [ ] **Step 2:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build`; `/review-changes` and `/regression-check`; fix findings.
- [ ] **Step 3:** Browser verification on a **local** DB with the invented fixture paper (never the real questions in shared environments before approval): card placement, options defaults, instant vs end feedback (confirm the network response carries no key under "end"), time limit and reload timer, reload resume, results denominator, nothing leaking into Zen/Playground/Mock Exam, mastery unchanged. Report PASS/FAIL per check.
- [ ] **Step 4:** Commit `[DOCS] docs: Record the TOPCIT Simulation Exam`; final whole-branch review on the most capable model.
