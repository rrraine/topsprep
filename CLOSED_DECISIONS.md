# CLOSED_DECISIONS

Log of decisions the developer made when the agentic AI asked them to choose. See
`.claude/CLAUDE.md` ("Logging developer decisions").

## OPEN

Decisions flagged to the developer but not yet settled either way — revisit before closing them
out into the dated sections below.

- **Study Plan's Week/All session lists paginate client-side only; a paginated `topics` endpoint
  is still an open option, not decided against.** The Week/All scopes (`study-plan/page.tsx`)
  project every future day from `StudyPlanOverview.topics` (the full ranked plan, already fetched
  whole in one `study-plan/overview` call). Asked the developer whether to also add backend
  pagination (a new/changed endpoint returning `topics` page-by-page, so the client only fetches
  what it renders) versus UI-only paging (render a page of day-groups at a time from data already
  in memory, with numbered page buttons — 3 day-groups per page via `PbPagination` — and no
  network change). For now: **UI-only paging** —
  `topics` is bounded by the whole TOPCIT syllabus (not large), and backend pagination only pays
  off once the list grows enough to matter, or once `topics` is split out of the overview payload
  so paginating it actually reduces bytes/DB work (today it's needed in full anyway for
  `priority`/the Roadmap page's `plan.topics`). Reopen if the syllabus/topic count grows
  materially, or if `RoadmapService.buildStudyPlan`'s `topics` query becomes a real backend cost.

- **Whether to add a secondary AI API as a fallback when the primary Gemini provider hits its
  free-tier quota — not decided either way.** Raised by the developer after the 2026-11-10
  AI-grading-budget/Mock-Exam-cooldown work landed. `ai-gateway.service.ts` already distinguishes
  quota exhaustion from a transient failure (`isQuotaExhausted`) and degrades gracefully — it flips
  an app-wide `AI_UNAVAILABLE_REDIS_KEY` flag and callers get `succeeded: false`, never a throw —
  and the per-account `chargeAiGradingBudget` pool plus the Mock Exam submission cooldown already
  throttle usage before the quota is hit. Recommended against adding a fallback provider for now:
  a second provider means maintaining two response formats/rate-limit semantics inside
  `ai-gateway/`'s single choke point, plus a second API key/cost line, for a 5-person capstone —
  only worth it if the `AI_UNAVAILABLE` flag is actually observed flipping in practice, not just
  theoretically possible. Reopen if that flag starts flipping in logs/testing.

## BACKEND

- **2026-12-10 — Descriptive/Critical Thinking rubric criteria and weights are now per-question
  customizable; the 5-level scoring scale stays global.** Resolves the open item left by
  `TO-RESOLVE.md` #42 (now marked resolved) when `LeniencyLevel` was removed: an admin authoring a
  Description or non-practical Critical Thinking question can keep the live default rubric
  (`DESCRIPTIVE_RUBRIC`) as-is, or customize it per question — add/remove criteria, edit each
  criterion's label/weight/5-level text — as long as every criterion stays complete and weights
  sum to exactly 100 (`isRubricValid`, `@topsprep/types`). The match-percent thresholds and credit
  table (`RUBRIC_QUALITY_THRESHOLDS`/`RUBRIC_QUALITY_CREDIT`) are untouched and not customizable —
  only criteria/weights move per-item. Storage: a new nullable `ModelAnswer.rubric Json?` column —
  `null` means "grade against the live default," so a question that never customizes its rubric
  automatically picks up any future change to the default, rather than freezing a copy at creation
  time. Admin UI: a `RubricPanel` (`packages/ui/src/components/content-bank/`) at the bottom of the
  Add/Edit Question modal for the two affected types, locked/read-only by default with an Edit
  button to unlock it and a Lock button that only succeeds once the rubric is valid — submitting
  the question (even as `draft`, the lowest-bar status) is blocked otherwise. Diagram/Code
  Practical Playground items are explicitly out of scope — they keep their fixed
  `DIAGRAM_RUBRIC`/`CODE_RUBRIC`. `DescriptionGradingConfig` (the dead singleton from the old
  leniency picker) remains unused and undropped — not resolved here, now tracked on its own as
  `TO-RESOLVE.md` #45.
- **2026-12-07 — Content Bank context-block images upload and read back through the API to
  Backblaze B2 (both directions proxied, bucket kept Private); no more repo-committed image files
  for day-to-day authoring.** The developer wanted admins to attach an image to a question from
  the Admin app, without running an import script or committing a file under
  `apps/student/public/question-images/` (the only path that existed before — see
  `docs/CODE-MAP.md`'s "No `Question` content import tooling" note and the Simulation Exam
  importer, which still uses that path and is unaffected). Converged on this shape through three
  rounds of hitting a real provider/dashboard limit while testing, same day: (1) first built
  against Cloudflare R2 (S3-compatible, free egress) — but R2 requires a card on the account
  before it can be enabled at all, even to stay on its free tier, so switched to Backblaze B2
  (also S3-compatible, free tier needs no card), touching only the storage module's
  config/endpoint; (2) B2 _also_ requires a card, but only to make a bucket **Public** — kept the
  bucket **Private** instead and added `StorageController` (`GET
/api/v1/images/content-bank/:filename`, public/unauthenticated — same posture the legacy static
  files had) to proxy reads through the API, since a Private bucket has no public URL of its own;
  (3) tested the upload itself (presigned direct-to-B2 PUT at the time) and hit a 403 on the
  browser's CORS preflight — B2's dashboard CORS presets only cover download/share operations, not
  uploads, and a custom rule that does needs Backblaze's own CLI tool. Rather than take on that
  tooling dependency (and repeat it per environment/bucket), switched uploads to go through the
  API too: `POST /admin/content-bank/images` (multipart, field `file`) reads the file into memory
  (Multer, size-capped) and forwards it to B2 server-side — a server-to-server call isn't subject
  to browser CORS at all, so no B2-side configuration is needed for uploads, ever, in any
  environment. (Along the way, also found and fixed a real bug: the AWS SDK's newer default
  checksum-signing behavior isn't supported by B2 and had to be disabled —
  `requestChecksumCalculation: 'WHEN_REQUIRED'`.) New `storage/` module (`StorageService`, same
  external-service choke-point pattern as `mail/`, now with its own public controller like
  `auth/`): `AdminContentBankService.uploadImage` validates the file's MIME type, forwards it to
  B2, and returns the resulting URL (on this API's own domain, not B2's) for the Admin app to save
  as the context block's `imageUrl`, exactly like a hand-typed one. **No schema change** —
  `ContextBlockImage.imagePath` already stored any URL; loosened from `https://`-only to
  `http(s)://` so a local-dev API without TLS still validates (`question-child-rows.util.ts`,
  `AddQuestionModal.tsx`). New env vars `B2_ENDPOINT`/`B2_KEY_ID`/`B2_APPLICATION_KEY`/
  `B2_BUCKET_NAME` (required in production, `docs/DEPLOYMENT.md` §3/§5; optional in dev, where the
  Admin app falls back to the old plain URL/path field if left unset) and `API_PUBLIC_URL` (this
  app's own base URL, defaults to `http://localhost:3333`, not boot-checked but must be set for
  real in prod). The B2 bucket itself must be created by hand in the Backblaze dashboard — outside
  this repo, not something the API provisions.

- **2026-12-04 — Published questions can be edited in place, by Admins and Admin reviewers.** Asked
  how editing a live question should work, the developer chose: edit any published question in
  place (not "only if unanswered", and not "edit makes a new version for review"), open to both
  Admins and Admin reviewers. **No schema change.** The question keeps its id and stays published,
  so there is no second approval. It is recorded as an `EDITED` entry in the activity history and
  the other admins are notified (`PUT /admin/content-bank/items/:id`). One guard was added on top:
  once a question has student answers or sits on a Mock Exam paper, its _type_ can't change
  (stored answers wouldn't fit the new type); wording, options, answer key and topic still can.
  Drafts and questions under review keep being edited through the Review queue.

- **2026-12-03 — Existing "draw the diagram" sub-questions: fix both the app and the data; one sub-question asks for either a drawing or text, never both.** 51 published Descriptive/Critical Thinking questions had a sub-question like "Draw the UML class diagram" stored as a written part (`///(n)`), so students got a textbox. Confirmed with the developer: (1) the app treats an unmarked part whose own wording is a plain "draw/create/design … diagram" request as drawn (`classifyDrawnStatement`, `parseSubQuestionPartKinds(..., { infer: true })`), grading against the text model answer when no model diagram exists; a part that also asks for words ("and discuss", "in words", "(describe)") is never auto-drawn; (2) the data is converted with `pnpm convert:drawn-subquestions` (dry run by default, `--apply` to write): the marker `///(n:KIND)` is added and a new draw.io model diagram replaces the text model answer; the 3 mixed parts were split into a drawn and a written sub-question with the points halved; 2 "Draw (describe)" parts were reworded to plain drawing requests. Applied to the dev database on 2026-12-03. No schema change. Rejected alternative: leave the data to admins.

- **2026-12-03 — Mock Exam Submit carries unsaved answers instead of refusing.** A student on a poor connection could not save an answer, and Submit refused while any answer was unsaved, so they were stuck (retry and refresh re-sent the same failing save). Confirmed with the developer: `POST /student/mock-exam/attempts/:id/submit` now takes an optional body `{ answers: [{ questionId, value, language? }] }` holding whatever the browser still has unsaved; the server writes each one (same size/language checks as an autosave, skipped one by one if invalid, nothing written past the deadline plus grace) just before grading. The client also times a save out after 15 s and treats 400/404/413 as permanent rather than retrying forever. **No schema change.** Not done: letting a lost `/auth/refresh` reply be retried (single-use refresh token + `signOutLocally()` on a network error) — raised, the developer chose to leave it for now.
- **2026-12-03 — A sub-question can be answered by drawing a diagram (`///(n:KIND)`).** A
  Descriptive/Critical Thinking question whose sub-question says "draw the UML class diagram" used
  to show a textbox, because an item has one type and only `diagram` items opened draw.io. Confirmed
  with the developer: keep one item and mark the drawn part in the question text — `///(1:CLASS)`
  instead of `///(1)` — with that part's model answer stored as draw.io XML in the same
  `ModelAnswer.modelText` slot a written part uses. **No schema change.** The student answer stays
  one packed string (`Question 1:` / `Question 2:`), the drawn part's slot holding its draw.io XML;
  the drawn part is checked for a non-blank canvas instead of a word count and graded on its own AI
  call with the diagram rubric (Mermaid text, never raw XML), the written parts batch as before. Works
  in every assessment that renders sub-questions (Zen/Practice, Mock Exam, Simulation Exam, results)
  because they share `SubQuestionAnswer`. Answer size for such an item is capped at the diagram size
  (`DIAGRAM_ANSWER_MAX_CHARS`) instead of the 10 000-char text cap. Rejected alternatives: a
  `SubQuestion` table (already rejected 2026-11-10 area), and guessing "draw" from the question text.
- **2026-11-25 — TOPCIT Simulation Exam: how it was built and released.** Settled while
  building it: the developer approved the AI-drafted answer key in chat (both batches, 2026-11-25),
  recorded by `--approved-by` on `pnpm publish:simulation-exam`, the **only** way the paper goes
  live (no review-queue pass, no other auto-publish path); time options are 60/90/120/180 minutes
  or none; a multi-part question with uneven parts is split into separate linked questions; the
  Q18 scenario text is a team-written supplement, not exam text; figures follow the tracked
  `apps/student/public/question-images/` convention (copied there by the importer and committed);
  simulation attempts do not move mastery but do count for study streaks; an untimed attempt is
  spared by the stale sweep for 14 days (a timed one is abandoned after 6 hours).

- **2026-11-25 — TOPCIT Simulation Exam: fixed paper, raw points, per-attempt feedback and timer.**
  Confirmed with the developer: a fixed paper from the TOPCIT simulation set (see 2026-11-24); the
  result is raw points out of the paper total, no TOPCIT level; before each attempt the student
  chooses **instant feedback (default) or feedback at the end**, and **no time limit (default) or
  a time limit**; the AI drafts the answer key and the developer approves it in chat. Built on the
  Zen/targeted practice-session engine with a fixed item list (not the Mock Exam engine), so Mock
  Exam rule 5 does not apply to it. Q18 is held back until its missing status/interview text is
  supplied. Name proposed as "TOPCIT Simulation Exam" (not "Official"); design:
  `docs/superpowers/specs/2026-11-25-topcit-simulation-exam-design.md`.

- **2026-11-24 — Real TOPCIT simulation-exam questions allowed for ONE fixed-paper exam
  ("Official TOPCIT Mock Simulation Exam"); design rule 2 amended.** The developer stated the team
  may reproduce the TOPCIT Simulation Exam question set it holds
  (`docs/TOPCIT Simulation Pre-Assessment Exam Questions.txt`) and asked for rule 2 to be updated.
  Scope: only that set, only for that exam. Every other item must still be originally authored.
  Conditions: the file is never committed to git; its items stay marked as simulation-set items
  and are not mixed into the original-authored bank, Zen, targeted practice or the adaptive Mock
  Exam pool; no other real TOPCIT item may be added without a new decision. Not attached: written
  evidence of the licence (the developer's word was taken; keep the permission on file). Rule 4
  (syllabus excerpt redistribution) is unchanged. Answer keys for this set are written by the AI
  and reviewed by the developer in chat before release; how that approval is recorded (rather than
  via the review queue's second-admin step) is decided when the exam is built — see the follow-up
  entry then. `.claude/CLAUDE.md` and the `topsprep-context` skill were updated to match.

- **2026-11-24 — Admin reviewers may use the Dashboard, notifications and Profile.** The developer
  asked for `ADMIN_REVIEWER` to be allowed on `GET /admin/dashboard/overview`,
  `/admin/notifications/*` and `GET`/`PATCH /admin/profile` (the Admin app already showed those
  pages; the API refused them). Implementation choice: the API trims what a reviewer gets. The
  dashboard has no sign-ups, growth or sessions; the bell has question-bank notices only (pending
  review, Mock Exam pool, other staff's question changes), with no students, Mock Exam results or
  grading failures. User Management, publishing from the Content Bank and deleting stay Admin-only.
  Reviewers count as admins for sign-in links, so their password-reset email opens the Admin app.

- **2026-11-23 — Practical Playground will use an embedded draw.io canvas (approach A).** (Originally
  scoped as "UML Playground"; widened — see the scope entry below.) The developer chose to embed
  real draw.io (diagrams.net) for students to draw diagram answers (use case, class, sequence,
  activity, state, ERD, flowchart, other), graded by the AI against an admin-authored model
  diagram (draw.io XML → `drawio.util.ts` → Mermaid text → AI). Rejected: building our own diagram
  editor, and screenshot/vision grading. Design:
  `docs/superpowers/specs/2026-11-23-uml-playground-design.md`. Schema changes still need separate
  confirmation before they are made.

- **2026-11-23 — Practical Playground scope: diagram and code tasks, AI-graded, no Judge0
  grading.** The developer decided: **(1)** a practical question is a `CRITICAL_THINKING`
  `Question` with a non-null `practicalKind` (diagram kinds or `CODE`); **(2)** both diagram and
  code answers are graded by the AI through `ai-gateway/` (diagram → Mermaid text, code → source
  text), charged to the same AI-grading budget as other free-text answers; Judge0 is not used for
  grading (a blank canvas or comment-only code scores 0 without an AI call); **(3)** practical
  items appear in Zen, targeted and Mock Exam pools as ordinary critical-thinking items (Mock Exam
  zero-feedback kept; the model answer is never in the attempt payload); **(4)** the Playground is
  a `TARGETED` session with `config.practicalOnly: true` — no new `SessionMode`; **(5)** the name
  is "Practical Playground" (a `PracticeSessionMode` label only). Practical items still go through
  the existing draft/review flow — no auto-publish.

- **2026-11-23 — Added Groq as the first-choice AI provider, Gemini as the automatic backup.** The
  developer approved: **(1)** providers live behind one `AiProvider` interface in `ai-gateway/`
  (`providers/groq.provider.ts`, `gemini.provider.ts`); order comes from `AI_PROVIDER_ORDER`
  (default `groq,gemini`) and a provider with no key is skipped. **(2)** A provider with a backup
  behind it gets one retry then hands over; the last gets the full 3 attempts. **(3)** Each provider
  has its own call limiter and its own Redis "out of quota" flag
  (`ai-gateway:unavailable:<provider>`); a flagged provider is skipped while another is available,
  and `isAiAvailable()` is false only when every configured provider is flagged. **(4)** Default
  Groq model `openai/gpt-oss-120b` (the account does not have Llama 3.3 70B), with low reasoning
  effort. **(5)** Which provider graded an answer is logged only, not stored (no schema change;
  revisit if per-answer provenance is needed). Student answers now go to a second vendor — check
  Groq's terms against the privacy notice.

- **2026-11-23 — Make Mock Exam grading and saving reliable (first set of fixes, no schema change).**
  Students were seeing "N answers couldn't be graded — AI is not available" and "Couldn't save".
  The developer approved all five fixes: **(1)** `AiGatewayService` retries quota (per-minute),
  timeout, 5xx and unusable-reply failures up to 3 attempts with doubling waits, honouring
  `Retry-After`, within a 60 s total budget; a _daily_ quota (`PerDay` in the 429 body) is never
  retried and flags AI unavailable for a day, a per-minute one for 90 s. **(2)** One shared
  in-process `AiCallLimiter` (`AI_MAX_CONCURRENT_CALLS`=4, `AI_MAX_CALLS_PER_MINUTE`=30) in front of
  every AI call. **(3)** A multi-part answer is graded in ONE request (`gradeWithRubricParts`);
  still all-or-nothing, never a guessed partial score. **(4)** Failures carry a reason
  (`quota`/`timeout`/`unavailable`/`bad-response`/`not-configured`) in logs and results; the result
  page no longer blames "AI is not available". **(5)** Student autosave goes through an ordered
  per-question queue with retry, a localStorage copy until confirmed, a "N answers aren't saved"
  banner, Submit waits for saves (forced at time-up), and the autosave route has its own 300/min
  limit. Deferred to a second set (needs a schema change, confirm first): a provisional score with
  background re-grade of ungraded answers. Paid Gemini quota remains the real ceiling fix.

- **2026-11-10 — Reversed the 2026-11-10 "confidence-weighted blend" entry below: the Dashboard/
  Progress Estimated TOPCIT Score is Mock-Exam-only again, with practice mastery split out into a
  separate "Rough Practice Progress" indicator shown alongside it, never blended in.** The
  developer argued the blend's own cold-start fix (practice-only until the first attempt, ramping
  toward exam-trust by `FULL_CONFIDENCE_EXAM_COUNT = 3`) made the number misleading in the other
  direction: it read as an official TOPCIT projection while actually being mostly unvalidated
  practice mastery for a student's first two attempts. Decided: **(1)** `currentPoints` (Dashboard)
  and `latest.estimatedScore` (Progress) are now `examHistoryScore` alone — `null`/absent until the
  first Mock Exam attempt, no practice fallback. `scoreChangePoints`/`latest.changeFromPrevious`
  diff that same exam-only aggregate against itself as of the previous attempt, instead of diffing
  the old blend. **(2)** A new, always-available `roughPracticeProgress` field (same 0–1000 scale,
  via `masteryImpliedScore`) is added alongside it on both `StudentDashboardGoal` and
  `MockExamHistoryOverview` — computed from a new `ProgressSyncService.getPracticeOnlyMasteryEstimates`
  path that **strictly excludes Mock Exam response evidence** (a new `modes` filter on
  `loadTopicObservations`'s `where` clause, `{ mode: { in: [ZEN, TARGETED] } }`), kept deliberately
  separate from the stored, all-modes `MasteryEstimate` every other mastery display still reads
  unchanged (Knowledge Map, Study Radar, Library, Roadmap, cohort mastery, and this method's own
  `biggestGainTopic`/`bySectionChange`, which are about syllabus mastery change, not a TOPCIT score
  estimate). **(3)** UI: both the Dashboard's `GoalPanel` score bar and the Progress page's
  `PbLevelMeter` now layer a dark `pb-green-700`/`pb-meter-fill` fill (the real, Mock-Exam-only
  score) over a fainter `pb-green-200` fill (`roughPracticeProgress`), with a two-item color-dot
  legend making clear the faint one is unofficial. `currentPoints` is `number | null` throughout
  (`GoalPanelProps`, `StudentDashboardGoal`) — `null` shows `--` and a "Take a Mock Exam to get
  your estimate" prompt instead of a fabricated 0. Removed `aggregateEstimatedScore`/
  `AggregateScoreBasis`/`FULL_CONFIDENCE_EXAM_COUNT` from `score-aggregation.util.ts` entirely —
  no longer used anywhere once both call sites (`MockExamService.getAggregateEstimatedScore`/
  `getHistory`) were rewritten. No schema change — `getPracticeOnlyMasteryEstimates` is a pure
  on-the-fly BKT recompute, nothing new persisted.

- **2026-11-10 — Reversed the 2026-11-06 Mock Exam exclusion: Critical Thinking now gets a paper
  slot, like the other three live question types.** The developer asked for the Mock Exam to show
  (and grade) all four item types the content bank holds, closing a doc/code gap —
  `topsprep-context`/`docs/FEATURES.md` already described Mock Exam as using "whatever item types
  the content bank currently holds (MCQ/short answer/descriptive/critical thinking)," but
  `mock-exam-blueprint.util.ts#PAPER_TYPE_ORDER` still only had three slots, so `toPaperCandidates`
  (`mock-exam.service.ts`) silently dropped every Critical Thinking item before paper assembly.
  Grading/mastery recording needed no change — `maxPointsFor`, `GradingService.grade`, and
  `recordMockExamResponses` already handled `critical-thinking` content generically (reachable via
  Zen/Targeted since the 2026-11-06 routing reversal); only the paper-assembly gate was closed.
  Fixed by: adding `CRITICAL_THINKING` to `PAPER_TYPE_ORDER` and giving it a 48% score weight in
  `MOCK_EXAM_TYPE_SCORE_WEIGHTS` (Performance's old, otherwise-unused share — the official exam has
  no Critical Thinking weight to inherit, since the type doesn't exist on the real TOPCIT paper);
  typical per-item points for the weight→quota conversion use the average of
  `CRITICAL_THINKING_SCORE_TIERS` (40/60/80/100 → 70), since Critical Thinking has no fixed point
  value; `toPaperItemType`/`toPaperCandidate`/`toPaperCandidates` in `mock-exam.service.ts` no
  longer filter/exclude the type; `toMockExamQuestion` now passes through `subQuestionCount` for
  Critical Thinking the same way it already did for Descriptive (sub-question tabs). Mock Exam's
  per-item score display, subject scaling, and BKT mastery recompute are all type-agnostic over
  `ScoredSlot`/`QuestionResponse`, so no further changes were needed there.

- **2026-11-10 — Dashboard's Total Estimated TOPCIT Score is now a confidence-weighted blend
  across every session ever answered, not just the newest Mock Exam attempt.** The developer
  flagged that `goal.currentPoints` was literally `MockExamReport.projectedScore` of the single
  most recent Mock Exam attempt (`MockExamService.getLatestProjectedScore`), and the "+42 since
  Oct 1" change row was a raw diff between the two newest attempts
  (`getScoreChangeSincePrevious`) — Zen/Targeted practice between Mock Exams had zero effect on
  either number. Asked the developer how to blend Mock Exam history with practice-derived mastery,
  and what the change-since delta should compare against; they chose (both recommended):
  **(1) Score** = `aggregateEstimatedScore` in the new `mock-exam/score-aggregation.util.ts`:
  blends `examHistoryScore` (a recency-weighted mean of _every_ past Mock Exam `projectedScore`,
  `EXAM_RECENCY_DECAY = 0.7` per attempt-age step) with `masteryImpliedScore` (current per-topic
  BKT `MasteryEstimate` — already a full-history aggregate across Zen/Targeted/Mock Exam — averaged
  per M1-M4 subject via `subjectPercents` and scaled by the official TOPCIT point weights
  365/265/235/135). Blend weight (`examConfidence`) grows with attempt count, reaching full trust
  in exam history at `FULL_CONFIDENCE_EXAM_COUNT = 3` attempts; zero attempts is practice-only.
  **(2) Change-since** = today's blended score vs. the same blend reconstructed as of the
  student's previous Mock Exam attempt, via the existing `MasterySnapshot`/`estimatesAsOf`
  point-in-time lookup (already used by `getHistory`'s "biggest gain" calculation) — same "since
  &lt;date&gt;" label, now computed on the aggregate instead of one attempt's raw score. Wired into
  `MockExamService.getAggregateEstimatedScore` (replacing the two removed methods above) and
  `StudentService.getDashboardOverview`. Deliberately left `MockExamService.getBenchmark`
  untouched — it intentionally uses only each student's latest report so retaking can't skew the
  benchmark, an unrelated anti-gaming decision. `EXAM_RECENCY_DECAY`/`FULL_CONFIDENCE_EXAM_COUNT`
  are initial defaults, not re-derived from any TOPCIT spec — revisit if the blend feels off in
  practice.

- **2026-11-10 — Pre-Assessment's contribution to the estimated TOPCIT score is now capped at a
  quarter of the full scale, scaled linearly by performance — not read at near-full confidence off
  5 questions/domain.** The user flagged that right after the 20-question Pre-Assessment (5
  MCQ/domain, 25 points/domain), the Dashboard's estimated score and the Roadmap's readiness gauge
  could read unfairly high — a lucky 5/5 in a domain fed almost directly (only clamped to
  [0.05, 0.95]) into every topic's starting `MasteryEstimate` in that domain, and from there into
  the 0–1000 score. Fix: both the API's BKT seeding (`diagnosticPrior` in
  `apps/api/src/progress-sync/bkt.util.ts`) and the Roadmap's independent client-side readiness
  calc (`readinessFrom` in `apps/student/lib/roadmap-view.ts`, which doesn't read `MasteryEstimate`
  at all) now call one shared function, `shrinkDiagnosticRatio`
  (`packages/types/src/constants/pre-assessment.constant.ts`). First pass tried a Beta-Binomial
  blend toward a neutral 0.3 prior, but the developer rejected it: it couldn't reach true 0 or 1,
  flooring around 20% and ceiling around 53%. They confirmed the actual intent is a straight linear
  scale: 0/20 correct → exactly 0, 20/20 correct → exactly a quarter of the full scale (250/1000),
  nothing in between, no floor. `shrinkDiagnosticRatio` now just multiplies the raw ratio by
  `PRE_ASSESSMENT_PRIOR_CEILING = 0.25`. This supersedes the "Each domain's clamped score
  (0.05–0.95) is the BKT prior for every topic in it" line of the 2026-11-01 pre-assessment entry
  above: every domain's seeded mastery now lands in [0, 0.25] in direct proportion to that domain's
  score, so a flawless 20/20 diagnostic caps the Dashboard score at exactly 250/1000 and a 0/20
  result is exactly 0. The Pre-Assessment review screen's raw per-domain points/percent display and
  the Roadmap's per-domain `focusAreas` percent are deliberately untouched — those report the
  student's actual quiz performance, not a TOPCIT projection, so they stay honest/unscaled.

- **2026-11-10 — Pre-Assessment now seeds each syllabus Topic from the specific diagnostic item
  that tests it (discounted by hierarchy distance), not a blanket domain-wide average for every
  topic.** The user flagged that the Library's and Progress tab's per-domain/section/topic mastery
  numbers had the same unfairness as the Dashboard score, right after the diagnostic — confirmed:
  every topic in a domain was being seeded with that domain's identical average (`progress-
sync.service.ts`'s `loadTopicPriors`/`recordPreAssessmentResult`, keyed only by
  `topic.subsection.section.domain.code`), even topics the 5-question/domain diagnostic never
  touched. Investigated whether true per-topic attribution was even possible: each item only had a
  free-text `subtopic` "working label" (`pre-assessment.json` meta.rules literally says these
  aren't yet checked against the syllabus), no real `Topic.id`. Hand-matched all 20 items against
  the real syllabus (`packages/db/src/syllabus-taxonomy.json`, Domain → Section → Subsection →
  Topic) by reading each item's actual stem content, not just its label — found 5 of 20 items
  (M3-3, M3-5, M4-2, M4-3, M4-4) test content with **no matching Topic at all** in that domain
  (M4's syllabus has zero Project Management topics; M3's has no architecture-pattern or
  availability topic). Shown this gap directly, the user chose to force-map them to the nearest
  loose topic anyway (M4-2/3/4 → "IT Service & Governance"; M3-5 → "Storage & RAID"; M3-3 → their
  own pick, "Operating Systems", since Pipes-and-Filters traces back to Unix pipes) rather than
  pausing to add new syllabus topics or leaving them domain-only.
  **Implementation:** added `topicName` (the exact real `Topic.name`) to every `pre-
assessment.json` item and to `GradedPreAssessmentResponse`/`PreAssessmentItem` (`@topsprep/
types`, `pre-assessment.schema.ts`) — no DB schema change, just richer JSON content. New
  `progress-sync/topic-proximity.util.ts` (`nearestTopicPrior`) walks the Domain → Section →
  Subsection → Topic chain: a topic gets the nearest tested topic's own result (earned ÷ points,
  scaled to the existing `PRE_ASSESSMENT_PRIOR_CEILING = 0.25`), discounted by `NEARBY_TOPIC_DECAY
= [1, 0.6, 0.3]` for distance 0/1/2 (same topic / same Subsection / same Section); distance 3+
  (different Section, or no nearby match at all) falls back to the existing domain-blanket average
  (`diagnosticPrior`) unchanged. The 60%/30% decay (the "Moderate" option, over "Gentle" 75%/40%
  and "Steep" 50%/25%) was picked after reviewing concrete before/after numbers. A wrong answer on
  the exact or nearby tested topic propagates as a low score at every tier — it never floors back
  up to the domain average once a nearby match exists, matching "grade it a little lower depending
  on distance" literally rather than only ever boosting upward. Wired into both
  `recordPreAssessmentResult` (diagnostic submission) and `loadTopicPriors` (first practice on a
  topic with no seeded `MasteryEstimate` yet), so the two can't drift apart. The Library and
  Progress tab needed no separate code change — both already read `MasteryEstimate` straight from
  the DB (confirmed: no independent client-side recompute like the old `roadmap-view.ts` bug), so
  the refined seeding flows through automatically. Separately confirmed: none of this touches the
  BKT _update_ mechanics (`bktPosterior`/`bktUpdate`) — a wrong Zen/Targeted/Mock Exam answer after
  the diagnostic still lowers a topic's estimate below wherever the diagnostic seeded it, and vice
  versa; the diagnostic only ever sets the starting point.

- **2026-11-06 — Critical Thinking now gets sub-question tabs, matching Descriptive.** Follow-up
  to the Zen-routing fix below: the user noticed Critical Thinking lacked the "Question 1 |
  Question 2 …" tabs Descriptive items get. Root cause was in `item-content.util.ts`'s
  `readGradableContent` — `ModelAnswer.modelText` is a `String[]` for both `DESCRIPTIVE` and
  `CRITICAL_THINKING` (same column, same import path), and Descriptive's branch already handled
  more than one entry as labelled sub-questions, but Critical Thinking's branch only ever read
  `modelText[0]`, silently dropping every other part. Checked the dev DB: **48 of 49 published
  Critical Thinking items have 2 model-answer parts** — so this wasn't cosmetic, it was a live
  grading bug (AI rubric scoring was only ever comparing against part 1's model answer) on top of
  the missing tabs. Fixed by mirroring Descriptive's handling exactly: added
  `subQuestionCount?: number` to `CriticalThinkingContentData`/`StudentItemContent`'s
  `critical-thinking` variant/`PracticeCriticalThinkingQuestion`, multi-part labelling in
  `readGradableContent`, and threaded `subQuestionCount` through `toStudentItemContent` →
  `toPracticeQuestion` → `ShortAnswerPractice`'s tab logic. Added test coverage mirroring
  Descriptive's existing "sub-questions" spec block.

- **2026-11-06 — Reversed the 2026-10-31/11-03 exclusion: Critical Thinking is now routed in Zen
  Mode/Study Area, and Descriptive gets its own distinct label.** Investigating a report that
  Descriptive and Critical Thinking "don't show in Zen Mode" surfaced two separate issues: (1)
  Critical Thinking was deliberately excluded from `ROUTING_ITEM_TYPES`/Zen's candidate pool
  (`item-routing.util.ts`, `progress-sync.service.ts#routeNextItemIds`) — confirmed with the
  developer this exclusion is revoked; Critical Thinking now rotates through Zen/Targeted routing
  like the other three `QuestionType`s. Mock Exam's own paper-type weighting
  (`mock-exam-blueprint.util.ts#PAPER_TYPE_ORDER`) was left untouched — still no slot for it there,
  a separate decision not in scope. (2) Descriptive items were being routed already, but rendered
  pixel-identical to Short Answer (`PracticeQuestionType` only had `'mcq' | 'short-answer'`,
  collapsing both Descriptive and Critical Thinking into the Short Answer shape) — fixed by giving
  both their own `type` (`'description'`/`'critical-thinking'`) end to end: `packages/types`
  (`PracticeDescriptiveQuestion`/`PracticeCriticalThinkingQuestion`/`PracticeFreeTextQuestion`),
  `practice-routing-api.ts` (`toPracticeQuestion`/`toFreeTextAnswer`), the Zen host and read-only
  Results review page's render branches, and the sidebar's Item Types legend (new dot colors/
  labels). While fixing the answer-type split, found and fixed a pre-existing bug: the frontend's
  `toFreeTextAnswer` always sent `{ type: 'description' }` for any non-short-answer free-text
  answer, which the backend's `parsePracticeItemAnswer` would reject for a real Critical Thinking
  item (`answer.type must be "critical-thinking"`) — this silently broke answering a Critical
  Thinking item even before today's routing change, since it was already reachable via
  TARGETED/Library practice.

- **2026-11-05 — Single-topic practice (Study Plan, dashboard "Today's Mission", Progress's
  "Biggest gain"/Knowledge Map) runs as a one-topic TARGETED session, not a reintroduced
  STUDY_AREA mode.** Clicking into any of these entry points 400'd at `POST
/student/practice/sessions`: they all sent `mode: 'STUDY_AREA'` via `/study-plan/session?
topicId=...`, a leftover from before `SessionMode.STUDY_AREA`/`PracticeSession.topicId` were cut
  from the schema (2026-10-31/11-03 DATABASE entries below) — the backend's `@IsEnum(SessionMode)`
  rejects it outright. Confirmed with the developer: fix by routing all four entry points through
  the same `TARGETED` + `PracticeConfig` pattern the dashboard's Focus Area card and Library
  Practice setup already use, scoped to just the one clicked topic (`singleTopicPracticeConfig`,
  `subtopicIds: [topicId]`, `count: 10`, untimed, feedback each question) — not restoring a
  separate Study Area session type. Removed the now-fully-dead `/study-plan/session` page and the
  `STUDY_AREA` member of `AdaptivePracticeMode`/`PracticeSessionMode` and their related plumbing.
  Required threading a `domainCode` through `StudyPlanPriority` and `StudentDashboardMission`
  (types + `roadmap.service.ts`/`student.service.ts` + frontend response mappers), since the
  dashboard mission card had `topicId` but no paired domain code to build the config from.

- **2026-11-04 — `merge/rebrand-to-dev` ← `feat/rebrand` conflict resolution: origin/createdBy
  tracking dropped; admin content-bank CRUD ported to the new schema.** Merging `feat/rebrand`
  (124 commits past the `ddedb5f` merge-base — the Question/Option/Answer schema rebrand, Pebble
  UI, pre-assessment/school modules) into this branch's independent 43-commit admin-reviewer-UI
  line (review queue, content-bank CRUD, notifications, cohort mastery) surfaced that incoming's
  schema-rebrand migration (`20261031060000_rebrand_questions_schema`) had already dropped
  `practice_items.author_id` and the `ItemOrigin` enum — columns this branch's "Made with AI"
  checkbox, CSV `origin` column, and the View modal's "Added by" field all depended on, with no
  equivalent on the new `Question` table. Asked the developer to choose: **(1)** drop
  origin/author tracking entirely rather than add a migration to restore it — removed
  `ContentBankItemOrigin`, `CreateContentBankItemInput.origin`, `ContentBankItemDetail.origin`/
  `createdBy`, the "Made with AI" checkbox (`AddQuestionModal`), the CSV `origin` column/AI-drafted
  badge (`ImportCsvModal`), and every `ReviewQueueItem.origin`/AI-drafted chip in the Review Queue
  UI; **(2)** still port `getItemDetail`/`updateItemStatus`/`deleteItem` (plus `createItem`) onto
  the new `Question`/`QuestionItem`/`QuestionDraft` class-table-inheritance tables rather than
  leave them stubbed, since `admin.controller.ts`'s 5 content-bank endpoints and the frontend
  (`ContentBankTable`, `ImportCsvModal`, delete-confirm modal) already call them. Net effect:
  `ContentBankService.createItem` drops its `authorId` param (no column to write it to) but still
  returns `CreatedContentBankItem` for `AdminContentBankService`'s other-admins notification,
  which only ever needed the acting admin's _name_ for the notification text, not a stored
  authorship link. Publishing a draft no longer changes the item's `id` (the old
  `practiceItem`/`itemDraft` table split required a new row; the new schema just attaches a
  `QuestionItem` marker to the same `Question` row). Dropping submitter tracking also retired the
  old "a different admin must approve than who submitted it" same-person check in
  `statusMovesFor` — confirmed with the developer that this was never the intended long-term
  mechanism anyway: approval is meant to be gated by role (`ADMIN_REVIEWER` approves), not by
  submitter identity. That role split isn't wired to any content-bank route yet (every route still
  guards `@Roles('ADMIN')` only, per the 2026-11-03 School-table entry below), so for now any
  `ADMIN` can approve any `under-review` item, including their own — accepted as correct present
  behavior, not a gap to flag. `statusMovesFor` was simplified to drop the now-pointless
  `submittedById`/`viewerId` params entirely (along with `getItemDetail`'s `viewerId` and
  `ContentBankService.updateItemStatus`'s `actorId`, neither used for anything else); re-add a
  role parameter there once `ADMIN_REVIEWER` is actually wired to a route.
  - Getting a clean `pnpm typecheck`/`lint`/`test` across the monorepo after this also required
    fixing pre-existing staleness the merge's conflict markers didn't flag because neither branch's
    diff touched the broken lines directly: `content-bank.constant.ts`'s `QUESTION_TYPE_LABEL`/
    `PERFORMANCE_SUBTYPE_LABEL`/`QUESTION_DIFFICULTY_LABEL` still referenced the already-cut
    `performance`/`difficulty` concepts; `QuestionContentView.tsx` (View modal's answer-key
    renderer) and `review-queue.mock.ts` (Review Queue's sample-data generator) still built
    `performance`/old MCQ-option-id/old Short-Answer-subtype shaped content; `review-queue/
page.tsx`'s edit-prefill and `ProfileSections.tsx`'s `Role` label map were missing
    `critical-thinking`/`ADMIN_REVIEWER` cases respectively; `progress-sync.service.ts`'s
    `getCohortMastery` still queried the dropped `Area`/`displayOrder` concepts instead of
    `Domain`/`id`-ordering; and the generated Prisma Client was stale (`NotificationKind
.QUESTION_BANK_ACTIVITY` existed in `schema.prisma` but not yet in `.generated/prisma` —
    fixed by `pnpm --filter @topsprep/db generate`). Added `criticalThinkingScore` to
    `ContentBankItemContent`'s critical-thinking variant (it didn't carry the score before,
    breaking the edit-round-trip) since both the Review Queue's edit flow and its mock generator
    needed it.

- **2026-11-03 — TO-RESOLVE #24: restore `PracticeSession` abandonment cleanup as a real scheduled
  job.** Investigating the ticket found the lazy per-`startSession` sweep it described had actually
  been silently deleted during the Oct 31 questions-schema rewrite (`c8b684f`), along with the
  `ABANDONED` `SessionStatus` enum value it relied on (dropped in migration
  `20261031060000_rebrand_questions_schema`) — collateral damage, not a deliberate change. So
  before fixing the ticket's "not a scheduled job" complaint, there was briefly no cleanup at all.
  Confirmed with the developer: (1) re-add `ABANDONED` to `SessionStatus` via a new migration
  (`20261103130904_restore_session_status_abandoned`), and (2) use `@nestjs/schedule` (in-process
  cron, no new infra) over an externally-triggered admin endpoint, since it needs no extra moving
  parts and fits the modular-monolith decision. `ProgressSyncService.sweepAbandonedSessions()` now
  runs hourly via `PracticeSessionCleanupTask`, fully decoupled from `startSession`. See
  `docs/TO-RESOLVE.md` #24 for the full writeup.
- **2026-11-03 — Open-items sweep: four flagged gaps resolved.** Asked the developer to resolve
  four items flagged across `docs/TO-RESOLVE.md`/`docs/CODE-MAP.md` as needing a decision:
  - **TO-RESOLVE #3 (email verification flow absent)** — build it now. **Done**, and with a
    smaller footprint than first proposed: the developer initially confirmed a schema change
    (two new `User` columns for the token/expiry), but `PasswordResetService` turned out to
    already establish a Redis-only pattern for exactly this shape (single-use, short-expiry,
    self-evicting), so the schema change was dropped in favor of mirroring that — no
    `schema.prisma` edit, no migration. See `docs/TO-RESOLVE.md` #3 for the full writeup.
  - **TO-RESOLVE #37 (`explain-item`/`run-code` trust client-supplied item content)** — stays
    deferred; still genuinely blocked on the Content Bank import script being re-run against the
    current `Question` shape (near-zero real seeded items today), same blocker named when this was
    first flagged.
  - **`review-queue/` module (CLAUDE.md rule 3 enforcement has no module behind it)** — deferred;
    no AI-drafted items are being created yet (`ai-gateway/` isn't wired to draft creation), so
    there's nothing for a review queue to gate today. Revisit once AI item-drafting is built.
  - **TO-RESOLVE #40 (Admin Profile 2FA / Active Sessions revoke / Notification preferences)** —
    all three stay deferred/disabled exactly as shipped ("Coming soon"). No schema work taken on
    any of the three.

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
- **2026-11-05 — Re-confirmed: the Benchmark tab's cross-student comparison stays a sanctioned
  exception to design rule #1.** A code review flagged `MockExamService.getBenchmark` as a
  possible rule-#1 violation (peer/cohort comparison), not having the 2026-10-30/11-02 entries
  above in view. Developer re-confirmed it's allowed: the tab only ever surfaces the mean score
  per school/region (plus the existing percentile/distribution), never any individual student's
  data. No behavior change — `.claude/CLAUDE.md` rule #1 updated to reference this entry so it
  stops getting re-flagged.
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
  Each domain's score is the BKT prior for every topic in it — **superseded 2026-11-10**: no
  longer the raw clamped ratio, now shrunk toward a neutral prior first (see that entry below).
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

- **2026-11-10 — Descriptive/Critical Thinking AI-rubric: credit floors lowered, `excellent`
  threshold loosened.** `docs/TO-RESOLVE.md` #42 tracked the rubric's quality-level structure
  (`RUBRIC_QUALITY_THRESHOLDS`, `RUBRIC_QUALITY_CREDIT`, `DESCRIPTIVE_RUBRIC`) as an interim fixed
  standard pending a later redesign. Reviewed with the developer (4 criteria, 5 levels,
  threshold/credit tables unchanged in shape) — two numeric changes made in
  `packages/types/src/constants/grading-rubric.constant.ts`:
  - `RUBRIC_QUALITY_CREDIT`: `satisfactory` 85%→75%, `unsatisfactory` 70%→50%, `poor` 55%→25%
    (`excellent` 100%, `incorrect` 0% unchanged) — the old floors let answers described as "mostly
    inaccurate"/bare assertions still bank over half a criterion's points.
  - `RUBRIC_QUALITY_THRESHOLDS.excellent`: 100→95 — a knife-edge 100% AI match was unreachable in
    practice (LLM graders rarely output a clean 100), so a near-perfect answer always fell a full
    tier to `satisfactory`.

  Criteria/weights/level wording (`DESCRIPTIVE_RUBRIC`) and the other thresholds are untouched.
  Updated `rubric-score.util.spec.ts` for the new numbers; `@topsprep/types` rebuilt
  (`pnpm --filter @topsprep/types build`) since `apps/api` consumes the compiled output, not the
  source — all 605 `apps/api` tests pass. `docs/question_bank/TOPCIT Rubric.md` updated to match
  (credit columns on all four criteria tables — Description, Case Analysis, Programming,
  Diagramming — and the Leniency table's `Standard` column, since all four share the same global
  `RUBRIC_QUALITY_CREDIT`/`RUBRIC_QUALITY_THRESHOLDS` system; Case Analysis/Programming/Diagramming
  have no live grading code yet, so this is spec-only for them today). `docs/TO-RESOLVE.md` #42
  stays open (level _count_/wording redesign still deferred).

- **2026-11-10 — Descriptive/Critical Thinking AI-rubric: thresholds and credit revised again,
  superseding the same-day entry above.** After walking through a worked example showing the
  prior revision could swing a fixed AI assessment from 50% to 80.5% of an item's points purely
  from loosened thresholds stacking with raised credit, the developer specified new thresholds
  directly and asked for credit to be set reasonably against them. Final values in
  `packages/types/src/constants/grading-rubric.constant.ts`:
  - `RUBRIC_QUALITY_THRESHOLDS`: `excellent` 95→90, `satisfactory` 85→75, `unsatisfactory` 65→50,
    `poor` 40→35. Bands: Excellent 90-100 (10), Satisfactory 75-89 (15), Unsatisfactory 50-74 (25),
    Poor 35-49 (15), Incorrect 0-34 (35) — `incorrect` kept as the widest zero-credit band, same
    shape as the original spec.
  - `RUBRIC_QUALITY_CREDIT`: `satisfactory` 75%→80%, `unsatisfactory` 50%→60%, `poor` 25%→40%
    (`excellent` 100%, `incorrect` 0% unchanged). Each value is the approximate midpoint of its own
    threshold band (e.g. Satisfactory 75-89 → mid ~82 → 80%), so credit tracks what a typical
    answer in that band actually scored rather than being picked independently.

  `rubric-score.util.spec.ts` updated for the new numbers; `@topsprep/types` rebuilt; all 605
  `apps/api` tests pass. `docs/question_bank/TOPCIT Rubric.md` updated to match (same four tables
  - Leniency table as the prior entry). `docs/TO-RESOLVE.md` #42 stays open.

- **2026-11-10 — `RUBRIC_QUALITY_CREDIT` adjusted once more: even steps instead of per-band
  midpoints.** The midpoint-derived credit above (100/80/60/40/0) jumped 40 points from
  `incorrect`→`poor` but only 20 at every other boundary — the developer specified `poor` 25%,
  `unsatisfactory` 50%, `satisfactory` 80%, `excellent` 100% instead, giving steps of 25/25/30/20.
  No cliff at the bottom boundary anymore; this set is also stricter than the midpoint version
  (below each band's own midpoint except `satisfactory`), which cuts further against the
  mastery-overclaiming concern the whole rubric pass started from. `RUBRIC_QUALITY_THRESHOLDS`
  unchanged (90/75/50/35) — only credit moved. `rubric-score.util.spec.ts` and
  `docs/question_bank/TOPCIT Rubric.md` updated to match; `@topsprep/types` rebuilt; all 605
  `apps/api` tests pass.

- **2026-11-10 — Dropped the Study Roadmap's AI-written "why this topic" line; `templateReason`
  (plain-number template) is now the only reason text, always.** Raised during an AI-prompt/
  token-cost review: unlike rubric grading's free-text answers, the Roadmap's inputs
  (`estimatePercent`, `targetPercent`, `observationCount`, `daysUntilExam`) are a handful of plain
  numbers with no real judgement call for a model to make — the deterministic template already
  existed and was already what every first page-load served (the AI line only replaced it
  asynchronously, once cached). The developer confirmed cutting it rather than keeping the AI
  "warmth" upgrade. Removed: `AiGatewayService.writeRoadmapReason`/`buildRoadmapReasonPrompt`,
  `NO_PEER_COMPARISON_NOTICE`, `RoadmapReasonRequest` (`ai-grading.interface.ts`),
  `AI_GATEWAY_TIMEOUT_MS`/`AI_GATEWAY_ROADMAP_REASON_MAX_OUTPUT_TOKENS` (now-unused constants);
  `RoadmapService`'s Redis-backed cache/lock (`reasonFor`/`generateReason`,
  `roadmap-reason:v1:*` keys) and its `AiGatewayService`/`RedisService` dependencies;
  `AiGatewayModule` import from `roadmap.module.ts`; the now-unused `daysUntilExam` field on
  `RoadmapStudentContext` (and the matching argument at its three call sites —
  `student.service.ts` ×2, `admin-user-profile.service.ts` ×1). `docs/API-ENDPOINTS.md`'s Study
  Roadmap section and `docs/TO-RESOLVE.md` #43 updated to match. All tests pass; the AI Gateway's
  only remaining live caller is `gradeWithRubric`.

- **2026-11-10 — Added a 30-minute per-account cooldown after a Mock Exam submission, before a
  fresh attempt can start.** Raised in the same AI-prompt/token-cost review: `submitAttempt` grades
  every answered item at once (`GRADING_CONCURRENCY`-bounded, but uncounted), so a submission can
  trigger an AI call for every answered Description/Critical Thinking item — a volume the
  per-request `@Throttle` on `POST /mock-exam/attempts/:id/submit` can't see, unlike the per-account
  AI-grading budget Study Area/Zen already charges per answer (`StudentService
.chargeAiGradingBudget`). The developer confirmed a 30-minute cooldown on the next _fresh_ start
  (`startAttempt`, gated server-side inside its existing advisory-lock transaction, after the
  open-attempt check — resuming an open attempt is never affected) rather than extending the
  Zen/Study budget's shared pool to Mock Exam, to avoid one surface's AI usage throttling the
  other. Does not reintroduce or touch the "no weekly limit — unlimited attempts" decision
  (2026-10-31): attempts are still unlimited, just not instantly back-to-back. Backend:
  `MOCK_EXAM_COOLDOWN_MS` (`mock-exam.service.ts`); `MockExamEligibility` gained
  `availability: 'cooldown'` and `cooldownEndsAt` (`@topsprep/types`) so `getEligibility` can
  report it ahead of a click, not just have `startAttempt` reject it after one. Frontend: every
  button/card that leads to Mock Exam now disables while `availability === 'cooldown'` — the Review
  tab's Mock Exam `PracticeModeCard` (grayed, with a live `MockExamCooldownChip` ticking MM:SS off
  `cooldownEndsAt`, no extra network calls), the Recent Sessions empty-state and Study Radar
  empty-state "Start Mock Exam" buttons, the Dashboard Benchmark empty-state CTA, Progress's
  "Biggest gain"/"Score history" CTAs, and the Mock Exam onboarding page's own Start button (which
  already disabled automatically once `cooldown` joined the `MockExamAvailability` union, but now
  also shows the chip and an explanatory line). A new shared hook, `useMockExamEligibility`
  (`apps/student/lib/hooks/`), wraps the eligibility query once (react-query, 30s poll) so every
  one of those surfaces — including the onboarding page itself, refactored off its old one-shot
  `useEffect` fetch — agrees and self-clears once the real cooldown passes, no manual reload
  needed. `docs/API-ENDPOINTS.md`'s Mock Exam section updated to match. All tests pass.

- **2026-11-10 — Hid the Zen Mode/Study Area Rationale tab's "Self-assessment" (Learning/
  Reviewing/Mastered) buttons from MCQ and free-text questions.** The developer asked to hide
  the feature rather than remove it. Implementation: a `SELF_ASSESSMENT_ENABLED = false` flag in
  both `McqPractice.tsx` and `ShortAnswerPractice.tsx` (`packages/ui/src/components/
practice-zen/`) gates the existing `<div>` block behind a conditional render — `
SELF_ASSESSMENT_OPTIONS`, the `selfAssessment`/`onSelfAssessmentChange` props, and every caller
  (`AdaptivePracticeHost.tsx`, `use-adaptive-practice-session.ts`, the Results read-only page) are
  untouched, so the data plumbing still works end-to-end and the UI can be re-enabled later by
  flipping the flag back to `true`. No backend/schema change.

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

- **2026-11-26 — Simulation Exam keeps the original TOPCIT question numbers.** The developer
  confirmed ("go ahead with the recommended"): `simulation_exam_items` gains `display_number`
  (NOT NULL, the original question number, backfilled from `position`) and `part_number` (NULL
  for a single-part question). Parts of one original question (Q9, Q19, Q20) stay SEPARATE stored
  questions with their own type, points and grading; the numbers only group them for display.
  Migration `20261126020000_simulation_exam_item_numbers`. Rejected alternative: merge the parts
  into one stored question (would break one-type-per-question and uneven per-part points).

- **2026-11-25 — Simulation Exam: no `questions.simulation_exam_id` column (supersedes the entry
  below).** Paper membership is the `simulation_exam_items` row itself, and every pool read uses
  `POOL_QUESTION_FILTER` (published and not on a paper), so no marker column was added. The
  migration only creates the two paper tables.

- **2026-11-25 — Schema change confirmed for the TOPCIT Simulation Exam.** The developer confirmed:
  new `simulation_exams` and `simulation_exam_items` tables (the fixed paper: exam, question,
  position, points), a nullable `questions.simulation_exam_id` marking simulation-only questions,
  and the way a practice session records that it is running the simulation (settled in the plan).
  Nothing existing is changed. Details and the migration report follow when it is built.

- **2026-11-23 — Practical questions schema (migration `20261123073038_practical_questions`).**
  Confirmed with the developer: new enum `PracticalKind` (`USE_CASE`, `CLASS`, `SEQUENCE`,
  `ACTIVITY`, `STATE`, `ERD`, `FLOWCHART`, `OTHER_DIAGRAM`, `CODE`); nullable
  `questions.practical_kind` (indexed); nullable `model_answers.model_diagram_xml` (draw.io XML of
  the model diagram; a `CODE` item's model source stays in `modelText[0]`); hand-added CHECK
  `questions_practical_kind_type_check` (`practical_kind IS NULL OR type = 'CRITICAL_THINKING'`).
  Applied to the local DB, then to the shared Neon DB on 2026-11-23 with
  `pnpm --filter @topsprep/db migrate:deploy` (the only pending migration; `migrate:status` then
  reported "Database schema is up to date"). That was done before PR #92 merged, which rule 2 in
  `docs/SCHEMA-CHANGES.md` §8 discourages; it is safe here because the change is purely additive
  (nullable columns, one index, a CHECK every existing row passes). See `docs/SCHEMA-CHANGES.md` §7a.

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

- **`execution/`/Judge0 and draw.io retention, confirmed (2026-11-03):** no `QuestionType`
  backing exists for either (coding/diagram items stay cut), but both modules are kept in the
  codebase on purpose — `execution/` for a future practice-compiler feature, draw.io for a future
  diagramming-tool feature. Not dead code; don't remove as part of unrelated cleanup. Also
  reconfirmed same day: Case Analysis (the third `PERFORMANCE` subtype, alongside Coding/
  UML-Diagram) stays cut too — no partial revival. Several stale comments/docs still described
  Performance/Case-Analysis/Coding/UML-Diagram as live (`bkt.util.ts`, `ai-grading.interface.ts`,
  `practice-session.interface.ts`, `practice-routing-api.ts`, `topsprep-context` skill,
  `docs/FEATURES.md`) — corrected to Description/Critical Thinking as the two current AI-rubric
  types.
- **Doc sync pass, `topsprep-context` skill + `docs/FEATURES.md` (2026-11-03).** Fixed several
  more items that had drifted from already-decided/already-implemented state, none newly decided
  today: (1) Mock Exam is unlimited attempts, one in progress at a time — the skill still said
  "one attempt per calendar week" (that limit was removed 2026-10-31); (2) confirmed Zen Mode,
  Study Area/`TARGETED`, and Mock Exam all count toward BKT mastery (`loadTopicObservations` has
  no mode filter) — Mock Exam responses are evidence-only (skip the P(T) learning-transition step,
  via `LEARNING_MODES` covering only Zen/`TARGETED`), consistent with "no feedback during the
  attempt"; (3) the app is online-only (confirmed same day as the 2026-11-03 scope change below) —
  no offline/IndexedDB/service-worker code exists anywhere in `apps/student`, so Session History
  Log is server-persisted (`PracticeSession`/`QuestionResponse`), not local/PWA-cached as the docs
  claimed; (4) the Diagnostic Placement Assessment was renamed Pre-Assessment 2026-11-01 (see
  DATABASE below) — fixed count (20 MCQ from a fixed JSON file, not a random 15–25 sample — the
  content-bank diagnostic sampler was cut 2026-10-31); (5) `Question.difficulty` was dropped
  2026-10-31, so "two-tier routing" is domain (Zen only, M1–M4) + item (topic weight, then
  recency) — no stored difficulty tier, and no Technology-vs-Business/Strategy axis above domain
  (that axis was already removed per `CLAUDE.md`'s terminology section, but the skill still
  described it).
- **`PracticeSession.servedItemIds` (2026-11-01):** a `uuid[]` column (default empty) recording,
  in order, every item the server handed out for a Zen/Targeted session (appended by
  `next-items`). Results use it to list skipped questions; sessions from before the column just
  list their answered items, as before. Chosen over recording skips as misses on finish, which
  would have lowered mastery for questions never attempted.
- **`DiagnosticResult` (2026-11-01):** one row per user (`@unique userId`) storing responses
  (choice or idk, time per question), domain scores computed at submit, totals and the
  question-set version/form. Replaces DIAGNOSTIC-mode practice sessions for the pre-assessment.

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

- **2026-11-03 — Deleted dead migration `20261031195649_rename_goal_level_to_goal_competency_level`
  and reset the local dev DB.** The local Docker DB (`topsprep_dev`) was built on 2026-11-02,
  before this migration and five others (`20261030194249`, `20261030205759`, `20261031161222`,
  `20261101054652`, `20261101202644`) existed on this branch, so none had run. Replaying them
  cleanly exposed that `20261031195649` renamed `users.goal_level` → `goal_competency_level`, but
  `20261031060000_rebrand_questions_schema` (which runs earlier and was already applied) already
  does that same rename as a drop+add — confirmed in its originally-committed content, not just
  the uncommitted school/country edit sitting on top of it. `20261031195649` was therefore fully
  superseded and had never applied successfully anywhere (`goal_level`/`users_goal_level_range`
  didn't exist to rename). Confirmed with the developer: deleted the migration folder outright
  rather than patching it into a no-op, then ran `prisma migrate reset --force` (explicit consent
  given — this wipes local dev data) to replay the full, now-consistent history. Net effect vs.
  pre-reset schema: `users.country` dropped, `users.school` widened from `VARCHAR(100)` to `TEXT`,
  `users.region` added, `practice_sessions.served_item_ids` added, `diagnostic_results` table
  added — all already reflected in `schema.prisma`, no new modeling decisions. Local seed data was
  lost; re-run `pnpm --filter @topsprep/db seed` if needed.

- **2026-11-03 — Added `User.customTargetExamDate` + mutual-exclusivity CHECK constraint.**
  Fixes a real onboarding bug: `User.targetExamDate` is an FK to `ExamDate.date`, so a student
  picking a date outside the admin-curated `ExamDate` windows violated the FK during onboarding.
  Added `customTargetExamDate DateTime? @db.Date` as a free-form fallback, with a Postgres CHECK
  (`target_exam_date IS NULL OR custom_target_exam_date IS NULL`) enforcing that only one of the
  two is ever set. Prisma 7.10 has no schema-level `@@check` attribute (confirmed via `prisma
validate` — "Attribute not known: `@check`"), so the constraint can't be declared in
  `schema.prisma`; the column was generated normally via `prisma migrate dev --create-only`, then
  the CHECK constraint SQL was appended by hand to that generated migration
  (`20261103074552_add_custom_target_exam_date`) before applying — the one exception to "schema
  changes only via migrate dev/deploy, never hand-edited SQL" this repo has needed so far, since
  Prisma has no other way to express it. Confirmed with the developer (chose this over app-layer-
  only enforcement). Onboarding DTO/service wiring to actually populate `customTargetExamDate`
  when the picked date has no matching `ExamDate` row was NOT done in this pass — schema only.

- **2026-11-03 — Wired `customTargetExamDate` into the write path, entirely server-side.**
  Resolves the bug the above schema change set up for: `AuthService.updateStudentExamGoal`/
  `updateStudentStudyPlan` now run a new private `resolveExamDateColumns(date)` before writing —
  it looks the picked date up against `ExamDate` and routes it onto `targetExamDate` (FK, official
  window) or `customTargetExamDate` (free-form fallback) accordingly, clearing the other column so
  the CHECK constraint from the prior entry is never violated. `undefined` (field omitted) still
  skips the lookup entirely and leaves both columns untouched, preserving the existing "omitted
  means untouched, `null` means clear" DTO convention. No DTO, controller, or frontend changes were
  needed — `UpdateExamGoalDto`/`student.service.ts`'s `updateExamGoal`/`updateStudyPlan` already
  passed a single resolved `Date | null` through to `AuthService`, so the routing decision could
  live entirely behind that one call. All three pickers that funnel into it — onboarding's
  `ExamDateStep`, Account → Study Goal's `StudyGoalTab`, and Study Plan's `MyPlanCard` free-date
  input — are fixed by this alone. Read sites (`student.service.ts`'s dashboard/study-plan/profile
  overviews, `student-notifications.service.ts`) now read `user.targetExamDate ??
user.customTargetExamDate` so the countdown/profile/notification logic keeps working regardless
  of which column holds the date; `userSafeSelect` and `AuthService.toSafeUser` both expose the new
  column. Verified against the real local Postgres `topsprep_dev` DB (not just mocked unit tests):
  a date absent from `ExamDate` writes to `customTargetExamDate` with no FK error, and attempting
  to set both columns at once is rejected by the CHECK constraint as expected.

- **2026-11-03 — Admin-curated `School` table, superseding the 2026-11-02/2026-11-03 free-text
  `User.school` entries above.** Those entries deliberately kept `User.school` as ungoverned free
  text, grouped only at read time via `normalizeSchoolName`; naming drift (e.g. "CIT-U" vs "Cebu
  Institute of Technology" vs "Cebu Institute of Technology – University") was accepted as a
  known gap. Requested by the developer to fix it: added `School` (`id`, `name` unique,
  `normalizedName` unique — the `normalizeSchoolName` form, for exact-canonical lookup —, `status`
  reusing the existing `ReviewStatus` enum, default `PENDING`) and replaced `User.school` with
  `User.schoolId` (FK, `onDelete: SetNull`, same nullable-FK convention as
  `targetExamDateRef`/`goalCompetencyLevelRef`). A new, internal-only `school/` module (mirrors
  `content-bank/`'s shape, served by both `student/` and `auth/`) does deterministic matching only,
  no AI: an exact-normalized hit short-circuits; otherwise fuzzy-ranks against `APPROVED` schools
  via the Levenshtein pair already used for short-answer grading (now shared via
  `@topsprep/types` as `levenshteinDistance`/`FUZZY_MATCH_THRESHOLD`, re-exported from
  `content-bank/grading/text-match.util.ts` for its existing importers) — no trigram/Jaro-Winkler
  added. A fallback name with no match creates a new `PENDING` row and links the student to it
  immediately; that row _is_ the "send it to the admin for review" request, no separate queue
  table. The migration (`20261103090000_add_school_table_replace_user_school_with_fk`) needed a
  hand-written data-migration step before dropping the old column — the same documented exception
  as the `customTargetExamDate` CHECK constraint, since `prisma migrate dev` only diffs schema, not
  data: existing distinct `users.school` values were deduped by normalized form and backfilled as
  `APPROVED` schools, then `users.school_id` was backfilled by matching normalized text, before
  `users.school` was dropped. **Deliberately deferred, confirmed with the developer:** the actual
  admin review page/endpoints (`listPendingSchools`/`approveSchool`/`rejectSchool` are provisioned
  on `SchoolService` but wired to no controller route) and the matching `notifications/` signal —
  a future pass wires both, following `content-bank/`'s `getPendingReviewSummary` →
  `planAdminNotifications` pattern. Every existing admin route guards `@Roles('ADMIN')` only
  (`ADMIN_REVIEWER` is a real, distinct `Role` enum value but wired into zero routes today), so
  the request's "admin, not admin-reviewer" approval requirement needs no new guard — just the
  same `@Roles('ADMIN')` the future admin route will use like everything else. The Dashboard
  Benchmark tab's "My school" group (2026-11-02 entry above) now groups by `schoolId` equality
  directly instead of re-normalizing text at read time — the FK is already the canonical key.

- **2026-11-04 — `syllabus-taxonomy.json` discarded; `docs/question_bank/Pebble_Question_Bank_Partial.xlsx`
  is now the sole source of truth for the Domain/Section/Subsection/Topic taxonomy.** Investigating
  a question-bank import script surfaced that `syllabus-taxonomy.json`'s `sections` array order is
  internally scrambled for Domains 2-4 relative to the TOPCIT numbering embedded in its own text
  (e.g. Domain 3's array order is `3.3, 3.4, 3.5, 3.6, 3.7, 3.1, 3.2`), so every `seed.ts` run has
  been stamping wrong `code` values on most of the tree — a latent bug, never caught because
  nothing with real data depended on correct codes yet. Confirmed with the developer: rather than
  fix the ordering and merge the spreadsheet's corrections into the existing 24-section/62-subsection/
  391-topic tree, the old tree is being fully discarded (it's unrecoverable in-repo beyond git
  history — the original `TOPSPREP_Question_Bank.xlsx` source is no longer in `docs/question_bank/`)
  and replaced by only what the partial spreadsheet defines: 4 Domains, 16 Sections, 40 Subsections,
  109 Topics. The syllabus tree will grow incrementally as future question-bank batches add more
  sections/topics, rather than pre-existing for syllabus areas with no authored content yet.

- **2026-11-04 — `MCQOption`/`ModelAnswer` simplified to flat `String[]` columns; `LeniencyLevel`
  removed outright; Diagramming/Programming frontend scaffolding removed.** Also prompted by the
  question-bank import: `MCQOption.options`/`correctAnswer` and `ModelAnswer.modelText` were `Json`
  with a much richer shape than the spreadsheet needed (MCQ options as `{id,text}` objects, Short
  Answer as a WRITTEN/IDENTIFICATION-with-aliases union, Descriptive/Critical Thinking with a
  per-item `leniencyLevel`). Confirmed with the developer, in order:
  1. **Schema**: `MCQOption.options: String[] @default([])` (empty for Short Answer, which now
     shares this table — `correctAnswer: String[]` holds one element for MCQ, one per blank for
     Short Answer, matched positionally). `ModelAnswer.modelText: String[]`, narrowed to
     Descriptive/Critical Thinking only. Chosen over keeping `Json`: Postgres enforces the array
     type at the column level, eliminating the defensive runtime shape-checking `Json` required;
     `String[]` doesn't foreclose a richer shape later if the deferred rubric redesign (see
     `TO-RESOLVE.md` #42) needs one — that's a migration either way, so `Json`'s "no migration
     needed" advantage was never actually usable here.
  2. **Short Answer is Identification-style only now** (the WRITTEN AI-graded subtype is gone) —
     exact match only, position by position against `correctAnswer`, no fuzzy/alias matching
     (`short-answer.grader.ts`'s `gradeShortAnswer`, replacing `gradeIdentification`) — the
     candidates are already spelled out in the question text (e.g. "term for Ⓐ, Ⓑ, Ⓒ"), so
     typo-tolerance was never needed for this format.
  3. **`LeniencyLevel`/`LENIENCY_THRESHOLDS` removed absolutely** — "no more Leniency levels." AI
     rubric grading for Descriptive/Critical Thinking **stays active** (not removed) — just graded
     against one fixed standard (`RUBRIC_QUALITY_THRESHOLDS`, the old "standard" row) instead of a
     per-item admin pick. `DESCRIPTIVE_RUBRIC`/`RubricCriterionScore`/`RUBRIC_QUALITY_CREDIT` all
     kept as the AI-grading foundation. A redesigned rubric (what replaces leniency, if anything)
     is an open, deferred decision — logged as `TO-RESOLVE.md` #42, not closed here.
     `DescriptionGradingConfig` (the singleton table backing the old leniency-band picker) is now
     unused but wasn't dropped — removing a whole model wasn't explicitly requested.
  4. **`PracticeDiagrammingQuestion`/`PracticeProgrammingQuestion` (and the Mock Exam equivalents,
     `MockExamDiagrammingQuestion`/`MockExamProgrammingQuestion`) removed outright** — "the Question
     Types are now set in stone" at the 4 that exist (MCQ/Short Answer/Descriptive/Critical
     Thinking); no 5th/6th coding/diagram type is coming. This reverses the presentation-layer half
     of the 2026-11-03 "execution/Judge0 and draw.io retention" entry above — that entry was about
     keeping the _backend_ `execution/`/draw.io modules for a future feature, which still stands
     unchanged (not touched here); it's specifically the frontend's placeholder question-type
     scaffolding that's no longer wanted, since there's no future type left for it to back. Removed
     `DiagrammingPractice.tsx`/`ProgrammingPractice.tsx` and the now-fully-orphaned
     `CodeExecutionPanelSlot`/`DiagramCanvasSlot` shared components (zero remaining consumers once
     those two were gone), plus every `'diagramming'`/`'programming'` branch in
     `MockExamShell.tsx`/`MockExamQuestionPanels.tsx`/the Mock Exam attempt page/
     `PracticeZenSessionSidebar.tsx`. The Execution Service's real `/run-code` backend endpoint
     (`student.controller.ts`, `run-code.dto.ts`, `MockExamRunResult`) was deliberately left alone —
     separate, intentionally-retained surface, not frontend question-type scaffolding.
  5. **An MCQ option is now its own text — no separate `id`.** `correctOptionId`/`selectedOptionId`/
     `wrongOptionReasons` keep their field names but now hold/key by the option's exact text, not a
     short letter id (the letters shown in the UI, e.g. "A"/"B", are purely positional display
     labels now, recomputed from array index, never stored or compared against).
     All affected backend tests (`content-bank.service.spec.ts`, `grading.service.spec.ts`,
     `item-content.util.spec.ts`, `short-answer.grader.spec.ts`, `rubric-score.util.spec.ts`,
     `ai-gateway.service.spec.ts`, `session-result.util.spec.ts`) updated to match; full monorepo
     typecheck, lint, and test (519 API + 34 Student specs) all pass.
  - `packages/db/schema.prisma`, migration `20261103195820_mcq_option_model_answer_to_string_array`
  - `packages/types/src/interfaces/{short-answer,description,item-grading,content-bank-item,
practice-session,mock-exam}-item.interface.ts`, `constants/grading-rubric.constant.ts`
  - `apps/api/src/content-bank/{content-bank.service.ts,grading/*}`, `apps/api/src/ai-gateway/*`,
    `apps/api/src/admin/dto/create-content-bank-item.dto.ts`, `apps/api/src/mock-exam/*`,
    `apps/api/src/student/{student.service.ts,session-result.util.ts}`,
    `apps/api/src/progress-sync/progress-sync.service.ts`
  - `packages/ui/src/components/{practice-zen/*,mock-exam/*,content-bank/*}`, `packages/ui/src/index.ts`
  - `apps/student/lib/practice-routing-api.ts`, `apps/student/app/practice/mock-exam/[attemptId]/page.tsx`

- **2026-11-06 — Study plan setup prompt + email-verified login.** Confirmed with the developer:
  (1) add nullable `User.studyPlanConfiguredAt` (set when the student first saves study days or
  session length; `null` = still on defaults) so the dashboard's Up next card prompts plan setup;
  (2) `User.studyDays` default changes from Mon–Sat to every day (existing rows keep their values).
  Migration `20261106083953_study_plan_configured_at_and_default_all_days`. Also: password student
  accounts can't log in until `emailVerifiedAt` is set (403), and `/auth/register` no longer sets a
  refresh cookie.

- **2026-11-10 — No mixed-type sub-questions.** Confirmed with the developer: a `Question` keeps
  exactly one `QuestionType`; sub-questions (`///SUBQUESTIONS` in `questionText`, one
  `ModelAnswer.modelText` entry per part) stay Description/Critical Thinking only — matching the
  bank, where all 153 multi-part items are type 3/4 and none mix types. Related parts of different
  types (e.g. an MCQ and a Short Answer about the same diagram) are authored as separate questions
  that share the same context block. No schema change; rejected alternative was a per-part
  `SubQuestion` table with its own type/answer key, which would have rippled into grading,
  fixed per-type points, every student answer screen, and the Mock Exam's 75-item/1000-pt paper.

- **2026-11-10 — Review queue audit trail on `QuestionDraft` + new `QuestionActivity` table.**
  Confirmed with the developer: the Review queue's who-wrote/who-edited/rejection data lives only
  on `QuestionDraft` (new `submittedById`, `lastEditedById`, `submittedAt`, `rejectionReason`,
  `rejectedById`, `rejectedAt`), leaving `Question` untouched — this partly reverses the
  2026-10-31 cut of `QuestionDraft`'s audit trail. Accepted trade-off: the author is lost once a
  question is published, since approval deletes the `QuestionDraft` row. `ReviewStatus` gains
  `DRAFT` so a draft is no longer stored as `REJECTED`. The Activity tab's history gets its own
  `QuestionActivity` table (one row per added/imported/edited/submitted/approved/rejected/
  moved-to-draft/deleted event, with a question-text/topic snapshot so deleted questions still
  read correctly), used only for that tab. Rejected alternative: author/editor columns on
  `Question`.
- **2026-11-19 — Terms acceptance is per account.** Added nullable `User.termsAcceptedAt`
  (migration `20261118183550_user_terms_accepted_at`) in place of the per-device localStorage flag.
  Stamped once by `POST /student/terms/accept`; returned in the sign-in `SafeUser`. A second
  migration (`20261118183605_backfill_terms_accepted_at`) stamps students who already have a goal
  level, so existing students aren't sent back to `/terms`. Rejected alternative: keep the
  device-local flag.
