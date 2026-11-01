# Pre-assessment from a JSON question set — design

- **Date:** 2026-11-01 (revised the same day against the team's real question file)
- **Status:** Approved in conversation, awaiting written-spec review
- **Scope:** Diagnostic Placement Assessment (SRS UC-2.1) — question source, grading, result
  storage, and how the result seeds mastery for the Knowledge Map and Study Plan.

## 1. Intent

The pre-assessment is a fixed set of **20 multiple-choice questions** (5 per domain), the same for
every student, taken **once** during onboarding. Its score is what matters: it is the baseline for
the student's initial Knowledge Map and Study Plan, and the "Diagnostic baseline" the Progress page
compares against.

The questions live in a **JSON file** supplied by the team, not the database, because they are a
small, fixed set shared by everyone.

### Decisions made

| Topic                       | Decision                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| Question → syllabus mapping | Each question is tagged with a **domain** (M1–M4) only                                       |
| Question format             | All **single-answer multiple choice**; optional **code block** and **Mermaid diagram**       |
| "I don't know"              | The app adds an **"I don't know"** choice to every question; scored 0, stored as `idk`       |
| Weighting                   | **Per-question points** from the file; domain score = points earned / points possible        |
| Retakes                     | **Once only**                                                                                |
| Order                       | **Questions and options shuffled per student**, stable across reloads                        |
| Review gate                 | **Approved-only outside development**; development serves pending items with a banner        |
| Stored result               | **Responses (option or idk) + time per question, plus the domain scores computed at submit** |
| Approach                    | JSON on the API + a `DiagnosticResult` table + domain-seeded mastery (Approach A)            |

### Constraints this design must respect

- Answer keys and explanations never reach the browser; grading is server-side only (CLAUDE.md,
  `progress-sync/` "never trusts client-calculated mastery").
- `ItemResponse.itemId` is a required FK to `PracticeItem`, so JSON questions cannot be stored as
  `ItemResponse` rows — the result needs its own storage.
- Mastery is recomputed from the full server-side history on every update
  (`computeMasteryEstimate` folds observations from `BKT_PRIOR_L0 = 0.3`). A seeded number would be
  overwritten by the next recompute unless the recompute starts from it.
- The Study Plan ranking, Study Profile Radar and Mock Exam projections currently ignore
  `MasteryEstimate` rows with `observationCount === 0`.
- **Design rule 3:** every item is `"source": "ai_drafted"`; none may reach students until a human
  has set `"reviewStatus": "approved"` (section 3).
- No new backend module — work fits the existing module map.

## 2. The question file

**Location:** `apps/api/src/content-bank/pre-assessment/pre-assessment.json` — inside the API so
answer keys and explanations are never bundled into a client app. Edited through normal code
review; no admin UI.

**Loading:** the Nest build does not copy `.json` files from `src/` into `dist/` by default. The
file is registered as an asset in `apps/api/nest-cli.json` (`compilerOptions.assets`, watched in
dev) and read from disk next to the compiled service, so `nest build` and `nest start --watch` both
ship it and pick up edits.

### Structure (the team's format, used as-is)

```json
{
  "meta": {
    "name": "Pebble diagnostic pretest - Form A",
    "version": 1,
    "totalPoints": 100,
    "pointsPerModule": 25,
    "difficultyPoints": { "easy": 3, "medium": 5, "hard": 7 },
    "modules": {
      "M1": "Software Development",
      "M2": "Data Management",
      "M3": "…",
      "M4": "IT Business"
    },
    "rules": ["…"]
  },
  "items": [
    {
      "id": "dx-a-m1-2",
      "slot": "M1-2",
      "module": "M1",
      "subtopic": "Programming",
      "difficulty": "medium",
      "cognitive": "apply",
      "format": "code",
      "stem": "What does this Java code print?",
      "options": ["8", "40", "20", "60"],
      "correctIndex": 2,
      "points": 5,
      "explanation": "…",
      "code": { "language": "java", "text": "int[] a = {2, 4, 6, 8};\n…" },
      "diagram": null,
      "form": "A",
      "reviewStatus": "pending_review",
      "source": "ai_drafted",
      "isDiagnostic": true,
      "version": 1
    }
  ]
}
```

### How each field is used

| Field                                                                                             | Use                                                                                                   |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `meta.version`                                                                                    | The question-set version — sent to the page, echoed back on submit, recorded on each result           |
| `meta.name`, `meta.modules`, `meta.rules`                                                         | Informational; `modules` keys must be exactly M1–M4                                                   |
| `meta.totalPoints`, `meta.pointsPerModule`, `meta.difficultyPoints`                               | Cross-checked by the validator against the items                                                      |
| `id`                                                                                              | Stable question id. Never reused for a different question once published                              |
| `module`                                                                                          | The domain (M1–M4)                                                                                    |
| `stem`                                                                                            | Question text                                                                                         |
| `options`                                                                                         | Plain strings. Each option's **original index** is its hidden id, so shuffling never affects grading  |
| `correctIndex`                                                                                    | The answer key. **Server only**                                                                       |
| `points`                                                                                          | Points for a correct answer                                                                           |
| `explanation`                                                                                     | **Server only** — the Diagnostic gives no feedback. Kept for audit and a possible later review screen |
| `code`                                                                                            | `{ language, text }` or `null` — a code block shown under the stem                                    |
| `diagram`                                                                                         | `{ type: "mermaid", source }` or `null` — drawn in the browser from the Mermaid text                  |
| `reviewStatus`                                                                                    | Review gate (section 3)                                                                               |
| `form`                                                                                            | `"A"` for the pretest. Recorded on the result; Form B (post-test) is out of scope                     |
| `slot`, `subtopic`, `difficulty`, `cognitive`, `format`, `source`, `isDiagnostic`, item `version` | Metadata — validated, not shown to students                                                           |

There are no image questions. Diagrams are Mermaid text, so no image hosting is needed.

### Validation

On API startup the file is parsed and validated; **any failure stops the API from starting** with a
message naming the offending item and rule. Checks:

- exactly 20 items, unique `id`s and unique `slot`s;
- every `module` is M1–M4, and each has exactly 5 items;
- `stem` non-empty; `options` has 2+ unique, non-empty strings; `correctIndex` is a valid index;
- `points` equals `meta.difficultyPoints[difficulty]`; each module's points sum to
  `meta.pointsPerModule`; all points sum to `meta.totalPoints`;
- `code` is `null` or has non-empty `language` and `text`; `diagram` is `null` or has
  `type: "mermaid"` and non-empty `source`;
- `reviewStatus` is `pending_review` or `approved`; `form` is the same on every item.

The same validator runs in a unit test, so a broken file fails CI.

## 3. Review gate (design rule 3)

All 20 items are AI-drafted. `PreAssessmentService` decides whether the set may be served:

- **Production** (`NODE_ENV=production`): `GET /student/pre-assessment` responds **503** with code
  `PRE_ASSESSMENT_NOT_REVIEWED` unless **every** item is `reviewStatus: "approved"`. The page
  shows "The pre-assessment isn't available yet" and lets onboarding continue without it.
- **Development / test:** pending items are served, and the response carries `unreviewed: true` so
  the page shows a visible **"Unreviewed questions — development only"** banner.

Approving an item is a human edit of the file (`"reviewStatus": "approved"`) through code review —
the file's own rule.

## 4. Components

All in existing modules:

| Module           | Responsibility                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `content-bank/`  | `PreAssessmentService`: load + validate the file at startup; apply the review gate; build a student's view (answers and explanations removed, questions and options shuffled per student); grade a submission |
| `progress-sync/` | Save the `DiagnosticResult`; seed mastery and baseline snapshots; supply per-topic BKT priors to every mastery recompute                                                                                      |
| `student/`       | The two routes; orchestrates content-bank grading → progress-sync persistence                                                                                                                                 |

### Per-student shuffle

Deterministic, seeded from a hash of `userId + version` (question order) and
`userId + version + id` (option order), using a small seeded PRNG (mulberry32) and a Fisher–Yates
shuffle. Same student → same order on every load; different students → different orders. Grading
uses each option's original index, so the displayed order never affects scoring. The "I don't
know" choice is added by the page, always last, and is never shuffled.

## 5. API

### `GET /student/pre-assessment`

```ts
type PreAssessmentView =
  | {
      status: 'not-started';
      version: number;
      form: string;
      unreviewed: boolean; // true only in development when any item is pending review
      questions: PreAssessmentQuestion[];
    }
  | { status: 'completed'; result: PreAssessmentResult };

interface PreAssessmentQuestion {
  id: string;
  domain: 'M1' | 'M2' | 'M3' | 'M4';
  points: number;
  stem: string;
  code: { language: string; text: string } | null;
  diagram: { type: 'mermaid'; source: string } | null;
  /** Shuffled for this student. `id` is the option's original index as a string. */
  options: Array<{ id: string; text: string }>;
}
```

### `POST /student/pre-assessment`

Request:

```ts
interface SubmitPreAssessment {
  version: number;
  responses: Array<{
    questionId: string;
    /** An option id from the GET payload, or "idk" for "I don't know". */
    choice: string;
    /** Time spent on this question in the page, in milliseconds (0 or more). */
    timeMs: number;
  }>;
}
```

1. `version` ≠ current file version → **409** with code `PRE_ASSESSMENT_VERSION_CHANGED`.
2. Unknown or duplicate `questionId`, a `choice` that is neither `idk` nor one of that question's
   option ids, or a negative `timeMs` → **400**.
3. Grade: a question earns its `points` if `choice` equals `String(correctIndex)`, else 0. `idk`
   and questions absent from `responses` (skipped) score 0.
4. In **one transaction**: insert `DiagnosticResult` and seed mastery (section 7).
5. A second submission (unique `userId`) → **409** with code `PRE_ASSESSMENT_ALREADY_COMPLETED`.
6. Respond with `PreAssessmentResult`.

```ts
interface PreAssessmentResult {
  version: number;
  form: string;
  totalEarned: number;
  totalPossible: number;
  domains: Array<{ code: 'M1' | 'M2' | 'M3' | 'M4'; earned: number; possible: number }>;
  submittedAt: string;
}
```

Shapes live in `packages/types/src/interfaces/pre-assessment.interface.ts`. DTOs use the existing
class-validator conventions (`SubmitPreAssessmentDto`).

## 6. Data model

New Prisma model, added via `prisma migrate dev`:

```prisma
model DiagnosticResult {
  id                 String   @id @default(uuid(7)) @db.Uuid
  userId             String   @unique @map("user_id") @db.Uuid
  user               User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  /// The pre-assessment.json `meta.version` this attempt was graded against.
  questionSetVersion Int      @map("question_set_version")
  /// The items' `form` (e.g. "A").
  form               String
  /// `[{ questionId, choice: optionIndex | "idk" | null (skipped), timeMs, earned }]` — every
  /// question in the set. Audit only; never returned with answer keys.
  responses          Json
  /// `PreAssessmentDomainScore[]` computed at submit — the basis of the domain priors.
  domainScores       Json     @map("domain_scores")
  totalEarned        Int      @map("total_earned")
  totalPossible      Int      @map("total_possible")
  submittedAt        DateTime @default(now()) @map("submitted_at") @db.Timestamptz(3)

  @@map("diagnostic_results")
}
```

- `@unique userId` enforces once-only at the database level.
- Scores are stored as computed at submit, so they always match what seeded the knowledge map,
  even if an answer key is corrected later.
- The Diagnostic no longer creates a `PracticeSession`; baseline snapshots are written with
  `sessionId: null`.

## 7. Mastery seeding

### Domain prior

`prior(domain) = clamp(earned / possible, 0.05, 0.95)`. The clamp keeps BKT able to move: a prior of
exactly 0 or 1 can never change.

### On submit (same transaction as the result)

For every Topic in each domain (all syllabus topics, via `topic → subsection → section → domain`):

- upsert `MasteryEstimate` with `estimate = prior(domain)` and `observationCount = 0`;
- insert `MasterySnapshot` with `estimate = prior(domain)`, `isBaseline = true`, `sessionId = null`.

### Recompute starts from the prior

- `computeMasteryEstimate(observations, prior = BKT_PRIOR_L0)` gains a `prior` parameter.
- New helper `loadTopicPriors(tx, userId, topicIds): Map<topicId, number>` — the topic's domain
  prior from the user's `DiagnosticResult`, else `BKT_PRIOR_L0` (0.3) for a student without one.
- Both recompute sites in `progress-sync.service.ts` (practice response, Mock Exam) pass the topic's
  prior; the old Diagnostic recompute is removed. Mastery stays fully server-derived: stored result + stored
  responses.

### Seeded rows count as data

Change the "has data" filter from `observationCount > 0` to "a `MasteryEstimate` row exists" in:

- `roadmap-ranking.util.ts` (`rankRoadmapTopics` — weak / not-started / strong buckets);
- `progress-insights.service.ts` (`getStudyProfileRadar` current profile);
- `mock-exam.service.ts` (biggest-gain / by-section current estimates).

Before this change every row has ≥ 1 observation, so the only zero-observation rows are the seeded
ones. Effect on the Study Plan: topics in the weakest domain rank first; ties within a domain fall
back to syllabus order and are re-ranked as practice moves them; topics with no practice items are
still skipped as priorities. The Knowledge Map labels a seeded, unpractised topic as coming from the
pre-assessment.

## 8. Student page (`apps/student/app/pre-assessment/page.tsx`)

Keeps the current exam frame (header with zoom, footer with tools, question dots, Finish session).

- Loads `GET /student/pre-assessment`; `completed` → continue to the next onboarding step;
  `PRE_ASSESSMENT_NOT_REVIEWED` → "isn't available yet" message, onboarding continues.
- `unreviewed: true` → a persistent "Unreviewed questions — development only" banner.
- `ExamMcqQuestion` shows the domain tile, the question's own points, then under the stem:
  - the **code block** (monospace, horizontal scroll, scales with zoom);
  - the **Mermaid diagram**, rendered client-side with the `mermaid` package (exact pinned version,
    `securityLevel: "strict"`, lazy-loaded only when a question has a diagram). If rendering fails,
    the Mermaid source is shown as text instead.
- Options keep their line breaks (`white-space: pre-wrap`) and use monospace when an option spans
  several lines (the SQL and pseudocode answers). Labels follow display order (①②③④), with
  **"I don't know"** always last and unnumbered.
- The page tracks time on each question (time the question is on screen, summed across visits).
- Responses and times are mirrored to `sessionStorage` (key includes the student's email — the
  identity cookie has no user id — and `version`) so a refresh keeps progress; cleared after a successful submit. Convenience only — the server never
  reads it.
- Finish session posts the responses, then continues to "Your suggested roadmap".

## 9. Error handling

| Situation                          | Behaviour                                                                   |
| ---------------------------------- | --------------------------------------------------------------------------- |
| `PRE_ASSESSMENT_ALREADY_COMPLETED` | Load the saved result and continue; no second score                         |
| `PRE_ASSESSMENT_VERSION_CHANGED`   | "The questions were updated. Reload to start again." Clear stored responses |
| `PRE_ASSESSMENT_NOT_REVIEWED`      | "The pre-assessment isn't available yet"; onboarding continues without it   |
| Network / 5xx on submit            | Keep responses on screen and in storage; show a retry message               |
| Invalid question file              | API fails to start (section 2)                                              |
| Mermaid fails to render            | Show the diagram's source text; the question still works                    |

## 10. Content fixes for the team before approval

Found while reading the file. These are content edits for the team (AI-drafted items need human
review anyway); the implementation does not change question text.

- **dx-a-m1-5:** the explanation says "Only the first order does this", but the correct option is
  the second (`② → ③ → ④ → ①`; `correctIndex: 1` is right).
- **dx-a-m4-2:** the explanation says "The second option describes an all-channel network", but the
  second option is the correct (wheel) answer; it means the first option.
- **Position references:** explanations must not refer to option positions ("the first order",
  "the second option"), since options are shuffled per student.
- **dx-a-m1-5 label clash:** its options are written with ①–④, which refer to the numbered
  statements in its code block, while the exam UI labels options ①②③④. Relabel that item's
  statements (for example S1–S4) so students don't see "① ④ → ③ → ② → ①".

## 11. Removals and follow-ups

- Remove `GET /student/practice/diagnostic-items` and
  `POST /student/practice/sessions/:id/diagnostic-responses`, plus
  `ContentBankService.listDiagnosticItems`, `ProgressSyncService.recordDiagnosticResponses`, and
  their client helpers in `apps/student/lib/diagnostic-api.ts`.
- `student-notifications.service.ts`: the diagnostic reminder checks for a `DiagnosticResult` row
  instead of a completed DIAGNOSTIC session.
- Add `mermaid` to `packages/ui` (where `MermaidDiagram` lives), exact version `11.4.1`.
- Update `docs/CODE-MAP.md`; log the decisions in `CLOSED_DECISIONS.md` (BACKEND, API-ENDPOINTS,
  DATABASE).

## 12. Testing

- **Validator:** the real file passes; each broken-file case (count, duplicate id, bad module,
  wrong points sum, bad `correctIndex`, bad code/diagram shape) fails with a clear message.
- **Review gate:** production with any pending item → 503; development → served with
  `unreviewed: true`; all approved → served with `unreviewed: false`.
- **Shuffle:** deterministic per student; differs across students; option ids stay original
  indexes.
- **Student view:** `correctIndex` and `explanation` never present in the GET payload.
- **Grading:** right / wrong / `idk` / skipped, per-question points, per-domain totals, time stored.
- **Mastery:** clamp at 0.05 / 0.95; every topic seeded with its domain prior plus a baseline
  snapshot; later practice recomputes from the domain prior; no-result student still uses 0.3.
- **Once only:** second submit → 409; version mismatch → 409.
- **Study Plan:** seeded topics rank by prior, weakest domain first.
- Typecheck, lint and the full test suite pass.

## 13. Out of scope

- Form B (post-test) and comparing pre/post results.
- Admin editing or approval of the question set in the admin panel.
- Topic-level tagging of questions (domain only, per decision).
- Retakes.
- Showing explanations to students.
