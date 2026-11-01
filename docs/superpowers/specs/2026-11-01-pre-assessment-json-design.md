# Pre-assessment from a JSON question set — design

- **Date:** 2026-11-01
- **Status:** Approved in conversation, awaiting written-spec review
- **Scope:** Diagnostic Placement Assessment (SRS UC-2.1) — question source, grading, result
  storage, and how the result seeds mastery for the Knowledge Map and Study Plan.

## 1. Intent

The pre-assessment is a fixed set of **20 multiple-choice questions**, the same for every student,
taken **once** during onboarding. Its score is what matters: it is the baseline for the student's
initial Knowledge Map and Study Plan, and the "Diagnostic baseline" the Progress page compares
against.

The team wants the questions kept in a **JSON file**, not the database, because they are a small,
fixed set shared by everyone.

### Decisions made

| Topic                       | Decision                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------- |
| Question → syllabus mapping | Each question is tagged with a **domain** (M1–M4) only                                               |
| Question format             | All **multiple choice**, one correct option; images may appear **in the question**, options are text |
| Weighting                   | **Per-question points** in the file; domain score = points earned / points possible                  |
| Retakes                     | **Once only**                                                                                        |
| Order                       | **Questions and options shuffled per student**, stable across reloads                                |
| Approach                    | JSON on the API + a `DiagnosticResult` table + domain-seeded mastery (Approach A)                    |

### Constraints this design must respect

- Answer keys never reach the browser; grading is server-side only (CLAUDE.md, `progress-sync/`
  "never trusts client-calculated mastery").
- `ItemResponse.itemId` is a required FK to `PracticeItem`, so JSON questions cannot be stored as
  `ItemResponse` rows — the result needs its own storage.
- Mastery is recomputed from the full server-side history on every update
  (`computeMasteryEstimate` folds observations from `BKT_PRIOR_L0 = 0.3`). A seeded number would be
  overwritten by the next recompute unless the recompute starts from it.
- The Study Plan ranking, Study Profile Radar and Mock Exam projections currently ignore
  `MasteryEstimate` rows with `observationCount === 0`.
- Design rule 2 (originally authored items) and rule 3 (AI-drafted items go through review): the
  real 20 questions are authored by the team, not generated.
- No new backend module — work fits the existing module map.

## 2. The question file

**Location:** `apps/api/src/content-bank/pre-assessment/pre-assessment.json` — inside the API so
the answer key is never bundled into a client app. Edited through normal code review; no admin UI.

**Loading:** the Nest build does not copy `.json` files from `src/` into `dist/` by default. The
file is registered as an asset in `apps/api/nest-cli.json` (`compilerOptions.assets`, watched in
dev) and read from disk next to the compiled service, so `nest build` and `nest start --watch` both
ship it and pick up edits.

**Images:** `apps/student/public/pre-assessment/` — served by the student app as static files and
covered by the PWA cache.

### Schema

```json
{
  "version": 1,
  "questions": [
    {
      "id": "pa-01",
      "domain": "M1",
      "points": 2,
      "prompt": "Which UML relationship does the diagram show?",
      "image": {
        "src": "/pre-assessment/pa-01.png",
        "alt": "Class A with a hollow arrow to class B"
      },
      "options": [
        { "id": "a", "text": "Association" },
        { "id": "b", "text": "Generalization" },
        { "id": "c", "text": "Aggregation" },
        { "id": "d", "text": "Dependency" }
      ],
      "answer": "b",
      "shuffleOptions": true
    }
  ]
}
```

| Field            | Rule                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------- |
| `version`        | Integer ≥ 1. Bumped whenever questions change; recorded on each result                       |
| `id`             | Unique, stable (`pa-01`…). Never reused for a different question once published              |
| `domain`         | One of `M1`–`M4`                                                                             |
| `points`         | Integer ≥ 1                                                                                  |
| `prompt`         | Non-empty text                                                                               |
| `image`          | Optional. `src` is a path under the student app's `public/`; `alt` is required and non-empty |
| `options`        | 2+ options with unique ids and non-empty text                                                |
| `answer`         | Must equal one of the question's option ids                                                  |
| `shuffleOptions` | Optional, default `true`. `false` keeps the written order (e.g. "All of the above")          |

### Validation

On API startup the file is parsed and validated; **any failure stops the API from starting** with a
message naming the offending question and rule. Checks:

- exactly 20 questions;
- unique question ids;
- every domain M1–M4 has at least one question;
- every field rule in the table above.

The same validator runs in a unit test, so a broken file fails CI.

### Placeholder content

The repo ships a placeholder file whose prompts are clearly marked
**"SAMPLE — replace before release"**, used for development and tests only. The team replaces it
with the real 20 questions and their images before release. The placeholder must not be presented
as real content.

## 3. Components

All in existing modules:

| Module           | Responsibility                                                                                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `content-bank/`  | `PreAssessmentService`: load + validate the file at startup; build a student's view (answers removed, questions and options shuffled per student); grade a submission |
| `progress-sync/` | Save the `DiagnosticResult`; seed mastery and baseline snapshots; supply per-topic BKT priors to every mastery recompute                                              |
| `student/`       | The two routes; orchestrates content-bank grading → progress-sync persistence                                                                                         |

### Per-student shuffle

Deterministic, seeded from a hash of `userId + version` (question order) and
`userId + version + questionId` (option order), using a small seeded PRNG (e.g. mulberry32) and a
Fisher–Yates shuffle. Same student → same order on every load; different students → different
orders. Questions with `shuffleOptions: false` keep their written option order. Grading uses option
ids, so the displayed order never affects scoring. The ①②③④ numbering follows display order.

## 4. API

### `GET /student/pre-assessment`

```ts
type PreAssessmentView =
  | { status: 'not-started'; version: number; questions: PreAssessmentQuestion[] }
  | { status: 'completed'; result: PreAssessmentResult };

interface PreAssessmentQuestion {
  id: string;
  domain: 'M1' | 'M2' | 'M3' | 'M4';
  points: number;
  prompt: string;
  image: { src: string; alt: string } | null;
  options: Array<{ id: string; text: string }>; // shuffled for this student; no `answer`
}
```

### `POST /student/pre-assessment`

Request: `{ version: number; answers: Array<{ questionId: string; optionId: string }> }`

1. `version` ≠ current file version → **409** with code `PRE_ASSESSMENT_VERSION_CHANGED`.
2. Unknown or duplicate `questionId`, or an `optionId` not belonging to its question →
   **400**.
3. Grade: a question earns its `points` if `optionId === answer`, else 0. Questions absent from
   `answers` are unanswered and score 0.
4. In **one transaction**: insert `DiagnosticResult` and seed mastery (section 6).
5. A second submission (unique `userId`) → **409** with code `PRE_ASSESSMENT_ALREADY_COMPLETED`.
6. Respond with `PreAssessmentResult`.

```ts
interface PreAssessmentResult {
  version: number;
  totalEarned: number;
  totalPossible: number;
  domains: Array<{ code: 'M1' | 'M2' | 'M3' | 'M4'; earned: number; possible: number }>;
  submittedAt: string;
}
```

Shapes live in `packages/types/src/interfaces/pre-assessment.interface.ts`. DTOs use the existing
class-validator conventions (`SubmitPreAssessmentDto`).

## 5. Data model

New Prisma model, added via `prisma migrate dev`:

```prisma
model DiagnosticResult {
  id                 String   @id @default(uuid(7)) @db.Uuid
  userId             String   @unique @map("user_id") @db.Uuid
  user               User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  /// The pre-assessment.json `version` this attempt was graded against.
  questionSetVersion Int      @map("question_set_version")
  /// `{ [questionId]: optionId }` — what the student picked. Audit only; never returned with keys.
  answers            Json
  /// `{ M1: { earned, possible }, ... }` — the basis of the domain priors.
  domainScores       Json     @map("domain_scores")
  totalEarned        Int      @map("total_earned")
  totalPossible      Int      @map("total_possible")
  submittedAt        DateTime @default(now()) @map("submitted_at") @db.Timestamptz(3)

  @@map("diagnostic_results")
}
```

`@unique userId` enforces once-only at the database level. The Diagnostic no longer creates a
`PracticeSession`; baseline snapshots are written with `sessionId: null`.

## 6. Mastery seeding

### Domain prior

`prior(domain) = clamp(earned / possible, 0.05, 0.95)`. The clamp keeps BKT able to move: a
prior of exactly 0 or 1 can never change.

### On submit (same transaction as the result)

For every Topic in each domain (all syllabus topics, via `topic → subsection → section → domain`):

- upsert `MasteryEstimate` with `estimate = prior(domain)` and `observationCount = 0`;
- insert `MasterySnapshot` with `estimate = prior(domain)`, `isBaseline = true`, `sessionId = null`.

### Recompute starts from the prior

- `computeMasteryEstimate(observations, prior = BKT_PRIOR_L0)` gains a `prior` parameter.
- New helper `loadTopicPriors(tx, userId, topicIds): Map<topicId, number>` — the topic's domain
  prior from the user's `DiagnosticResult`, else `BKT_PRIOR_L0` (0.3) for a student without one.
- All three recompute sites in `progress-sync.service.ts` (practice response, session completion,
  Mock Exam) pass the topic's prior. Mastery stays fully server-derived: stored result + stored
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

## 7. Student page (`apps/student/app/pre-assessment/page.tsx`)

Keeps the current exam frame (header with zoom, footer with tools, question dots, Finish session).

- Loads `GET /student/pre-assessment`; `completed` → continue to the next onboarding step.
- `ExamMcqQuestion` shows the domain tile, the question's own points, and an optional image below
  the prompt (alt text, fits the column, lazy-loaded, scales with zoom).
- Answers are keyed by question id and mirrored to `sessionStorage` (key includes user and
  `version`) so a refresh keeps progress; cleared after a successful submit. Convenience only — the
  server never reads it.
- Finish session posts the answers, then continues to "Your suggested roadmap".

## 8. Error handling

| Situation                          | Behaviour                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------- |
| `PRE_ASSESSMENT_ALREADY_COMPLETED` | Load the saved result and continue; no second score                       |
| `PRE_ASSESSMENT_VERSION_CHANGED`   | "The questions were updated. Reload to start again." Clear stored answers |
| Network / 5xx on submit            | Keep answers on screen and in storage; show a retry message               |
| Invalid question file              | API fails to start (section 2)                                            |
| Missing image                      | Browser shows alt text; the question still works                          |

## 9. Removals and follow-ups

- Remove `GET /student/practice/diagnostic-items` and
  `POST /student/practice/sessions/:id/diagnostic-responses`, plus
  `ContentBankService.listDiagnosticItems`, `ProgressSyncService.recordDiagnosticResponses`, and
  their client helpers in `apps/student/lib/diagnostic-api.ts`.
- `student-notifications.service.ts`: the diagnostic reminder checks for a `DiagnosticResult` row
  instead of a completed DIAGNOSTIC session.
- Update `docs/CODE-MAP.md`; log the decisions in `CLOSED_DECISIONS.md` (BACKEND, API-ENDPOINTS,
  DATABASE).

## 10. Testing

- **Validator:** the placeholder file passes; each broken-file case fails with a clear message.
- **Shuffle:** deterministic per student; differs across students; `shuffleOptions: false` respected.
- **Student view:** `answer` never present in the GET payload.
- **Grading:** right / wrong / unanswered, per-question points, per-domain totals.
- **Mastery:** clamp at 0.05 / 0.95; every topic seeded with its domain prior plus a baseline
  snapshot; later practice recomputes from the domain prior; no-result student still uses 0.3.
- **Once only:** second submit → 409; version mismatch → 409.
- **Study Plan:** seeded topics rank by prior, weakest domain first.
- Typecheck, lint and the full test suite pass.

## 11. Out of scope

- Admin editing of the question set.
- Topic-level tagging of questions (domain only, per decision).
- Retakes.
- Non-MCQ question types and image options.
