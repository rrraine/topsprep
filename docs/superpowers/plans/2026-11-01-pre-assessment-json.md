# Pre-assessment from a JSON Question Set — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve the Diagnostic pre-assessment from the team's 20-question JSON file, grade it on the server, store one result per student, and seed every topic's starting mastery from its domain score so the Knowledge Map and Study Plan start from it.

**Architecture:** `content-bank/` loads and validates `pre-assessment.json` at startup, gates unreviewed items in production, builds a per-student shuffled view without answer keys, and grades submissions. `progress-sync/` stores a `DiagnosticResult` row (unique per user), seeds `MasteryEstimate` + baseline `MasterySnapshot` rows for every topic from its domain's clamped score, and makes every BKT recompute start from that domain prior. `student/` exposes `GET/POST /student/pre-assessment`; the student page renders code blocks, Mermaid diagrams and an "I don't know" choice.

**Tech Stack:** NestJS 11 (ESM, `"type": "module"`), Prisma 7.10.0, PostgreSQL, Vitest, Next.js 16 / React 19, TanStack Query 5, Tailwind 4, `mermaid` 11.4.1 (new).

**Spec:** `docs/superpowers/specs/2026-11-01-pre-assessment-json-design.md`

## Global Constraints

- Answer keys (`correctIndex`) and `explanation` never appear in any API response or client bundle.
- Grading and mastery are computed on the server only; nothing score-related is read from the client.
- Exactly 20 items, exactly 5 per domain M1–M4; `points` must equal `meta.difficultyPoints[difficulty]`; each domain sums to `meta.pointsPerModule` (25); all items sum to `meta.totalPoints` (100).
- Production (`NODE_ENV=production`) serves the pre-assessment only when every item is `"reviewStatus": "approved"`; otherwise 503 with code `PRE_ASSESSMENT_NOT_REVIEWED`.
- Error codes (exact strings): `PRE_ASSESSMENT_VERSION_CHANGED` (409), `PRE_ASSESSMENT_ALREADY_COMPLETED` (409), `PRE_ASSESSMENT_NOT_REVIEWED` (503).
- "I don't know" choice value is exactly `"idk"`; it scores 0.
- Domain prior = `clamp(earned / possible, 0.05, 0.95)`.
- One `DiagnosticResult` per user (`@unique userId`) — once only.
- Schema changes only through `prisma migrate dev` (never hand-edited SQL for this table).
- `mermaid` pinned to exactly `11.4.1`, initialized with `securityLevel: 'strict'`.
- Commit format: `[MODULE] <type>: <Sentence case description>`, header ≤ 100 characters.
- No `console.log`; explicit return types and JSDoc on non-trivial functions (CONVENTIONS).
- Do not edit question text in `pre-assessment.json` (content fixes belong to the team — spec §10).

## Review Focus

- A student double-clicks Finish or submits from two tabs at once → the second request must get 409 `PRE_ASSESSMENT_ALREADY_COMPLETED` (from the unique constraint), never a 500. Test pinned in Task 6.
- A student finishes having skipped every question → the submit succeeds, every domain scores 0, and every topic seeds at 0.05. Tests pinned in Task 4 and Task 6.
- A student switches to another app mid-question → time while the tab is hidden is not counted toward that question. Test pinned in Task 9.
- A student refreshes mid-attempt → saved choices and times come back; progress saved under an older question-set version is ignored, not merged. Test pinned in Task 9.
- A student who practised before taking the pre-assessment (skipped it in onboarding, came back via the reminder) → their already-practised topics are recomputed from the new domain prior with their real answer counts, not overwritten with 0 answers. Test pinned in Task 6.

---

## File Structure

**API — `apps/api/src/`**

- `content-bank/pre-assessment/pre-assessment.json` — the team's question file (exists, uncommitted).
- `content-bank/pre-assessment/pre-assessment.schema.ts` — file types + `validatePreAssessmentFile`.
- `content-bank/pre-assessment/pre-assessment.fixture.ts` — a valid 20-item fixture for tests.
- `content-bank/pre-assessment/seeded-shuffle.util.ts` — deterministic shuffle.
- `content-bank/pre-assessment/pre-assessment.service.ts` — load, review gate, student view, grading.
- `content-bank/content-bank.module.ts`, `content-bank/index.ts` — register/export the service.
- `progress-sync/bkt.util.ts` — `diagnosticPrior`, `computeMasteryEstimate(observations, prior)`.
- `progress-sync/progress-sync.service.ts` — `loadTopicPriors`, result storage, seeding; remove `recordDiagnosticResponses`.
- `roadmap/roadmap-ranking.util.ts`, `roadmap/progress-insights.service.ts`, `mock-exam/mock-exam.service.ts` — seeded rows count as data.
- `student/dto/submit-pre-assessment.dto.ts` — request DTO.
- `student/student.controller.ts`, `student/student.service.ts`, `student/student-notifications.service.ts` — routes, orchestration, reminder signal; remove old diagnostic routes.
- `apps/api/nest-cli.json` — ship the JSON as an asset.

**Shared**

- `packages/types/src/interfaces/pre-assessment.interface.ts`, `packages/types/src/constants/pre-assessment.constant.ts`, `packages/types/src/index.ts`.
- `packages/db/schema.prisma` + new migration — `DiagnosticResult`.

**Student app — `apps/student/`**

- `lib/pre-assessment-api.ts` (replaces `lib/diagnostic-api.ts`), `lib/pre-assessment-progress.ts`, `lib/question-clock.ts` + specs.
- `app/constants/practice.constant.ts` — endpoint constant.
- `app/pre-assessment/page.tsx` — rewritten.

**UI — `packages/ui/src/`**

- `components/exam/ExamMcqQuestion.tsx` — code block, diagram, extra "I don't know" option, multi-line options.
- `components/exam/ExamCodeBlock.tsx`, `components/exam/MermaidDiagram.tsx` — new.
- `components/exam/ExamZoomControl.tsx` — `EXAM_CODE_FONT_PX`.
- `components/progress/KnowledgeMapPanels.tsx` — "From your pre-assessment" label.
- `index.ts` — exports; `package.json` — `mermaid`.

---

### Task 1: Shared types and the `DiagnosticResult` table

**Files:**

- Create: `packages/types/src/interfaces/pre-assessment.interface.ts`
- Create: `packages/types/src/constants/pre-assessment.constant.ts`
- Modify: `packages/types/src/index.ts`
- Modify: `packages/db/schema.prisma` (new model + `User` relation)
- Create: `packages/db/migrations/<timestamp>_add_diagnostic_result/migration.sql` (generated)

**Interfaces:**

- Produces: types `PreAssessmentQuestion`, `PreAssessmentView`, `PreAssessmentResult`, `PreAssessmentDomainScore`, `PreAssessmentResponseInput`, `SubmitPreAssessmentRequest`, `GradedPreAssessmentResponse`, `PreAssessmentErrorCode`, `PreAssessmentCodeBlock`, `PreAssessmentDiagram`; constant `PRE_ASSESSMENT_IDK_CHOICE = 'idk'`; Prisma model `DiagnosticResult` (`prisma.diagnosticResult`).

- [ ] **Step 1: Create the shared types**

`packages/types/src/interfaces/pre-assessment.interface.ts`:

```ts
import type { TopcitModuleCode } from './student-dashboard.interface.js';

/** A code snippet shown under a pre-assessment question. */
export interface PreAssessmentCodeBlock {
  language: string;
  text: string;
}

/** A diagram drawn in the browser from Mermaid source. */
export interface PreAssessmentDiagram {
  type: 'mermaid';
  source: string;
}

/** One question as a student receives it — no answer key, no explanation. */
export interface PreAssessmentQuestion {
  id: string;
  domain: TopcitModuleCode;
  points: number;
  stem: string;
  code: PreAssessmentCodeBlock | null;
  diagram: PreAssessmentDiagram | null;
  /** Shuffled for this student. `id` is the option's original index as a string. */
  options: Array<{ id: string; text: string }>;
}

/** Points earned vs. possible in one domain. */
export interface PreAssessmentDomainScore {
  code: TopcitModuleCode;
  earned: number;
  possible: number;
}

/** A submitted pre-assessment, as stored and returned. */
export interface PreAssessmentResult {
  version: number;
  form: string;
  totalEarned: number;
  totalPossible: number;
  domains: PreAssessmentDomainScore[];
  submittedAt: string;
}

/** `GET /student/pre-assessment`. */
export type PreAssessmentView =
  | {
      status: 'not-started';
      version: number;
      form: string;
      /** True only outside production while any item is still pending review. */
      unreviewed: boolean;
      questions: PreAssessmentQuestion[];
    }
  | { status: 'completed'; result: PreAssessmentResult };

/** One answer in a submission. */
export interface PreAssessmentResponseInput {
  questionId: string;
  /** An option id from the GET payload, or `PRE_ASSESSMENT_IDK_CHOICE`. */
  choice: string;
  /** Time spent on the question in the page, in milliseconds. */
  timeMs: number;
}

/** `POST /student/pre-assessment` body. Skipped questions are simply absent. */
export interface SubmitPreAssessmentRequest {
  version: number;
  responses: PreAssessmentResponseInput[];
}

/** One question's graded outcome, as stored on the result row (audit only). */
export interface GradedPreAssessmentResponse {
  questionId: string;
  /** The picked option's original index, `'idk'`, or `null` when skipped. */
  choice: number | 'idk' | null;
  timeMs: number;
  earned: number;
}

export type PreAssessmentErrorCode =
  | 'PRE_ASSESSMENT_VERSION_CHANGED'
  | 'PRE_ASSESSMENT_ALREADY_COMPLETED'
  | 'PRE_ASSESSMENT_NOT_REVIEWED';
```

`packages/types/src/constants/pre-assessment.constant.ts`:

```ts
/** The choice value the student app sends for "I don't know". Scores 0. */
export const PRE_ASSESSMENT_IDK_CHOICE = 'idk';
```

- [ ] **Step 2: Export them**

Append to `packages/types/src/index.ts`:

```ts
export * from './interfaces/pre-assessment.interface.js';
export * from './constants/pre-assessment.constant.js';
```

- [ ] **Step 3: Add the Prisma model**

In `packages/db/schema.prisma`, add to `model User` (next to `masterySnapshots MasterySnapshot[]`):

```prisma
  diagnosticResult        DiagnosticResult?
```

Add a new model after `model MasterySnapshot`:

```prisma
/// The student's one pre-assessment attempt (Diagnostic Placement Assessment, SRS UC-2.1),
/// graded against `apps/api/src/content-bank/pre-assessment/pre-assessment.json`. Its domain
/// scores are the BKT priors every topic's mastery starts from (ProgressSyncService).
model DiagnosticResult {
  id                 String   @id @default(uuid(7)) @db.Uuid
  /// Unique — the pre-assessment is taken once.
  userId             String   @unique @map("user_id") @db.Uuid
  user               User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  /// The question file's `meta.version` this attempt was graded against.
  questionSetVersion Int      @map("question_set_version")
  /// The items' `form` (e.g. "A").
  form               String
  /// `GradedPreAssessmentResponse[]` (@topsprep/types) — every question in the set. Audit only.
  responses          Json
  /// `PreAssessmentDomainScore[]` computed at submit — the basis of the domain priors.
  domainScores       Json     @map("domain_scores")
  totalEarned        Int      @map("total_earned")
  totalPossible      Int      @map("total_possible")
  submittedAt        DateTime @default(now()) @map("submitted_at") @db.Timestamptz(3)

  @@map("diagnostic_results")
}
```

- [ ] **Step 4: Generate the migration and client**

Run: `pnpm --filter @topsprep/db migrate:dev --name add_diagnostic_result`
Expected: "Your database is now in sync with your schema." and a new folder `packages/db/migrations/<timestamp>_add_diagnostic_result/` containing `CREATE TABLE "diagnostic_results"` with a unique index on `user_id`.

Then: `pnpm --filter @topsprep/db generate && pnpm --filter @topsprep/db build && pnpm --filter @topsprep/types build`
Expected: all succeed.

- [ ] **Step 5: Typecheck**

Run: `pnpm exec turbo run typecheck --filter=@topsprep/types --filter=@topsprep/db --filter=api`
Expected: all tasks successful.

- [ ] **Step 6: Commit**

```bash
git add packages/types/src packages/db/schema.prisma packages/db/migrations
git commit -m "[DB] feat: Add DiagnosticResult table and pre-assessment types"
```

---

### Task 2: Question file validator and asset loading

**Files:**

- Create: `apps/api/src/content-bank/pre-assessment/pre-assessment.schema.ts`
- Create: `apps/api/src/content-bank/pre-assessment/pre-assessment.fixture.ts`
- Test: `apps/api/src/content-bank/pre-assessment/pre-assessment.schema.spec.ts`
- Modify: `apps/api/nest-cli.json`
- Add to git: `apps/api/src/content-bank/pre-assessment/pre-assessment.json` (team file, unchanged)

**Interfaces:**

- Produces: `PreAssessmentFile`, `PreAssessmentItem`, `PreAssessmentMeta`, `PreAssessmentDifficulty`, `PreAssessmentReviewStatus`, `PRE_ASSESSMENT_DOMAINS`, `PreAssessmentFileError`, `validatePreAssessmentFile(raw: unknown): PreAssessmentFile`, `buildPreAssessmentFixture(): PreAssessmentFile`.

- [ ] **Step 1: Write the schema types and an empty validator**

`apps/api/src/content-bank/pre-assessment/pre-assessment.schema.ts`:

```ts
import type { TopcitModuleCode } from '@topsprep/types';

export const PRE_ASSESSMENT_ITEM_COUNT = 20;
export const PRE_ASSESSMENT_ITEMS_PER_DOMAIN = 5;
export const PRE_ASSESSMENT_DOMAINS: readonly TopcitModuleCode[] = ['M1', 'M2', 'M3', 'M4'];

export type PreAssessmentDifficulty = 'easy' | 'medium' | 'hard';
export type PreAssessmentReviewStatus = 'pending_review' | 'approved';

const DIFFICULTIES: readonly PreAssessmentDifficulty[] = ['easy', 'medium', 'hard'];
const REVIEW_STATUSES: readonly PreAssessmentReviewStatus[] = ['pending_review', 'approved'];

export interface PreAssessmentMeta {
  name: string;
  version: number;
  totalPoints: number;
  pointsPerModule: number;
  difficultyPoints: Record<PreAssessmentDifficulty, number>;
  modules: Record<TopcitModuleCode, string>;
  rules: string[];
}

/** One question exactly as the team writes it in `pre-assessment.json`. */
export interface PreAssessmentItem {
  id: string;
  slot: string;
  module: TopcitModuleCode;
  subtopic: string;
  difficulty: PreAssessmentDifficulty;
  cognitive: string;
  format: string;
  stem: string;
  options: string[];
  correctIndex: number;
  points: number;
  explanation: string;
  code: { language: string; text: string } | null;
  diagram: { type: 'mermaid'; source: string } | null;
  form: string;
  reviewStatus: PreAssessmentReviewStatus;
  source: string;
  isDiagnostic: boolean;
  version: number;
}

export interface PreAssessmentFile {
  meta: PreAssessmentMeta;
  items: PreAssessmentItem[];
}

/** Thrown when the question file breaks a rule — lists every problem found. */
export class PreAssessmentFileError extends Error {
  constructor(readonly problems: string[]) {
    super(`pre-assessment.json is invalid:\n- ${problems.join('\n- ')}`);
    this.name = 'PreAssessmentFileError';
  }
}

/**
 * @description Checks the team's question file against every rule in the spec (§2 Validation)
 * and returns it typed. Throws `PreAssessmentFileError` listing all problems at once.
 * @param raw - The parsed JSON.
 */
export function validatePreAssessmentFile(raw: unknown): PreAssessmentFile {
  return raw as PreAssessmentFile;
}
```

- [ ] **Step 2: Write the fixture**

`apps/api/src/content-bank/pre-assessment/pre-assessment.fixture.ts`:

```ts
import { PRE_ASSESSMENT_DOMAINS, type PreAssessmentFile } from './pre-assessment.schema.js';

const DIFFICULTY_PATTERN = [
  ['easy', 3],
  ['medium', 5],
  ['medium', 5],
  ['medium', 5],
  ['hard', 7],
] as const;

/**
 * @description A valid 20-item question file for tests: 5 per domain, 3/5/5/5/7 points, every
 * answer at index 1, every item approved. Returns a fresh object each call, safe to mutate.
 */
export function buildPreAssessmentFixture(): PreAssessmentFile {
  return {
    meta: {
      name: 'Fixture',
      version: 1,
      totalPoints: 100,
      pointsPerModule: 25,
      difficultyPoints: { easy: 3, medium: 5, hard: 7 },
      modules: {
        M1: 'Software Development',
        M2: 'Data Management',
        M3: 'System Architecture and Information Security',
        M4: 'IT Business',
      },
      rules: [],
    },
    items: PRE_ASSESSMENT_DOMAINS.flatMap((domain) =>
      DIFFICULTY_PATTERN.map(([difficulty, points], index) => ({
        id: `dx-t-${domain.toLowerCase()}-${index + 1}`,
        slot: `${domain}-${index + 1}`,
        module: domain,
        subtopic: 'Fixture',
        difficulty,
        cognitive: 'remember',
        format: 'text',
        stem: `Fixture question ${domain}-${index + 1}`,
        options: ['Alpha', 'Bravo', 'Charlie', 'Delta'],
        correctIndex: 1,
        points,
        explanation: 'Fixture explanation.',
        code: null,
        diagram: null,
        form: 'A',
        reviewStatus: 'approved' as const,
        source: 'ai_drafted',
        isDiagnostic: true,
        version: 1,
      })),
    ),
  };
}
```

- [ ] **Step 3: Write the failing tests**

`apps/api/src/content-bank/pre-assessment/pre-assessment.schema.spec.ts`:

```ts
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildPreAssessmentFixture } from './pre-assessment.fixture.js';
import { PreAssessmentFileError, validatePreAssessmentFile } from './pre-assessment.schema.js';

function problemsOf(raw: unknown): string[] {
  try {
    validatePreAssessmentFile(raw);
    return [];
  } catch (error) {
    if (error instanceof PreAssessmentFileError) return error.problems;
    throw error;
  }
}

describe('validatePreAssessmentFile', () => {
  it("accepts the team's real question file", () => {
    const path = fileURLToPath(new URL('./pre-assessment.json', import.meta.url));
    const raw: unknown = JSON.parse(readFileSync(path, 'utf8'));

    expect(problemsOf(raw)).toEqual([]);
  });

  it('accepts the fixture', () => {
    expect(problemsOf(buildPreAssessmentFixture())).toEqual([]);
  });

  it('rejects a file without 20 items', () => {
    const file = buildPreAssessmentFixture();
    file.items.pop();

    expect(problemsOf(file)).toEqual(
      expect.arrayContaining([
        'items must contain exactly 20 questions (found 19)',
        'M4 must have exactly 5 questions (found 4)',
      ]),
    );
  });

  it('rejects a duplicate id', () => {
    const file = buildPreAssessmentFixture();
    file.items[1]!.id = file.items[0]!.id;

    expect(problemsOf(file)).toContain(`${file.items[0]!.id}: duplicate id`);
  });

  it('rejects an unknown module', () => {
    const file = buildPreAssessmentFixture();
    (file.items[0] as { module: string }).module = 'M9';

    expect(problemsOf(file)).toContain('dx-t-m1-1: module must be one of M1, M2, M3, M4');
  });

  it('rejects points that do not match the difficulty', () => {
    const file = buildPreAssessmentFixture();
    file.items[0]!.points = 4;

    expect(problemsOf(file)).toEqual(
      expect.arrayContaining([
        'dx-t-m1-1: points (4) must equal meta.difficultyPoints.easy (3)',
        'M1 points must add up to meta.pointsPerModule (25); found 26',
        'all points must add up to meta.totalPoints (100); found 101',
      ]),
    );
  });

  it('rejects a correctIndex outside the options', () => {
    const file = buildPreAssessmentFixture();
    file.items[0]!.correctIndex = 4;

    expect(problemsOf(file)).toContain('dx-t-m1-1: correctIndex must point at one of its options');
  });

  it('rejects a malformed code block and diagram', () => {
    const file = buildPreAssessmentFixture();
    (file.items[0] as { code: unknown }).code = { language: 'java' };
    (file.items[1] as { diagram: unknown }).diagram = { type: 'plantuml', source: 'x' };

    expect(problemsOf(file)).toEqual(
      expect.arrayContaining([
        'dx-t-m1-1: code must be null or { language, text } with non-empty strings',
        'dx-t-m1-2: diagram must be null or { type: "mermaid", source } with a non-empty source',
      ]),
    );
  });

  it('rejects an unknown review status and mixed forms', () => {
    const file = buildPreAssessmentFixture();
    (file.items[0] as { reviewStatus: string }).reviewStatus = 'draft';
    file.items[1]!.form = 'B';

    expect(problemsOf(file)).toEqual(
      expect.arrayContaining([
        'dx-t-m1-1: reviewStatus must be pending_review or approved',
        'every item must have the same form (found A, B)',
      ]),
    );
  });

  it('rejects a non-object file', () => {
    expect(problemsOf('nope')).toEqual(['the file must be a JSON object']);
  });
});
```

- [ ] **Step 4: Run the tests to see them fail**

Run: `pnpm --filter api test -- src/content-bank/pre-assessment/pre-assessment.schema.spec.ts`
Expected: FAIL — the "rejects …" tests fail because the stub validator returns without checking.

- [ ] **Step 5: Implement the validator**

Replace the stub `validatePreAssessmentFile` in `pre-assessment.schema.ts` with:

```ts
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

/**
 * @description Checks the team's question file against every rule in the spec (§2 Validation)
 * and returns it typed. Throws `PreAssessmentFileError` listing all problems at once.
 * @param raw - The parsed JSON.
 */
export function validatePreAssessmentFile(raw: unknown): PreAssessmentFile {
  if (!isRecord(raw)) throw new PreAssessmentFileError(['the file must be a JSON object']);
  const meta = raw.meta;
  if (!isRecord(meta)) throw new PreAssessmentFileError(['meta must be an object']);
  const items = raw.items;
  if (!Array.isArray(items)) throw new PreAssessmentFileError(['items must be an array']);

  const problems: string[] = [];

  if (!isPositiveInteger(meta.version))
    problems.push('meta.version must be a whole number of 1 or more');
  if (!isPositiveInteger(meta.totalPoints))
    problems.push('meta.totalPoints must be a whole number of 1 or more');
  if (!isPositiveInteger(meta.pointsPerModule)) {
    problems.push('meta.pointsPerModule must be a whole number of 1 or more');
  }
  const difficultyPoints = meta.difficultyPoints;
  if (
    !isRecord(difficultyPoints) ||
    !DIFFICULTIES.every((d) => isPositiveInteger(difficultyPoints[d]))
  ) {
    problems.push(
      'meta.difficultyPoints must give easy, medium and hard a whole number of 1 or more',
    );
  }
  const modules = meta.modules;
  if (
    !isRecord(modules) ||
    Object.keys(modules).sort().join(',') !== PRE_ASSESSMENT_DOMAINS.join(',') ||
    !PRE_ASSESSMENT_DOMAINS.every((code) => isNonEmptyString(modules[code]))
  ) {
    problems.push('meta.modules must name exactly M1, M2, M3 and M4');
  }

  if (items.length !== PRE_ASSESSMENT_ITEM_COUNT) {
    problems.push(
      `items must contain exactly ${PRE_ASSESSMENT_ITEM_COUNT} questions (found ${items.length})`,
    );
  }

  const ids = new Set<string>();
  const slots = new Set<string>();
  const forms = new Set<string>();
  const perDomain = new Map<string, { count: number; points: number }>();
  let totalPoints = 0;

  items.forEach((item, index) => {
    const label = isRecord(item) && isNonEmptyString(item.id) ? item.id : `items[${index}]`;
    if (!isRecord(item)) {
      problems.push(`${label} must be an object`);
      return;
    }

    if (!isNonEmptyString(item.id)) problems.push(`${label}: id must be a non-empty string`);
    else if (ids.has(item.id)) problems.push(`${label}: duplicate id`);
    else ids.add(item.id);

    if (!isNonEmptyString(item.slot)) problems.push(`${label}: slot must be a non-empty string`);
    else if (slots.has(item.slot)) problems.push(`${label}: duplicate slot ${item.slot}`);
    else slots.add(item.slot);

    const domain = item.module;
    const validDomain =
      typeof domain === 'string' && (PRE_ASSESSMENT_DOMAINS as readonly string[]).includes(domain);
    if (!validDomain) problems.push(`${label}: module must be one of M1, M2, M3, M4`);

    for (const field of [
      'subtopic',
      'cognitive',
      'format',
      'source',
      'stem',
      'explanation',
    ] as const) {
      if (!isNonEmptyString(item[field]))
        problems.push(`${label}: ${field} must be a non-empty string`);
    }

    const options = item.options;
    const validOptions =
      Array.isArray(options) && options.length >= 2 && options.every(isNonEmptyString);
    if (!validOptions) problems.push(`${label}: options must be 2 or more non-empty strings`);
    else if (new Set(options).size !== options.length)
      problems.push(`${label}: options must be unique`);

    const correctIndex = item.correctIndex;
    if (
      !Array.isArray(options) ||
      typeof correctIndex !== 'number' ||
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex >= options.length
    ) {
      problems.push(`${label}: correctIndex must point at one of its options`);
    }

    const difficulty = item.difficulty;
    const validDifficulty =
      typeof difficulty === 'string' && (DIFFICULTIES as readonly string[]).includes(difficulty);
    if (!validDifficulty) problems.push(`${label}: difficulty must be easy, medium or hard`);

    if (!isPositiveInteger(item.points)) {
      problems.push(`${label}: points must be a whole number of 1 or more`);
    } else if (
      validDifficulty &&
      isRecord(difficultyPoints) &&
      difficultyPoints[difficulty] !== item.points
    ) {
      problems.push(
        `${label}: points (${item.points}) must equal meta.difficultyPoints.${difficulty} (${String(difficultyPoints[difficulty])})`,
      );
    }

    const code = item.code;
    if (
      code !== null &&
      !(isRecord(code) && isNonEmptyString(code.language) && isNonEmptyString(code.text))
    ) {
      problems.push(`${label}: code must be null or { language, text } with non-empty strings`);
    }
    const diagram = item.diagram;
    if (
      diagram !== null &&
      !(isRecord(diagram) && diagram.type === 'mermaid' && isNonEmptyString(diagram.source))
    ) {
      problems.push(
        `${label}: diagram must be null or { type: "mermaid", source } with a non-empty source`,
      );
    }

    if (
      typeof item.reviewStatus !== 'string' ||
      !(REVIEW_STATUSES as readonly string[]).includes(item.reviewStatus)
    ) {
      problems.push(`${label}: reviewStatus must be pending_review or approved`);
    }
    if (!isNonEmptyString(item.form)) problems.push(`${label}: form must be a non-empty string`);
    else forms.add(item.form);
    if (typeof item.isDiagnostic !== 'boolean')
      problems.push(`${label}: isDiagnostic must be true or false`);
    if (!isPositiveInteger(item.version))
      problems.push(`${label}: version must be a whole number of 1 or more`);

    if (validDomain && isPositiveInteger(item.points)) {
      const entry = perDomain.get(domain) ?? { count: 0, points: 0 };
      entry.count += 1;
      entry.points += item.points;
      perDomain.set(domain, entry);
      totalPoints += item.points;
    }
  });

  if (forms.size > 1)
    problems.push(`every item must have the same form (found ${[...forms].sort().join(', ')})`);

  for (const code of PRE_ASSESSMENT_DOMAINS) {
    const entry = perDomain.get(code) ?? { count: 0, points: 0 };
    if (entry.count !== PRE_ASSESSMENT_ITEMS_PER_DOMAIN) {
      problems.push(
        `${code} must have exactly ${PRE_ASSESSMENT_ITEMS_PER_DOMAIN} questions (found ${entry.count})`,
      );
    }
    if (isPositiveInteger(meta.pointsPerModule) && entry.points !== meta.pointsPerModule) {
      problems.push(
        `${code} points must add up to meta.pointsPerModule (${meta.pointsPerModule}); found ${entry.points}`,
      );
    }
  }
  if (isPositiveInteger(meta.totalPoints) && totalPoints !== meta.totalPoints) {
    problems.push(
      `all points must add up to meta.totalPoints (${meta.totalPoints}); found ${totalPoints}`,
    );
  }

  if (problems.length > 0) throw new PreAssessmentFileError(problems);
  return raw as unknown as PreAssessmentFile;
}
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `pnpm --filter api test -- src/content-bank/pre-assessment/pre-assessment.schema.spec.ts`
Expected: PASS (10 tests). If the real-file test fails, report the listed problems to the user — do not edit the JSON.

- [ ] **Step 7: Ship the JSON with the build**

Replace `apps/api/nest-cli.json` with:

```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "deleteOutDir": true,
    "assets": [{ "include": "content-bank/pre-assessment/*.json", "watchAssets": true }]
  }
}
```

Run: `pnpm --filter api build && ls apps/api/dist/content-bank/pre-assessment/`
Expected: `pre-assessment.json` is listed.

- [ ] **Step 8: Commit**

```bash
git add apps/api/nest-cli.json apps/api/src/content-bank/pre-assessment
git commit -m "[API] feat: Validate the pre-assessment question file and ship it with the build"
```

---

### Task 3: Deterministic per-student shuffle

**Files:**

- Create: `apps/api/src/content-bank/pre-assessment/seeded-shuffle.util.ts`
- Test: `apps/api/src/content-bank/pre-assessment/seeded-shuffle.util.spec.ts`

**Interfaces:**

- Produces: `hashSeed(text: string): number`, `seededShuffle<T>(items: readonly T[], seed: string): T[]`.

- [ ] **Step 1: Write the failing test**

`apps/api/src/content-bank/pre-assessment/seeded-shuffle.util.spec.ts`:

```ts
import { hashSeed, seededShuffle } from './seeded-shuffle.util.js';

const ITEMS = Array.from({ length: 20 }, (_, index) => `q${index + 1}`);

describe('seededShuffle', () => {
  it('returns the same order for the same seed', () => {
    expect(seededShuffle(ITEMS, 'user-1:1')).toEqual(seededShuffle(ITEMS, 'user-1:1'));
  });

  it('returns a permutation of the input', () => {
    expect([...seededShuffle(ITEMS, 'user-1:1')].sort()).toEqual([...ITEMS].sort());
  });

  it('gives different students different orders', () => {
    const orders = new Set(
      Array.from({ length: 10 }, (_, index) => seededShuffle(ITEMS, `user-${index}:1`).join(',')),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('does not mutate the input', () => {
    const copy = [...ITEMS];
    seededShuffle(ITEMS, 'user-1:1');
    expect(ITEMS).toEqual(copy);
  });
});

describe('hashSeed', () => {
  it('is stable and unsigned 32-bit', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).toBeGreaterThanOrEqual(0);
    expect(hashSeed('abc')).toBeLessThan(2 ** 32);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter api test -- src/content-bank/pre-assessment/seeded-shuffle.util.spec.ts`
Expected: FAIL — cannot find module `./seeded-shuffle.util.js`.

- [ ] **Step 3: Implement**

`apps/api/src/content-bank/pre-assessment/seeded-shuffle.util.ts`:

```ts
/** FNV-1a 32-bit hash — turns a seed string into a stable number. */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 — a small seeded PRNG returning floats in [0, 1). */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @description Fisher–Yates shuffle driven by a seeded PRNG: the same seed always gives the same
 * order, so a student sees a stable order across reloads while different students differ.
 * Returns a new array; the input is untouched.
 * @param items - What to shuffle.
 * @param seed - e.g. `${userId}:${version}`.
 */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const random = mulberry32(hashSeed(seed));
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const current = result[index]!;
    result[index] = result[swap]!;
    result[swap] = current;
  }
  return result;
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `pnpm --filter api test -- src/content-bank/pre-assessment/seeded-shuffle.util.spec.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/content-bank/pre-assessment/seeded-shuffle.util.ts apps/api/src/content-bank/pre-assessment/seeded-shuffle.util.spec.ts
git commit -m "[API] feat: Add a seeded shuffle for per-student question order"
```

---

### Task 4: `PreAssessmentService` — load, review gate, student view, grading

**Files:**

- Create: `apps/api/src/content-bank/pre-assessment/pre-assessment.service.ts`
- Test: `apps/api/src/content-bank/pre-assessment/pre-assessment.service.spec.ts`
- Modify: `apps/api/src/content-bank/content-bank.module.ts`
- Modify: `apps/api/src/content-bank/index.ts`

**Interfaces:**

- Consumes: `validatePreAssessmentFile`, `PRE_ASSESSMENT_DOMAINS`, `PreAssessmentFile` (Task 2); `seededShuffle` (Task 3); types and `PRE_ASSESSMENT_IDK_CHOICE` (Task 1); `AppConfigService.isProduction`.
- Produces:
  - `PreAssessmentService.load(raw: unknown): void`
  - `PreAssessmentService.getStudentView(userId: string): { version: number; form: string; unreviewed: boolean; questions: PreAssessmentQuestion[] }` — throws `ServiceUnavailableException` body `{ statusCode: 503, code: 'PRE_ASSESSMENT_NOT_REVIEWED', message }`.
  - `PreAssessmentService.grade(version: number, responses: PreAssessmentResponseInput[]): PreAssessmentGrading` — throws `ConflictException` body `{ statusCode: 409, code: 'PRE_ASSESSMENT_VERSION_CHANGED', message }` or `BadRequestException`.
  - `interface PreAssessmentGrading { version: number; form: string; responses: GradedPreAssessmentResponse[]; domains: PreAssessmentDomainScore[]; totalEarned: number; totalPossible: number }` — exported from `content-bank/index.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/api/src/content-bank/pre-assessment/pre-assessment.service.spec.ts`:

```ts
import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { buildPreAssessmentFixture } from './pre-assessment.fixture.js';
import { PreAssessmentService } from './pre-assessment.service.js';
import type { AppConfigService } from '../../config/index.js';

function serviceWith(options: { isProduction: boolean; pending?: boolean }): PreAssessmentService {
  const service = new PreAssessmentService({
    isProduction: options.isProduction,
  } as AppConfigService);
  const file = buildPreAssessmentFixture();
  if (options.pending) file.items[0]!.reviewStatus = 'pending_review';
  service.load(file);
  return service;
}

describe('PreAssessmentService.getStudentView', () => {
  it('never exposes answers or explanations', () => {
    const view = serviceWith({ isProduction: false }).getStudentView('user-1');
    const json = JSON.stringify(view);

    expect(json).not.toContain('correctIndex');
    expect(json).not.toContain('explanation');
    expect(view.questions).toHaveLength(20);
    expect(view.questions[0]).toEqual({
      id: expect.any(String),
      domain: expect.stringMatching(/^M[1-4]$/),
      points: expect.any(Number),
      stem: expect.any(String),
      code: null,
      diagram: null,
      options: expect.arrayContaining([{ id: '1', text: 'Bravo' }]),
    });
  });

  it('shuffles per student but stays stable for the same student', () => {
    const service = serviceWith({ isProduction: false });
    const order = (userId: string): string =>
      service
        .getStudentView(userId)
        .questions.map((question) => question.id)
        .join(',');

    expect(order('user-1')).toBe(order('user-1'));
    const orders = new Set(['user-1', 'user-2', 'user-3', 'user-4', 'user-5'].map(order));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('keeps option ids as original indexes after shuffling', () => {
    const view = serviceWith({ isProduction: false }).getStudentView('user-7');
    for (const question of view.questions) {
      expect([...question.options.map((option) => option.id)].sort()).toEqual(['0', '1', '2', '3']);
    }
  });

  it('serves pending items outside production, flagged as unreviewed', () => {
    expect(serviceWith({ isProduction: false, pending: true }).getStudentView('u').unreviewed).toBe(
      true,
    );
    expect(serviceWith({ isProduction: false }).getStudentView('u').unreviewed).toBe(false);
  });

  it('refuses pending items in production', () => {
    expect(() => serviceWith({ isProduction: true, pending: true }).getStudentView('u')).toThrow(
      ServiceUnavailableException,
    );
    expect(serviceWith({ isProduction: true }).getStudentView('u').unreviewed).toBe(false);
  });
});

describe('PreAssessmentService.grade', () => {
  it('scores right, wrong, idk and skipped, per domain', () => {
    const service = serviceWith({ isProduction: false });

    const graded = service.grade(1, [
      { questionId: 'dx-t-m1-1', choice: '1', timeMs: 4000 }, // right, easy (3)
      { questionId: 'dx-t-m1-5', choice: '1', timeMs: 9000 }, // right, hard (7)
      { questionId: 'dx-t-m1-2', choice: '0', timeMs: 2000 }, // wrong
      { questionId: 'dx-t-m2-1', choice: 'idk', timeMs: 1000 }, // idk
    ]);

    expect(graded.domains).toEqual([
      { code: 'M1', earned: 10, possible: 25 },
      { code: 'M2', earned: 0, possible: 25 },
      { code: 'M3', earned: 0, possible: 25 },
      { code: 'M4', earned: 0, possible: 25 },
    ]);
    expect(graded.totalEarned).toBe(10);
    expect(graded.totalPossible).toBe(100);
    expect(graded.responses).toHaveLength(20);
    expect(graded.responses.find((r) => r.questionId === 'dx-t-m1-1')).toEqual({
      questionId: 'dx-t-m1-1',
      choice: 1,
      timeMs: 4000,
      earned: 3,
    });
    expect(graded.responses.find((r) => r.questionId === 'dx-t-m2-1')?.choice).toBe('idk');
    expect(graded.responses.find((r) => r.questionId === 'dx-t-m3-1')).toEqual({
      questionId: 'dx-t-m3-1',
      choice: null,
      timeMs: 0,
      earned: 0,
    });
  });

  it('accepts an all-skipped submission', () => {
    const graded = serviceWith({ isProduction: false }).grade(1, []);

    expect(graded.totalEarned).toBe(0);
    expect(graded.domains.every((domain) => domain.earned === 0 && domain.possible === 25)).toBe(
      true,
    );
  });

  it('rejects a stale version with PRE_ASSESSMENT_VERSION_CHANGED', () => {
    const service = serviceWith({ isProduction: false });

    expect(() => service.grade(2, [])).toThrow(ConflictException);
    try {
      service.grade(2, []);
    } catch (error) {
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'PRE_ASSESSMENT_VERSION_CHANGED',
      });
    }
  });

  it.each([
    ['an unknown question', [{ questionId: 'nope', choice: '1', timeMs: 0 }]],
    [
      'a duplicate question',
      [
        { questionId: 'dx-t-m1-1', choice: '1', timeMs: 0 },
        { questionId: 'dx-t-m1-1', choice: '2', timeMs: 0 },
      ],
    ],
    ['an option that does not exist', [{ questionId: 'dx-t-m1-1', choice: '9', timeMs: 0 }]],
    ['a non-numeric choice', [{ questionId: 'dx-t-m1-1', choice: 'b', timeMs: 0 }]],
    ['a negative time', [{ questionId: 'dx-t-m1-1', choice: '1', timeMs: -1 }]],
  ])('rejects %s', (_label, responses) => {
    expect(() => serviceWith({ isProduction: false }).grade(1, responses)).toThrow(
      BadRequestException,
    );
  });

  it('accepts a very long time on one question (tab left open)', () => {
    const graded = serviceWith({ isProduction: false }).grade(1, [
      { questionId: 'dx-t-m1-1', choice: '1', timeMs: 86_400_000 },
    ]);
    expect(graded.responses.find((r) => r.questionId === 'dx-t-m1-1')?.timeMs).toBe(86_400_000);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter api test -- src/content-bank/pre-assessment/pre-assessment.service.spec.ts`
Expected: FAIL — cannot find module `./pre-assessment.service.js`.

- [ ] **Step 3: Implement the service**

`apps/api/src/content-bank/pre-assessment/pre-assessment.service.ts`:

```ts
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  type OnModuleInit,
} from '@nestjs/common';
import {
  PRE_ASSESSMENT_IDK_CHOICE,
  type GradedPreAssessmentResponse,
  type PreAssessmentDomainScore,
  type PreAssessmentQuestion,
  type PreAssessmentResponseInput,
} from '@topsprep/types';
import { AppConfigService } from '../../config/index.js';
import {
  PRE_ASSESSMENT_DOMAINS,
  validatePreAssessmentFile,
  type PreAssessmentFile,
} from './pre-assessment.schema.js';
import { seededShuffle } from './seeded-shuffle.util.js';

/** A graded submission, ready for `ProgressSyncService.recordPreAssessmentResult`. */
export interface PreAssessmentGrading {
  version: number;
  form: string;
  responses: GradedPreAssessmentResponse[];
  domains: PreAssessmentDomainScore[];
  totalEarned: number;
  totalPossible: number;
}

const QUESTION_FILE = new URL('./pre-assessment.json', import.meta.url);

/**
 * @description Owns the pre-assessment question set (`pre-assessment.json`, the team's file).
 * Loads and validates it at startup — an invalid file stops the API from starting. Builds each
 * student's view (questions and options shuffled per student, answer keys and explanations
 * removed), applies the design-rule-3 review gate, and grades submissions. Never stores anything:
 * persistence is `progress-sync/`'s job.
 */
@Injectable()
export class PreAssessmentService implements OnModuleInit {
  private file: PreAssessmentFile | null = null;

  constructor(private readonly appConfig: AppConfigService) {}

  onModuleInit(): void {
    this.load(JSON.parse(readFileSync(fileURLToPath(QUESTION_FILE), 'utf8')) as unknown);
  }

  /** Validates and installs a question set — called at startup, and directly by tests. */
  load(raw: unknown): void {
    this.file = validatePreAssessmentFile(raw);
  }

  private get questionSet(): PreAssessmentFile {
    if (!this.file) throw new Error('Pre-assessment question set is not loaded');
    return this.file;
  }

  private get form(): string {
    return this.questionSet.items[0]?.form ?? 'A';
  }

  /**
   * @description The questions as this student sees them. Outside production, pending items are
   * served with `unreviewed: true`; in production any pending item blocks the whole set.
   * @param userId - Seeds the per-student shuffle.
   */
  getStudentView(userId: string): {
    version: number;
    form: string;
    unreviewed: boolean;
    questions: PreAssessmentQuestion[];
  } {
    const { meta, items } = this.questionSet;
    const unreviewed = items.some((item) => item.reviewStatus !== 'approved');
    if (unreviewed && this.appConfig.isProduction) {
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'PRE_ASSESSMENT_NOT_REVIEWED',
        message: "The pre-assessment isn't available yet",
      });
    }

    const questions = seededShuffle(items, `${userId}:${meta.version}`).map((item) => ({
      id: item.id,
      domain: item.module,
      points: item.points,
      stem: item.stem,
      code: item.code,
      diagram: item.diagram,
      options: seededShuffle(
        item.options.map((text, index) => ({ id: String(index), text })),
        `${userId}:${meta.version}:${item.id}`,
      ),
    }));

    return { version: meta.version, form: this.form, unreviewed, questions };
  }

  /**
   * @description Grades a submission against the answer keys. Skipped questions (absent from
   * `responses`) and "I don't know" score 0. Every question appears in the graded responses.
   * @param version - The question-set version the page was showing.
   * @param responses - The student's answers.
   */
  grade(version: number, responses: PreAssessmentResponseInput[]): PreAssessmentGrading {
    const { meta, items } = this.questionSet;
    if (version !== meta.version) {
      throw new ConflictException({
        statusCode: 409,
        code: 'PRE_ASSESSMENT_VERSION_CHANGED',
        message: 'The questions were updated. Reload to start again.',
      });
    }

    const itemById = new Map(items.map((item) => [item.id, item]));
    const responseById = new Map<string, PreAssessmentResponseInput>();
    for (const response of responses) {
      const item = itemById.get(response.questionId);
      if (!item) throw new BadRequestException(`Unknown question ${response.questionId}`);
      if (responseById.has(response.questionId)) {
        throw new BadRequestException(`Duplicate response for ${response.questionId}`);
      }
      const validChoice =
        response.choice === PRE_ASSESSMENT_IDK_CHOICE ||
        (/^\d+$/.test(response.choice) && Number(response.choice) < item.options.length);
      if (!validChoice) throw new BadRequestException(`Invalid choice for ${response.questionId}`);
      if (!Number.isInteger(response.timeMs) || response.timeMs < 0) {
        throw new BadRequestException(`Invalid time for ${response.questionId}`);
      }
      responseById.set(response.questionId, response);
    }

    const domains = new Map(
      PRE_ASSESSMENT_DOMAINS.map((code) => [code, { code, earned: 0, possible: 0 }]),
    );
    const graded = items.map((item): GradedPreAssessmentResponse => {
      const response = responseById.get(item.id);
      const choice: GradedPreAssessmentResponse['choice'] = !response
        ? null
        : response.choice === PRE_ASSESSMENT_IDK_CHOICE
          ? 'idk'
          : Number(response.choice);
      const earned = choice === item.correctIndex ? item.points : 0;
      const domain = domains.get(item.module)!;
      domain.earned += earned;
      domain.possible += item.points;
      return { questionId: item.id, choice, timeMs: response?.timeMs ?? 0, earned };
    });

    const domainScores = [...domains.values()];
    return {
      version: meta.version,
      form: this.form,
      responses: graded,
      domains: domainScores,
      totalEarned: domainScores.reduce((sum, domain) => sum + domain.earned, 0),
      totalPossible: domainScores.reduce((sum, domain) => sum + domain.possible, 0),
    };
  }
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter api test -- src/content-bank/pre-assessment/pre-assessment.service.spec.ts`
Expected: PASS (12 tests).

- [ ] **Step 5: Register and export**

In `apps/api/src/content-bank/content-bank.module.ts`, add the import and list it in `providers` and `exports`:

```ts
import { PreAssessmentService } from './pre-assessment/pre-assessment.service.js';
// ...
  providers: [ContentBankService, GradingService, PreAssessmentService],
  exports: [ContentBankService, GradingService, PreAssessmentService],
```

In `apps/api/src/content-bank/index.ts`, append:

```ts
export { PreAssessmentService } from './pre-assessment/pre-assessment.service.js';
export type { PreAssessmentGrading } from './pre-assessment/pre-assessment.service.js';
```

- [ ] **Step 6: Typecheck**

Run: `pnpm exec turbo run typecheck --filter=api`
Expected: successful.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/content-bank
git commit -m "[API] feat: Serve and grade the pre-assessment from the question file"
```

---

### Task 5: BKT starts from the domain prior

**Files:**

- Modify: `apps/api/src/progress-sync/bkt.util.ts`
- Test: `apps/api/src/progress-sync/bkt.util.spec.ts`
- Modify: `apps/api/src/progress-sync/progress-sync.service.ts` (imports; new `loadTopicPriors`; `recordPracticeResponse`; `recordMockExamResponses`)
- Test: `apps/api/src/progress-sync/progress-sync.service.spec.ts`

**Interfaces:**

- Produces: `diagnosticPrior(earned: number, possible: number): number`; `DIAGNOSTIC_PRIOR_MIN = 0.05`; `DIAGNOSTIC_PRIOR_MAX = 0.95`; `computeMasteryEstimate(observations: BktObservation[], prior?: number): number`; module-private `loadTopicPriors(tx, userId, topicIds): Promise<Map<string, number>>` and `readDomainScores(value: Prisma.JsonValue): Map<string, { earned: number; possible: number }>` in `progress-sync.service.ts`.

Note: the spec mentions three recompute sites; there are two live ones (`recordPracticeResponse`, `recordMockExamResponses`) — the third, `recordDiagnosticResponses`, is removed in Task 8. `completeSession` only snapshots and doesn't recompute.

- [ ] **Step 1: Write the failing BKT tests**

Append to `apps/api/src/progress-sync/bkt.util.spec.ts` (and add `computeMasteryEstimate, diagnosticPrior` to its import from `./bkt.util.js`):

```ts
describe('diagnosticPrior', () => {
  it('is the score fraction', () => {
    expect(diagnosticPrior(15, 25)).toBeCloseTo(0.6, 10);
  });

  it('clamps to [0.05, 0.95] so BKT can still move', () => {
    expect(diagnosticPrior(0, 25)).toBe(0.05);
    expect(diagnosticPrior(25, 25)).toBe(0.95);
  });

  it('falls back to the default prior when nothing was possible', () => {
    expect(diagnosticPrior(0, 0)).toBe(BKT_PRIOR_L0);
  });
});

describe('computeMasteryEstimate with a prior', () => {
  it('starts from the given prior instead of the default', () => {
    expect(computeMasteryEstimate([], 0.6)).toBe(0.6);
    expect(computeMasteryEstimate([])).toBe(BKT_PRIOR_L0);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter api test -- src/progress-sync/bkt.util.spec.ts`
Expected: FAIL — `diagnosticPrior` is not exported.

- [ ] **Step 3: Implement in `bkt.util.ts`**

Add below `BKT_PRIOR_L0`:

```ts
/** Lower/upper bounds for a pre-assessment prior — BKT can never move off exactly 0 or 1. */
export const DIAGNOSTIC_PRIOR_MIN = 0.05;
export const DIAGNOSTIC_PRIOR_MAX = 0.95;

/**
 * @description A domain's pre-assessment score as the BKT starting point for every topic in it:
 * points earned ÷ possible, clamped to [`DIAGNOSTIC_PRIOR_MIN`, `DIAGNOSTIC_PRIOR_MAX`].
 */
export function diagnosticPrior(earned: number, possible: number): number {
  if (possible <= 0) return BKT_PRIOR_L0;
  return Math.min(DIAGNOSTIC_PRIOR_MAX, Math.max(DIAGNOSTIC_PRIOR_MIN, earned / possible));
}
```

Replace `computeMasteryEstimate` with:

```ts
/**
 * @description Folds a topic's *entire* mastery-counting history, oldest first, into its current
 * estimate — starting from `prior` (the topic's domain pre-assessment score, or `BKT_PRIOR_L0`
 * for a student who hasn't taken it). Recomputing from the full server-side log keeps the
 * estimate reproducible and never dependent on a client value (D5).
 */
export function computeMasteryEstimate(
  observations: BktObservation[],
  prior: number = BKT_PRIOR_L0,
): number {
  return observations.reduce(bktUpdate, prior);
}
```

Run: `pnpm --filter api test -- src/progress-sync/bkt.util.spec.ts`
Expected: PASS.

- [ ] **Step 4: Write the failing recompute test**

In `apps/api/src/progress-sync/progress-sync.service.spec.ts`:

- add to the `prisma` type: `diagnosticResult: { findUnique: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; count: ReturnType<typeof vi.fn> };`
- add to the `prisma` object: `diagnosticResult: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn(), count: vi.fn().mockResolvedValue(0) },`

Inside `describe('recordPracticeResponse', …)` add:

```ts
it("starts the recompute from the topic's domain pre-assessment prior", async () => {
  prisma.diagnosticResult.findUnique.mockResolvedValue({
    domainScores: [{ code: 'M1', earned: 15, possible: 25 }],
  });
  prisma.topic.findMany.mockResolvedValue([
    { id: 'topic_a', subsection: { section: { domain: { code: 'M1' } } } },
  ]);
  prisma.itemResponse.findMany.mockResolvedValue([
    {
      isCorrect: true,
      item: { topicId: 'topic_a', type: 'MULTIPLE_CHOICE' },
      session: { mode: 'ZEN' },
    },
  ]);

  const result = await service.recordPracticeResponse(input);

  const expected = bktUpdate(0.6, {
    isCorrect: true,
    guess: BKT_GUESS,
    isLearningOpportunity: true,
  });
  expect(result!.estimate).toBeCloseTo(expected, 10);
});
```

Run: `pnpm --filter api test -- src/progress-sync/progress-sync.service.spec.ts -t "domain pre-assessment prior"`
Expected: FAIL — the estimate is computed from 0.3.

- [ ] **Step 5: Add `loadTopicPriors` and use it at both recompute sites**

In `progress-sync.service.ts`, extend the bkt import:

```ts
import {
  BKT_GUESS,
  BKT_GUESS_SHORT_ANSWER,
  BKT_PRIOR_L0,
  computeMasteryEstimate,
  diagnosticPrior,
  isRubricPass,
  type BktObservation,
} from './bkt.util.js';
```

Add after the `loadTopicObservations` function:

```ts
/** Reads `DiagnosticResult.domainScores` (`PreAssessmentDomainScore[]`) defensively. */
function readDomainScores(
  value: Prisma.JsonValue,
): Map<string, { earned: number; possible: number }> {
  const scores = new Map<string, { earned: number; possible: number }>();
  if (!Array.isArray(value)) return scores;
  for (const entry of value) {
    if (
      entry !== null &&
      typeof entry === 'object' &&
      !Array.isArray(entry) &&
      typeof entry.code === 'string' &&
      typeof entry.earned === 'number' &&
      typeof entry.possible === 'number'
    ) {
      scores.set(entry.code, { earned: entry.earned, possible: entry.possible });
    }
  }
  return scores;
}

/**
 * @description Each topic's BKT starting point: its domain's pre-assessment score
 * (`diagnosticPrior`), or `BKT_PRIOR_L0` for a student without a `DiagnosticResult`.
 */
async function loadTopicPriors(
  tx: Prisma.TransactionClient,
  userId: string,
  topicIds: string[],
): Promise<Map<string, number>> {
  const priors = new Map(topicIds.map((topicId) => [topicId, BKT_PRIOR_L0]));
  if (topicIds.length === 0) return priors;

  const result = await tx.diagnosticResult.findUnique({
    where: { userId },
    select: { domainScores: true },
  });
  if (!result) return priors;

  const scores = readDomainScores(result.domainScores);
  const topics = await tx.topic.findMany({
    where: { id: { in: topicIds } },
    select: { id: true, ...TOPIC_DOMAIN_SELECT },
  });
  for (const topic of topics) {
    const score = scores.get(topic.subsection.section.domain.code);
    if (score) priors.set(topic.id, diagnosticPrior(score.earned, score.possible));
  }
  return priors;
}
```

In `recordPracticeResponse`, replace:

```ts
const estimate = computeMasteryEstimate(observations);
```

with:

```ts
const prior =
  (await loadTopicPriors(tx, input.userId, [input.topicId])).get(input.topicId) ?? BKT_PRIOR_L0;
const estimate = computeMasteryEstimate(observations, prior);
```

In `recordMockExamResponses`, replace:

```ts
      const observationsByTopicId = await loadTopicObservations(tx, input.userId, topicIds);
      for (const topicId of topicIds) {
        const observations = observationsByTopicId.get(topicId) ?? [];
        const estimate = computeMasteryEstimate(observations);
```

with:

```ts
      const observationsByTopicId = await loadTopicObservations(tx, input.userId, topicIds);
      const priors = await loadTopicPriors(tx, input.userId, topicIds);
      for (const topicId of topicIds) {
        const observations = observationsByTopicId.get(topicId) ?? [];
        const estimate = computeMasteryEstimate(observations, priors.get(topicId) ?? BKT_PRIOR_L0);
```

- [ ] **Step 6: Run the progress-sync tests**

Run: `pnpm --filter api test -- src/progress-sync`
Expected: PASS (existing tests still use 0.3 because `diagnosticResult.findUnique` resolves `null`).

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/progress-sync
git commit -m "[PROGRESS-SYNC] feat: Start mastery recompute from the pre-assessment domain prior"
```

---

### Task 6: Store the result and seed mastery

**Files:**

- Modify: `apps/api/src/progress-sync/progress-sync.service.ts`
- Modify: `apps/api/src/progress-sync/index.ts`
- Test: `apps/api/src/progress-sync/progress-sync.service.spec.ts`

**Interfaces:**

- Consumes: `diagnosticPrior`, `computeMasteryEstimate`, `loadTopicObservations` (Task 5); `GradedPreAssessmentResponse`, `PreAssessmentDomainScore` (Task 1).
- Produces:
  - `interface PreAssessmentResultInput { userId: string; version: number; form: string; responses: GradedPreAssessmentResponse[]; domains: PreAssessmentDomainScore[]; totalEarned: number; totalPossible: number }`
  - `interface StoredPreAssessmentResult { version: number; form: string; domains: PreAssessmentDomainScore[]; totalEarned: number; totalPossible: number; submittedAt: Date }`
  - `ProgressSyncService.recordPreAssessmentResult(input: PreAssessmentResultInput): Promise<StoredPreAssessmentResult>` — throws `ConflictException` body `{ statusCode: 409, code: 'PRE_ASSESSMENT_ALREADY_COMPLETED', message }`.
  - `ProgressSyncService.getPreAssessmentResult(userId: string): Promise<StoredPreAssessmentResult | null>`
  - `ProgressSyncService.hasPreAssessmentResult(userId: string): Promise<boolean>`

- [ ] **Step 1: Write the failing tests**

In `progress-sync.service.spec.ts`:

- add `import { Prisma } from '@topsprep/db';` at the top;
- add to the `prisma` type and object: `masteryEstimate.createMany`, `masteryEstimate.update` (`vi.fn()`), and to `topic` keep `findMany`.

Add a new describe block:

```ts
describe('recordPreAssessmentResult', () => {
  const input = {
    userId: 'user_1',
    version: 1,
    form: 'A',
    responses: [{ questionId: 'dx-a-m1-1', choice: 1, timeMs: 4000, earned: 3 }],
    domains: [
      { code: 'M1' as const, earned: 15, possible: 25 },
      { code: 'M2' as const, earned: 0, possible: 25 },
      { code: 'M3' as const, earned: 25, possible: 25 },
      { code: 'M4' as const, earned: 10, possible: 25 },
    ],
    totalEarned: 50,
    totalPossible: 100,
  };
  const topics = [
    { id: 'topic_m1', subsection: { section: { domain: { code: 'M1' } } } },
    { id: 'topic_m2', subsection: { section: { domain: { code: 'M2' } } } },
    { id: 'topic_m3', subsection: { section: { domain: { code: 'M3' } } } },
  ];

  beforeEach(() => {
    prisma.topic.findMany.mockResolvedValue(topics);
    prisma.masteryEstimate.findMany.mockResolvedValue([]);
  });

  it('stores the result and seeds every topic plus a baseline snapshot', async () => {
    const stored = await service.recordPreAssessmentResult(input);

    expect(prisma.diagnosticResult.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user_1',
        questionSetVersion: 1,
        form: 'A',
        responses: input.responses,
        domainScores: input.domains,
        totalEarned: 50,
        totalPossible: 100,
      }),
    });
    expect(prisma.masteryEstimate.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ topicId: 'topic_m1', estimate: 0.6, observationCount: 0 }),
        expect.objectContaining({ topicId: 'topic_m2', estimate: 0.05, observationCount: 0 }),
        expect.objectContaining({ topicId: 'topic_m3', estimate: 0.95, observationCount: 0 }),
      ],
    });
    expect(prisma.masterySnapshot.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          topicId: 'topic_m1',
          estimate: 0.6,
          isBaseline: true,
          sessionId: null,
        }),
        expect.objectContaining({
          topicId: 'topic_m2',
          estimate: 0.05,
          isBaseline: true,
          sessionId: null,
        }),
        expect.objectContaining({
          topicId: 'topic_m3',
          estimate: 0.95,
          isBaseline: true,
          sessionId: null,
        }),
      ],
    });
    expect(stored).toMatchObject({ version: 1, form: 'A', totalEarned: 50, totalPossible: 100 });
  });

  it('seeds 0.05 everywhere for an all-skipped attempt', async () => {
    await service.recordPreAssessmentResult({
      ...input,
      responses: [],
      domains: input.domains.map((domain) => ({ ...domain, earned: 0 })),
      totalEarned: 0,
    });

    const seeded = prisma.masteryEstimate.createMany.mock.calls[0]![0].data as Array<{
      estimate: number;
    }>;
    expect(seeded.every((row) => row.estimate === 0.05)).toBe(true);
  });

  it('recomputes already-practised topics from the new prior instead of zeroing them', async () => {
    prisma.masteryEstimate.findMany.mockResolvedValue([{ topicId: 'topic_m1' }]);
    prisma.itemResponse.findMany.mockResolvedValue([
      {
        isCorrect: true,
        item: { topicId: 'topic_m1', type: 'MULTIPLE_CHOICE' },
        session: { mode: 'ZEN' },
      },
    ]);

    await service.recordPreAssessmentResult(input);

    const created = prisma.masteryEstimate.createMany.mock.calls[0]![0].data as Array<{
      topicId: string;
    }>;
    expect(created.map((row) => row.topicId)).toEqual(['topic_m2', 'topic_m3']);
    const expected = bktUpdate(0.6, {
      isCorrect: true,
      guess: BKT_GUESS,
      isLearningOpportunity: true,
    });
    expect(prisma.masteryEstimate.update).toHaveBeenCalledWith({
      where: { userId_topicId: { userId: 'user_1', topicId: 'topic_m1' } },
      data: expect.objectContaining({ estimate: expected, observationCount: 1 }),
    });
  });

  it('maps a second submission to PRE_ASSESSMENT_ALREADY_COMPLETED', async () => {
    prisma.diagnosticResult.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.10.0',
      }),
    );

    const error = await service.recordPreAssessmentResult(input).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'PRE_ASSESSMENT_ALREADY_COMPLETED',
    });
  });
});

describe('getPreAssessmentResult / hasPreAssessmentResult', () => {
  it('returns null / false when there is no result', async () => {
    expect(await service.getPreAssessmentResult('user_1')).toBeNull();
    expect(await service.hasPreAssessmentResult('user_1')).toBe(false);
  });

  it('maps a stored row', async () => {
    const submittedAt = new Date('2026-11-01T05:00:00Z');
    prisma.diagnosticResult.findUnique.mockResolvedValue({
      questionSetVersion: 1,
      form: 'A',
      domainScores: [{ code: 'M1', earned: 15, possible: 25 }],
      totalEarned: 15,
      totalPossible: 100,
      submittedAt,
    });
    prisma.diagnosticResult.count.mockResolvedValue(1);

    expect(await service.getPreAssessmentResult('user_1')).toEqual({
      version: 1,
      form: 'A',
      domains: [{ code: 'M1', earned: 15, possible: 25 }],
      totalEarned: 15,
      totalPossible: 100,
      submittedAt,
    });
    expect(await service.hasPreAssessmentResult('user_1')).toBe(true);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter api test -- src/progress-sync/progress-sync.service.spec.ts -t "PreAssessment"`
Expected: FAIL — `recordPreAssessmentResult` is not a function.

- [ ] **Step 3: Implement**

In `progress-sync.service.ts`:

- change the `@topsprep/db` import from `type Prisma` to a value import `Prisma` (keep the other names);
- add `GradedPreAssessmentResponse, PreAssessmentDomainScore, TopcitModuleCode` to the `@topsprep/types` type import.

Add the interfaces near the other exported interfaces:

```ts
/** A graded pre-assessment, ready to store — see `recordPreAssessmentResult`. */
export interface PreAssessmentResultInput {
  userId: string;
  version: number;
  form: string;
  responses: GradedPreAssessmentResponse[];
  domains: PreAssessmentDomainScore[];
  totalEarned: number;
  totalPossible: number;
}

/** A stored pre-assessment result. */
export interface StoredPreAssessmentResult {
  version: number;
  form: string;
  domains: PreAssessmentDomainScore[];
  totalEarned: number;
  totalPossible: number;
  submittedAt: Date;
}
```

Add a module-level helper next to `readDomainScores`:

```ts
function toDomainScoreList(value: Prisma.JsonValue): PreAssessmentDomainScore[] {
  return [...readDomainScores(value)].map(([code, score]) => ({
    code: code as TopcitModuleCode,
    earned: score.earned,
    possible: score.possible,
  }));
}
```

Add these methods to `ProgressSyncService` (and delete `recordDiagnosticResponses` in Task 8, not here):

```ts
  /**
   * @description Stores a student's one pre-assessment result and, in the same transaction, seeds
   * mastery: every syllabus topic gets its domain's prior (`diagnosticPrior`) as a
   * `MasteryEstimate` with 0 answers, plus an `isBaseline` snapshot the Progress radar compares
   * against. A topic the student already practised is recomputed from its full history starting
   * at the new prior instead, keeping its real answer count. A second submission hits the unique
   * `userId` and becomes 409 `PRE_ASSESSMENT_ALREADY_COMPLETED`.
   */
  async recordPreAssessmentResult(input: PreAssessmentResultInput): Promise<StoredPreAssessmentResult> {
    const submittedAt = new Date();
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.diagnosticResult.create({
          data: {
            userId: input.userId,
            questionSetVersion: input.version,
            form: input.form,
            responses: input.responses as unknown as Prisma.InputJsonValue,
            domainScores: input.domains as unknown as Prisma.InputJsonValue,
            totalEarned: input.totalEarned,
            totalPossible: input.totalPossible,
            submittedAt,
          },
        });

        const priorByDomain = new Map(
          input.domains.map((domain) => [domain.code, diagnosticPrior(domain.earned, domain.possible)]),
        );
        const topics = await tx.topic.findMany({ select: { id: true, ...TOPIC_DOMAIN_SELECT } });
        const seeded = topics.flatMap((topic) => {
          const prior = priorByDomain.get(topic.subsection.section.domain.code as TopcitModuleCode);
          return prior === undefined ? [] : [{ topicId: topic.id, prior }];
        });

        const existing = await tx.masteryEstimate.findMany({
          where: { userId: input.userId },
          select: { topicId: true },
        });
        const practisedIds = new Set(existing.map((row) => row.topicId));

        await tx.masteryEstimate.createMany({
          data: seeded
            .filter((row) => !practisedIds.has(row.topicId))
            .map((row) => ({
              userId: input.userId,
              topicId: row.topicId,
              estimate: row.prior,
              observationCount: 0,
              lastComputedAt: submittedAt,
            })),
        });

        const practised = seeded.filter((row) => practisedIds.has(row.topicId));
        if (practised.length > 0) {
          const observationsByTopicId = await loadTopicObservations(
            tx,
            input.userId,
            practised.map((row) => row.topicId),
          );
          for (const row of practised) {
            const observations = observationsByTopicId.get(row.topicId) ?? [];
            await tx.masteryEstimate.update({
              where: { userId_topicId: { userId: input.userId, topicId: row.topicId } },
              data: {
                estimate: computeMasteryEstimate(observations, row.prior),
                observationCount: observations.length,
                lastComputedAt: submittedAt,
              },
            });
          }
        }

        await tx.masterySnapshot.createMany({
          data: seeded.map((row) => ({
            userId: input.userId,
            sessionId: null,
            topicId: row.topicId,
            estimate: row.prior,
            isBaseline: true,
            recordedAt: submittedAt,
          })),
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({
          statusCode: 409,
          code: 'PRE_ASSESSMENT_ALREADY_COMPLETED',
          message: 'You have already taken the pre-assessment.',
        });
      }
      throw error;
    }

    return {
      version: input.version,
      form: input.form,
      domains: input.domains,
      totalEarned: input.totalEarned,
      totalPossible: input.totalPossible,
      submittedAt,
    };
  }

  /** The student's stored pre-assessment result, or `null` if they haven't taken it. */
  async getPreAssessmentResult(userId: string): Promise<StoredPreAssessmentResult | null> {
    const row = await this.prisma.diagnosticResult.findUnique({
      where: { userId },
      select: {
        questionSetVersion: true,
        form: true,
        domainScores: true,
        totalEarned: true,
        totalPossible: true,
        submittedAt: true,
      },
    });
    if (!row) return null;
    return {
      version: row.questionSetVersion,
      form: row.form,
      domains: toDomainScoreList(row.domainScores),
      totalEarned: row.totalEarned,
      totalPossible: row.totalPossible,
      submittedAt: row.submittedAt,
    };
  }

  /** Whether the student has taken the pre-assessment — the diagnostic reminder's signal. */
  async hasPreAssessmentResult(userId: string): Promise<boolean> {
    return (await this.prisma.diagnosticResult.count({ where: { userId } })) > 0;
  }
```

Export the new types from `apps/api/src/progress-sync/index.ts` (add to the `export type { … }` list):

```ts
  PreAssessmentResultInput,
  StoredPreAssessmentResult,
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter api test -- src/progress-sync`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/progress-sync
git commit -m "[PROGRESS-SYNC] feat: Store pre-assessment results and seed mastery from them"
```

---

### Task 7: Seeded topics count as data

**Files:**

- Modify: `apps/api/src/roadmap/roadmap-ranking.util.ts:84`
- Test: `apps/api/src/roadmap/roadmap-ranking.util.spec.ts`
- Modify: `apps/api/src/roadmap/progress-insights.service.ts:91`
- Modify: `apps/api/src/mock-exam/mock-exam.service.ts:815`
- Modify: `packages/ui/src/components/progress/KnowledgeMapPanels.tsx:104-106`

**Interfaces:**

- Consumes: `MasteryEstimate` rows with `observationCount: 0` written by Task 6.
- Produces: no new names — behaviour change only.

- [ ] **Step 1: Write the failing ranking test**

Append inside `describe('rankRoadmapTopics', …)` in `roadmap-ranking.util.spec.ts`. The file already defines `topic(id, syllabusOrder, itemCount = 10)` and `mastery(estimate, observationCount = 4)` at the top — use them as-is:

```ts
it('ranks a pre-assessment-seeded topic (0 answers) by its estimate, not as not-started', () => {
  const ranked = rankRoadmapTopics(
    [topic('weak-seeded', 1), topic('stronger-seeded', 2)],
    new Map([
      ['weak-seeded', mastery(0.2, 0)],
      ['stronger-seeded', mastery(0.4, 0)],
    ]),
    3,
  );

  expect(ranked.map((entry) => [entry.topic.id, entry.status, entry.estimate])).toEqual([
    ['weak-seeded', 'priority', 0.2],
    ['stronger-seeded', 'priority', 0.4],
  ]);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter api test -- src/roadmap/roadmap-ranking.util.spec.ts`
Expected: FAIL — both topics come back with `estimate: null` as not-started priorities.

- [ ] **Step 3: Change the three filters**

`roadmap-ranking.util.ts`, in `rankRoadmapTopics`:

```ts
// A row with 0 answers is a pre-assessment-seeded estimate — real data, ranked by its value.
if (!mastery) notStarted.push(topic);
```

`progress-insights.service.ts`, in `getStudyProfileRadar`:

```ts
const current = new Map(estimates.map((row) => [row.topicId, row.estimate]));
```

`mock-exam.service.ts`, in `getHistory` (the `currentByTopic` map):

```ts
const currentByTopic = new Map(estimates.map((row) => [row.topicId, row.estimate]));
```

- [ ] **Step 4: Label seeded topics in the Knowledge Map**

`packages/ui/src/components/progress/KnowledgeMapPanels.tsx`, replace the answers line with:

```tsx
{
  topic.observationCount > 0
    ? `${topic.observationCount} answer${topic.observationCount === 1 ? '' : 's'}`
    : topic.masteryPercent !== null
      ? 'From your pre-assessment'
      : 'Not practiced yet';
}
```

- [ ] **Step 5: Run the tests and typecheck**

Run: `pnpm --filter api test -- src/roadmap src/mock-exam && pnpm exec turbo run typecheck --filter=api --filter=@topsprep/ui`
Expected: PASS and successful.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/roadmap apps/api/src/mock-exam packages/ui/src/components/progress/KnowledgeMapPanels.tsx
git commit -m "[ROADMAP] feat: Count pre-assessment-seeded mastery in the plan, radar and map"
```

---

### Task 8: Student routes, reminder signal, and removal of the old Diagnostic

**Files:**

- Create: `apps/api/src/student/dto/submit-pre-assessment.dto.ts`
- Delete: `apps/api/src/student/dto/submit-diagnostic-responses.dto.ts`
- Modify: `apps/api/src/student/student.controller.ts`
- Modify: `apps/api/src/student/student.service.ts`
- Modify: `apps/api/src/student/student-notifications.service.ts:79`
- Modify: `apps/api/src/content-bank/content-bank.service.ts` (delete `listDiagnosticItems`)
- Modify: `apps/api/src/content-bank/content-bank.service.spec.ts` (delete its `listDiagnosticItems` describe)
- Modify: `apps/api/src/progress-sync/progress-sync.service.ts` (delete `recordDiagnosticResponses` and the doc reference at line 37)
- Modify: `apps/api/src/progress-sync/progress-sync.service.spec.ts` (delete its `recordDiagnosticResponses` describe)
- Test: `apps/api/src/student/student.service.spec.ts`

**Interfaces:**

- Consumes: `PreAssessmentService.getStudentView/grade` (Task 4); `ProgressSyncService.recordPreAssessmentResult/getPreAssessmentResult/hasPreAssessmentResult` (Task 6); types (Task 1).
- Produces: `GET /student/pre-assessment` → `PreAssessmentView`; `POST /student/pre-assessment` (200) → `PreAssessmentResult`; `StudentService.getPreAssessment(userId: string): Promise<PreAssessmentView>`; `StudentService.submitPreAssessment(userId: string, request: SubmitPreAssessmentRequest): Promise<PreAssessmentResult>`.

- [ ] **Step 1: Write the failing service tests**

In `student.service.spec.ts`:

- import `PreAssessmentService` from `'../content-bank/index.js'`;
- add `let preAssessmentService: { getStudentView: ReturnType<typeof vi.fn>; grade: ReturnType<typeof vi.fn> };`
- in `beforeEach`: `preAssessmentService = { getStudentView: vi.fn(), grade: vi.fn() };` and add `{ provide: PreAssessmentService, useValue: preAssessmentService }` to `providers`;
- add to the `progressSyncService` type and object: `recordPreAssessmentResult: vi.fn()`, `getPreAssessmentResult: vi.fn().mockResolvedValue(null)`;
- remove `recordDiagnosticResponses` from the `progressSyncService` type/object and `listDiagnosticItems` from `contentBankService`;
- delete the `describe('submitDiagnosticResponses', …)` and `describe('getDiagnosticItems', …)` blocks.

Add:

```ts
describe('getPreAssessment', () => {
  it('returns the saved result when the student already took it', async () => {
    const submittedAt = new Date('2026-11-01T05:00:00Z');
    progressSyncService.getPreAssessmentResult.mockResolvedValue({
      version: 1,
      form: 'A',
      domains: [{ code: 'M1', earned: 15, possible: 25 }],
      totalEarned: 15,
      totalPossible: 100,
      submittedAt,
    });

    expect(await service.getPreAssessment('user_1')).toEqual({
      status: 'completed',
      result: {
        version: 1,
        form: 'A',
        domains: [{ code: 'M1', earned: 15, possible: 25 }],
        totalEarned: 15,
        totalPossible: 100,
        submittedAt: '2026-11-01T05:00:00.000Z',
      },
    });
    expect(preAssessmentService.getStudentView).not.toHaveBeenCalled();
  });

  it("otherwise returns this student's questions", async () => {
    preAssessmentService.getStudentView.mockReturnValue({
      version: 1,
      form: 'A',
      unreviewed: true,
      questions: [],
    });

    expect(await service.getPreAssessment('user_1')).toEqual({
      status: 'not-started',
      version: 1,
      form: 'A',
      unreviewed: true,
      questions: [],
    });
    expect(preAssessmentService.getStudentView).toHaveBeenCalledWith('user_1');
  });
});

describe('submitPreAssessment', () => {
  it('grades, stores and returns the result', async () => {
    const graded = {
      version: 1,
      form: 'A',
      responses: [],
      domains: [{ code: 'M1', earned: 0, possible: 25 }],
      totalEarned: 0,
      totalPossible: 100,
    };
    preAssessmentService.grade.mockReturnValue(graded);
    progressSyncService.recordPreAssessmentResult.mockResolvedValue({
      version: 1,
      form: 'A',
      domains: graded.domains,
      totalEarned: 0,
      totalPossible: 100,
      submittedAt: new Date('2026-11-01T05:00:00Z'),
    });
    const request = { version: 1, responses: [{ questionId: 'q', choice: 'idk', timeMs: 10 }] };

    const result = await service.submitPreAssessment('user_1', request);

    expect(preAssessmentService.grade).toHaveBeenCalledWith(1, request.responses);
    expect(progressSyncService.recordPreAssessmentResult).toHaveBeenCalledWith({
      userId: 'user_1',
      ...graded,
    });
    expect(result.submittedAt).toBe('2026-11-01T05:00:00.000Z');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter api test -- src/student/student.service.spec.ts -t "PreAssessment"`
Expected: FAIL — `service.getPreAssessment` is not a function.

- [ ] **Step 3: Write the DTO**

`apps/api/src/student/dto/submit-pre-assessment.dto.ts`:

```ts
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsString, Min, ValidateNested } from 'class-validator';

class PreAssessmentResponseDto {
  @IsString()
  questionId!: string;

  /** An option id from `GET /student/pre-assessment`, or "idk". Checked against the set by
   *  `PreAssessmentService.grade`. */
  @IsString()
  choice!: string;

  @IsInt()
  @Min(0)
  timeMs!: number;
}

/** Payload for `POST /student/pre-assessment`. Skipped questions are simply absent, so an empty
 *  `responses` array is valid (every question scores 0). */
export class SubmitPreAssessmentDto {
  @IsInt()
  @Min(1)
  version!: number;

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PreAssessmentResponseDto)
  responses!: PreAssessmentResponseDto[];
}
```

Delete `apps/api/src/student/dto/submit-diagnostic-responses.dto.ts`.

- [ ] **Step 4: Service methods**

In `student.service.ts`:

- import `PreAssessmentService` from `'../content-bank/index.js'` (add to the existing content-bank import);
- import types `PreAssessmentResult, PreAssessmentView, SubmitPreAssessmentRequest` from `@topsprep/types`; import type `StoredPreAssessmentResult` from `'../progress-sync/index.js'`;
- add `private readonly preAssessmentService: PreAssessmentService,` as the last constructor parameter;
- delete `submitDiagnosticResponses`, `getDiagnosticItems`, and the `DIAGNOSTIC_ITEM_COUNT` constant (keep `toTopicMasteryEstimate` — practice still uses it).

Add the methods:

```ts
  /**
   * @description The student's pre-assessment: their saved result if they've taken it, else this
   * student's shuffled questions (answer keys removed; may throw 503 in production while items
   * are unreviewed).
   */
  async getPreAssessment(userId: string): Promise<PreAssessmentView> {
    const stored = await this.progressSyncService.getPreAssessmentResult(userId);
    if (stored) return { status: 'completed', result: toPreAssessmentResult(stored) };
    return { status: 'not-started', ...this.preAssessmentService.getStudentView(userId) };
  }

  /**
   * @description Grades a pre-assessment submission and stores it, seeding the student's starting
   * mastery (SRS UC-2.1). 409 if the questions changed or it was already taken.
   */
  async submitPreAssessment(
    userId: string,
    request: SubmitPreAssessmentRequest,
  ): Promise<PreAssessmentResult> {
    const graded = this.preAssessmentService.grade(request.version, request.responses);
    const stored = await this.progressSyncService.recordPreAssessmentResult({ userId, ...graded });
    return toPreAssessmentResult(stored);
  }
```

Add the module-level helper near `toTopicMasteryEstimate`:

```ts
function toPreAssessmentResult(stored: StoredPreAssessmentResult): PreAssessmentResult {
  return {
    version: stored.version,
    form: stored.form,
    domains: stored.domains,
    totalEarned: stored.totalEarned,
    totalPossible: stored.totalPossible,
    submittedAt: stored.submittedAt.toISOString(),
  };
}
```

- [ ] **Step 5: Controller routes**

In `student.controller.ts`:

- replace the `SubmitDiagnosticResponsesDto` import with `import { SubmitPreAssessmentDto } from './dto/submit-pre-assessment.dto.js';`;
- remove `DiagnosticBaselineResult` (and `StudentPracticeItem` if now unused) from the `@topsprep/types` import; add `PreAssessmentResult, PreAssessmentView`;
- delete the `getDiagnosticItems` and `submitDiagnosticResponses` handlers and their comments;
- add in their place:

```ts
  // The pre-assessment (Diagnostic Placement Assessment, SRS UC-2.1): the saved result if taken,
  // else this student's shuffled questions from the content bank's question file.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Get('pre-assessment')
  getPreAssessment(@CurrentUser() user: AuthenticatedUser): Promise<PreAssessmentView> {
    return this.studentService.getPreAssessment(user.id);
  }

  // Grades and stores the pre-assessment once, seeding the Knowledge Map and Study Plan.
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT')
  @Post('pre-assessment')
  @HttpCode(HttpStatus.OK)
  submitPreAssessment(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitPreAssessmentDto,
  ): Promise<PreAssessmentResult> {
    return this.studentService.submitPreAssessment(user.id, dto);
  }
```

- [ ] **Step 6: Reminder signal and removals**

`student-notifications.service.ts`, replace:

```ts
      this.progressSync.hasCompletedSessionSince(userId, SessionMode.DIAGNOSTIC, new Date(0)),
```

with:

```ts
      this.progressSync.hasPreAssessmentResult(userId),
```

(Remove the `SessionMode` import there if nothing else uses it.)

Delete `ContentBankService.listDiagnosticItems` (and any helper used only by it) plus its spec block; delete `ProgressSyncService.recordDiagnosticResponses` plus its spec block; update the doc comment at `progress-sync.service.ts:37` to drop the `recordDiagnosticResponses` reference.

- [ ] **Step 7: Run all API tests, typecheck and lint**

Run: `pnpm --filter api test && pnpm exec turbo run typecheck lint --filter=api`
Expected: all pass. Fix any remaining references the compiler reports.

- [ ] **Step 8: Commit**

```bash
git add -A apps/api/src
git commit -m "[STUDENT] feat: Add pre-assessment routes and retire the content-bank Diagnostic"
```

---

### Task 9: Student-app API client, saved progress, and question timing

**Files:**

- Create: `apps/student/lib/pre-assessment-api.ts`
- Delete: `apps/student/lib/diagnostic-api.ts`
- Create: `apps/student/lib/pre-assessment-progress.ts`
- Test: `apps/student/lib/pre-assessment-progress.spec.ts`
- Create: `apps/student/lib/question-clock.ts`
- Test: `apps/student/lib/question-clock.spec.ts`
- Modify: `apps/student/app/constants/practice.constant.ts` (replace `DIAGNOSTIC_ITEMS_ENDPOINT`)

**Interfaces:**

- Consumes: types from Task 1.
- Produces:
  - `PRE_ASSESSMENT_ENDPOINT = '/student/pre-assessment'`
  - `class PreAssessmentApiError extends Error { status: number; code: PreAssessmentErrorCode | null }`
  - `fetchPreAssessment(signal?: AbortSignal): Promise<PreAssessmentView>`
  - `submitPreAssessment(request: SubmitPreAssessmentRequest): Promise<PreAssessmentResult>`
  - `interface PreAssessmentProgress { choices: Record<string, string>; timesMs: Record<string, number> }`
  - `interface KeyValueStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }`
  - `progressStorageKey(email: string, version: number): string`
  - `readProgress(storage: KeyValueStorage | null, key: string): PreAssessmentProgress`
  - `writeProgress(storage: KeyValueStorage | null, key: string, progress: PreAssessmentProgress): void`
  - `clearProgress(storage: KeyValueStorage | null, key: string): void`
  - `addTime(timesMs: Record<string, number>, questionId: string, ms: number): Record<string, number>`
  - `toSubmitResponses(progress: PreAssessmentProgress): PreAssessmentResponseInput[]`
  - `class QuestionClock { switchTo(questionId: string | null, now: number): ClockCharge | null; pause(now: number): ClockCharge | null; resume(now: number): void }` with `interface ClockCharge { questionId: string; ms: number }`

- [ ] **Step 1: Write the failing tests**

`apps/student/lib/pre-assessment-progress.spec.ts`:

```ts
import {
  addTime,
  clearProgress,
  progressStorageKey,
  readProgress,
  toSubmitResponses,
  writeProgress,
  type KeyValueStorage,
} from './pre-assessment-progress';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('pre-assessment progress', () => {
  const key = progressStorageKey('Ana@Example.com', 1);

  it('keys by lower-cased email and version', () => {
    expect(key).toBe('topsprep_pre_assessment:ana@example.com:v1');
  });

  it('round-trips saved choices and times', () => {
    const storage = memoryStorage();
    writeProgress(storage, key, { choices: { q1: '2', q2: 'idk' }, timesMs: { q1: 4000 } });

    expect(readProgress(storage, key)).toEqual({
      choices: { q1: '2', q2: 'idk' },
      timesMs: { q1: 4000 },
    });
  });

  it('ignores progress saved under an older version', () => {
    const storage = memoryStorage();
    writeProgress(storage, progressStorageKey('ana@example.com', 1), {
      choices: { q1: '2' },
      timesMs: {},
    });

    expect(readProgress(storage, progressStorageKey('ana@example.com', 2))).toEqual({
      choices: {},
      timesMs: {},
    });
  });

  it('treats corrupted or missing storage as empty', () => {
    const storage = memoryStorage();
    storage.setItem(key, '{not json');

    expect(readProgress(storage, key)).toEqual({ choices: {}, timesMs: {} });
    expect(readProgress(null, key)).toEqual({ choices: {}, timesMs: {} });
  });

  it('clears saved progress', () => {
    const storage = memoryStorage();
    writeProgress(storage, key, { choices: { q1: '2' }, timesMs: {} });
    clearProgress(storage, key);

    expect(storage.data.size).toBe(0);
  });

  it('adds time per question and ignores non-positive amounts', () => {
    expect(addTime({ q1: 1000 }, 'q1', 500)).toEqual({ q1: 1500 });
    expect(addTime({}, 'q2', 0)).toEqual({});
    expect(addTime({}, 'q2', -5)).toEqual({});
  });

  it('builds submit responses for answered questions only, with rounded times', () => {
    expect(
      toSubmitResponses({ choices: { q1: '2', q2: 'idk' }, timesMs: { q1: 4000.6, q3: 900 } }),
    ).toEqual([
      { questionId: 'q1', choice: '2', timeMs: 4001 },
      { questionId: 'q2', choice: 'idk', timeMs: 0 },
    ]);
  });
});
```

`apps/student/lib/question-clock.spec.ts`:

```ts
import { QuestionClock } from './question-clock';

describe('QuestionClock', () => {
  it('charges the previous question when switching', () => {
    const clock = new QuestionClock();
    expect(clock.switchTo('q1', 1000)).toBeNull();
    expect(clock.switchTo('q2', 4000)).toEqual({ questionId: 'q1', ms: 3000 });
    expect(clock.switchTo(null, 6000)).toEqual({ questionId: 'q2', ms: 2000 });
  });

  it('does not count time while paused (tab hidden)', () => {
    const clock = new QuestionClock();
    clock.switchTo('q1', 0);
    expect(clock.pause(2000)).toEqual({ questionId: 'q1', ms: 2000 });
    clock.resume(60_000);
    expect(clock.switchTo('q2', 61_000)).toEqual({ questionId: 'q1', ms: 1000 });
  });

  it('ignores repeated pauses and resumes', () => {
    const clock = new QuestionClock();
    clock.switchTo('q1', 0);
    clock.pause(1000);
    expect(clock.pause(5000)).toBeNull();
    clock.resume(6000);
    clock.resume(7000);
    expect(clock.pause(8000)).toEqual({ questionId: 'q1', ms: 2000 });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter student test`
Expected: FAIL — cannot resolve `./pre-assessment-progress` and `./question-clock`.

- [ ] **Step 3: Implement saved progress**

`apps/student/lib/pre-assessment-progress.ts`:

```ts
import type { PreAssessmentResponseInput } from '@topsprep/types';

/** What a student has done so far in the pre-assessment, kept across a refresh. */
export interface PreAssessmentProgress {
  /** Question id → option id or "idk". */
  choices: Record<string, string>;
  /** Question id → milliseconds spent. */
  timesMs: Record<string, number>;
}

/** The slice of `Storage` this module needs — lets tests pass an in-memory stand-in. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const EMPTY: PreAssessmentProgress = { choices: {}, timesMs: {} };

/** Tab-storage key — per student and per question-set version, so an older version never merges. */
export function progressStorageKey(email: string, version: number): string {
  return `topsprep_pre_assessment:${email.toLowerCase()}:v${version}`;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((entry) => typeof entry === 'string')
  );
}

function isNumberRecord(value: unknown): value is Record<string, number> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((entry) => typeof entry === 'number' && Number.isFinite(entry))
  );
}

/** @description Saved progress for `key`, or empty when missing, unreadable or malformed. */
export function readProgress(storage: KeyValueStorage | null, key: string): PreAssessmentProgress {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as { choices?: unknown; timesMs?: unknown };
    return {
      choices: isStringRecord(parsed.choices) ? parsed.choices : {},
      timesMs: isNumberRecord(parsed.timesMs) ? parsed.timesMs : {},
    };
  } catch {
    return { ...EMPTY };
  }
}

/** @description Saves progress; silently does nothing when storage is unavailable. */
export function writeProgress(
  storage: KeyValueStorage | null,
  key: string,
  progress: PreAssessmentProgress,
): void {
  try {
    storage?.setItem(key, JSON.stringify(progress));
  } catch {
    // Storage full or blocked — progress just won't survive a refresh.
  }
}

/** @description Removes saved progress (after submit, or when the question set changed). */
export function clearProgress(storage: KeyValueStorage | null, key: string): void {
  try {
    storage?.removeItem(key);
  } catch {
    // Nothing to clear if storage is blocked.
  }
}

/** @description Adds `ms` to a question's running time; ignores zero or negative amounts. */
export function addTime(
  timesMs: Record<string, number>,
  questionId: string,
  ms: number,
): Record<string, number> {
  if (ms <= 0) return timesMs;
  return { ...timesMs, [questionId]: (timesMs[questionId] ?? 0) + ms };
}

/** @description The submit body's responses — answered questions only, times rounded to whole ms. */
export function toSubmitResponses(progress: PreAssessmentProgress): PreAssessmentResponseInput[] {
  return Object.entries(progress.choices).map(([questionId, choice]) => ({
    questionId,
    choice,
    timeMs: Math.round(progress.timesMs[questionId] ?? 0),
  }));
}
```

- [ ] **Step 4: Implement the clock**

`apps/student/lib/question-clock.ts`:

```ts
/** Time owed to a question when the clock stops on it. */
export interface ClockCharge {
  questionId: string;
  ms: number;
}

/**
 * @description Measures how long each pre-assessment question is on screen. `switchTo` moves
 * the clock to another question (charging the previous one), `pause`/`resume` stop and restart
 * it while the tab is hidden, so time in another app isn't counted.
 */
export class QuestionClock {
  private activeId: string | null = null;
  private startedAt: number | null = null;

  /** Starts timing `questionId` (or nothing); returns the time owed to the previous question. */
  switchTo(questionId: string | null, now: number): ClockCharge | null {
    const charge = this.stop(now);
    this.activeId = questionId;
    this.startedAt = questionId === null ? null : now;
    return charge;
  }

  /** Stops counting (tab hidden, or submitting); returns the time owed so far. */
  pause(now: number): ClockCharge | null {
    const charge = this.stop(now);
    this.startedAt = null;
    return charge;
  }

  /** Restarts counting on the current question after a pause. */
  resume(now: number): void {
    if (this.activeId !== null && this.startedAt === null) this.startedAt = now;
  }

  private stop(now: number): ClockCharge | null {
    if (this.activeId === null || this.startedAt === null) return null;
    const charge = { questionId: this.activeId, ms: Math.max(0, now - this.startedAt) };
    this.startedAt = now;
    return charge;
  }
}
```

- [ ] **Step 5: Implement the API client and endpoint constant**

In `apps/student/app/constants/practice.constant.ts`, replace the `DIAGNOSTIC_ITEMS_ENDPOINT` line with:

```ts
export const PRE_ASSESSMENT_ENDPOINT = '/student/pre-assessment';
```

`apps/student/lib/pre-assessment-api.ts`:

```ts
import type {
  PreAssessmentErrorCode,
  PreAssessmentResult,
  PreAssessmentView,
  SubmitPreAssessmentRequest,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { PRE_ASSESSMENT_ENDPOINT } from '../app/constants/practice.constant';
import { API_BASE_URL } from './env';

/** A failed pre-assessment request, with the API's error code when it sent one. */
export class PreAssessmentApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: PreAssessmentErrorCode | null,
    message: string,
  ) {
    super(message);
    this.name = 'PreAssessmentApiError';
  }
}

async function toApiError(response: Response): Promise<PreAssessmentApiError> {
  let code: PreAssessmentErrorCode | null = null;
  let message = `Pre-assessment request failed: ${response.status}`;
  try {
    const body = (await response.json()) as { code?: unknown; message?: unknown };
    if (typeof body.code === 'string') code = body.code as PreAssessmentErrorCode;
    if (typeof body.message === 'string') message = body.message;
  } catch {
    // Non-JSON error body — keep the generic message.
  }
  return new PreAssessmentApiError(response.status, code, message);
}

/** @description `GET /student/pre-assessment` — the saved result, or this student's questions. */
export async function fetchPreAssessment(signal?: AbortSignal): Promise<PreAssessmentView> {
  const response = await authorizedFetch(`${API_BASE_URL}${PRE_ASSESSMENT_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });
  if (!response.ok) throw await toApiError(response);
  return (await response.json()) as PreAssessmentView;
}

/** @description `POST /student/pre-assessment` — graded and stored on the server. */
export async function submitPreAssessment(
  request: SubmitPreAssessmentRequest,
): Promise<PreAssessmentResult> {
  const response = await authorizedFetch(`${API_BASE_URL}${PRE_ASSESSMENT_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(request),
  });
  if (!response.ok) throw await toApiError(response);
  return (await response.json()) as PreAssessmentResult;
}
```

Delete `apps/student/lib/diagnostic-api.ts`.

- [ ] **Step 6: Run the tests**

Run: `pnpm --filter student test`
Expected: PASS (the new specs plus the existing library-filter spec). The page still imports the deleted file — that is fixed in Task 11, so do not typecheck the student app yet.

- [ ] **Step 7: Commit**

```bash
git add apps/student/lib apps/student/app/constants/practice.constant.ts
git commit -m "[STUDENT] feat: Add pre-assessment API client, saved progress and question timer"
```

---

### Task 10: Exam question shows code, diagrams, multi-line options and "I don't know"

**Files:**

- Modify: `packages/ui/package.json` (add `mermaid`)
- Modify: `packages/ui/src/components/exam/ExamZoomControl.tsx`
- Create: `packages/ui/src/components/exam/ExamCodeBlock.tsx`
- Create: `packages/ui/src/components/exam/MermaidDiagram.tsx`
- Modify: `packages/ui/src/components/exam/ExamMcqQuestion.tsx`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**

- Produces:
  - `EXAM_CODE_FONT_PX = [12, 13, 14, 16, 18] as const`
  - `ExamCodeBlock({ language, text, zoomLevel }: { language: string; text: string; zoomLevel: number }): React.JSX.Element`
  - `MermaidDiagram({ source, label }: { source: string; label: string }): React.JSX.Element`
  - `ExamMcqQuestionProps` gains `code?: { language: string; text: string } | null`, `diagram?: { type: 'mermaid'; source: string } | null`, `extraOption?: { id: string; text: string } | null`.

- [ ] **Step 1: Add the dependency**

Run: `pnpm --filter @topsprep/ui add mermaid@11.4.1 --save-exact`
Expected: `packages/ui/package.json` lists `"mermaid": "11.4.1"`.

- [ ] **Step 2: Code font sizes**

In `ExamZoomControl.tsx`, after `EXAM_OPTION_FONT_PX`:

```ts
/** Code block px per zoom level (prototype `codeFont`). */
export const EXAM_CODE_FONT_PX = [12, 13, 14, 16, 18] as const;
```

- [ ] **Step 3: Code block component**

`packages/ui/src/components/exam/ExamCodeBlock.tsx`:

```tsx
import { EXAM_CODE_FONT_PX } from './ExamZoomControl';

export interface ExamCodeBlockProps {
  language: string;
  text: string;
  zoomLevel: number;
}

/**
 * @description A question's code snippet: monospace, line breaks kept, scrolls sideways instead
 * of wrapping, sized by the header's text-size control. The language is shown as a small label
 * (omitted for plain `text`).
 */
export function ExamCodeBlock({
  language,
  text,
  zoomLevel,
}: ExamCodeBlockProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      {language !== 'text' ? (
        <span className="text-[11px] font-semibold tracking-wide text-pb-muted uppercase">
          {language}
        </span>
      ) : null}
      <pre
        className="overflow-x-auto rounded-[14px] border border-pb-border bg-pb-surface-2 px-4 py-3 font-mono leading-[1.7] text-pb-ink"
        style={{ fontSize: EXAM_CODE_FONT_PX[zoomLevel] ?? EXAM_CODE_FONT_PX[1] }}
      >
        <code>{text}</code>
      </pre>
    </div>
  );
}
```

- [ ] **Step 4: Mermaid component**

`packages/ui/src/components/exam/MermaidDiagram.tsx`:

```tsx
'use client';

import { useEffect, useId, useState } from 'react';

export interface MermaidDiagramProps {
  /** Mermaid source text, e.g. `classDiagram ...`. */
  source: string;
  /** Accessible name for the drawn diagram, e.g. "Diagram for question 3". */
  label: string;
}

/**
 * @description Draws a Mermaid diagram in the browser. `mermaid` is loaded only when a diagram is
 * shown, initialized with `securityLevel: 'strict'` (its output is sanitized, so injecting the
 * SVG is safe). While loading, a placeholder holds the space; if rendering fails, the source text
 * is shown instead so the question still works. Give it a `key` per question so a new diagram
 * starts fresh.
 */
export function MermaidDiagram({ source, label }: MermaidDiagramProps): React.JSX.Element {
  const renderId = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import('mermaid')
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral' });
        const rendered = await mermaid.render(renderId, source);
        if (!cancelled) setSvg(rendered.svg);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [renderId, source]);

  if (failed) {
    return (
      <pre className="overflow-x-auto rounded-[14px] border border-pb-border bg-pb-surface-2 px-4 py-3 font-mono text-[12px] leading-[1.6] text-pb-ink">
        {source}
      </pre>
    );
  }
  if (!svg) {
    return <div aria-busy="true" className="h-40 animate-pulse rounded-[14px] bg-pb-surface-2" />;
  }
  return (
    <div
      role="img"
      aria-label={label}
      className="overflow-x-auto rounded-[14px] border border-pb-border bg-pb-surface p-4 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
```

- [ ] **Step 5: Extend `ExamMcqQuestion`**

In `ExamMcqQuestion.tsx`:

- import `ExamCodeBlock` from `./ExamCodeBlock` and `MermaidDiagram` from `./MermaidDiagram`;
- add to `ExamMcqQuestionProps`:

```ts
  /** Code snippet shown under the question. */
  code?: { language: string; text: string } | null;
  /** Mermaid diagram shown under the question (and under the code, if both). */
  diagram?: { type: 'mermaid'; source: string } | null;
  /** An extra choice shown last and unnumbered, e.g. "I don't know". */
  extraOption?: { id: string; text: string } | null;
```

- destructure `code = null, diagram = null, extraOption = null` in the component signature;
- right after the prompt `<p>…</p>`, insert:

```tsx
{
  code ? <ExamCodeBlock language={code.language} text={code.text} zoomLevel={zoomLevel} /> : null;
}
{
  diagram ? (
    <MermaidDiagram
      key={diagram.source}
      source={diagram.source}
      label={`Diagram for question ${questionNumber}`}
    />
  ) : null;
}
```

- replace the options `map` block's option text span `<span>{option.text}</span>` with:

```tsx
<span
  className={`whitespace-pre-wrap ${
    option.text.includes('\n') ? 'font-mono text-[0.92em] leading-[1.6]' : ''
  }`}
>
  {option.text}
</span>
```

- after the `options.map(...)` inside the radiogroup, add the extra option:

```tsx
{
  extraOption ? (
    <button
      type="button"
      role="radio"
      aria-checked={extraOption.id === selectedOptionId}
      onClick={() => onSelect(extraOption.id)}
      className={`flex min-h-12 items-center gap-3 rounded-[14px] border border-dashed px-4 py-2.5 text-left font-medium transition-colors duration-200 hover:border-pb-ink ${
        extraOption.id === selectedOptionId
          ? 'border-pb-ink bg-pb-surface-3'
          : 'border-pb-border-strong bg-pb-surface hover:bg-pb-surface-2'
      }`}
      style={{ fontSize: optionFont }}
    >
      <span
        aria-hidden="true"
        className={`size-[18px] shrink-0 rounded-full border-[1.5px] shadow-[inset_0_0_0_3px_var(--pb-surface)] ${
          extraOption.id === selectedOptionId
            ? 'border-pb-ink bg-pb-ink'
            : 'border-pb-border-strong bg-pb-surface'
        }`}
      />
      <span className="text-pb-muted">{extraOption.text}</span>
    </button>
  ) : null;
}
```

- [ ] **Step 6: Export**

In `packages/ui/src/index.ts`, next to the other exam exports:

```ts
export { ExamCodeBlock } from './components/exam/ExamCodeBlock';
export type { ExamCodeBlockProps } from './components/exam/ExamCodeBlock';
export { MermaidDiagram } from './components/exam/MermaidDiagram';
export type { MermaidDiagramProps } from './components/exam/MermaidDiagram';
```

and add `EXAM_CODE_FONT_PX` to the existing `ExamZoomControl` export line.

- [ ] **Step 7: Typecheck and lint the UI package**

Run: `pnpm exec turbo run typecheck lint --filter=@topsprep/ui`
Expected: successful.

- [ ] **Step 8: Commit**

```bash
git add packages/ui pnpm-lock.yaml
git commit -m "[UI] feat: Show code, Mermaid diagrams and an I-don't-know choice in exam questions"
```

---

### Task 11: Rewrite the pre-assessment page

**Files:**

- Modify: `apps/student/app/pre-assessment/page.tsx` (full rewrite)

**Interfaces:**

- Consumes: `fetchPreAssessment`, `submitPreAssessment`, `PreAssessmentApiError` (Task 9); `progressStorageKey`, `readProgress`, `writeProgress`, `clearProgress`, `addTime`, `toSubmitResponses` (Task 9); `QuestionClock` (Task 9); `ExamMcqQuestion` with `code/diagram/extraOption` (Task 10); `PRE_ASSESSMENT_IDK_CHOICE` (Task 1); `useSessionIdentity` from `@topsprep/ui`.

- [ ] **Step 1: Replace the page**

`apps/student/app/pre-assessment/page.tsx`:

```tsx
'use client';

import { useQuery } from '@tanstack/react-query';
import { PRE_ASSESSMENT_IDK_CHOICE, type PreAssessmentQuestion } from '@topsprep/types';
import {
  EXAM_DEFAULT_ZOOM,
  ExamMcqQuestion,
  ExamQuestionDots,
  ExamShell,
  ExamToolsMenu,
  PbButton,
  PbDialog,
  useSessionIdentity,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { runScratchCode } from '../../lib/mock-exam-api';
import {
  PreAssessmentApiError,
  fetchPreAssessment,
  submitPreAssessment,
} from '../../lib/pre-assessment-api';
import {
  addTime,
  clearProgress,
  progressStorageKey,
  readProgress,
  toSubmitResponses,
  writeProgress,
  type PreAssessmentProgress,
} from '../../lib/pre-assessment-progress';
import { QuestionClock, type ClockCharge } from '../../lib/question-clock';

const EXAM_TITLE = 'Diagnostic assessment';
const NEXT_STEP = '/roadmap';
const IDK_OPTION = { id: PRE_ASSESSMENT_IDK_CHOICE, text: "I don't know" };

function tabStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Diagnostic (Pre-Assessment) — SCREEN_SPECS.md §S7b in the full-screen exam frame. Loads this
 * student's 20 shuffled questions from `GET /student/pre-assessment` (the content bank's question
 * file; answer keys never reach the browser), shows each with its code block or Mermaid diagram
 * and an "I don't know" choice, times each question while it's on screen, keeps choices and times
 * in tab storage across a refresh, and submits once for server-side grading — which seeds the
 * Knowledge Map and Study Plan (SRS UC-2.1). No feedback is shown.
 */
export default function PreAssessmentPage(): React.JSX.Element {
  const router = useRouter();
  const identity = useSessionIdentity();
  const viewQuery = useQuery({
    queryKey: ['pre-assessment'],
    queryFn: ({ signal }) => fetchPreAssessment(signal),
    retry: false,
  });

  const view = viewQuery.data;
  const questions: PreAssessmentQuestion[] = view?.status === 'not-started' ? view.questions : [];
  const storageKey =
    view?.status === 'not-started' && identity
      ? progressStorageKey(identity.email, view.version)
      : null;

  const [progress, setProgress] = useState<PreAssessmentProgress>({ choices: {}, timesMs: {} });
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(EXAM_DEFAULT_ZOOM);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const clock = useRef(new QuestionClock());

  // Restore saved progress once the storage key is known (React's "adjust state during render"
  // pattern — no effect needed).
  if (storageKey && loadedKey !== storageKey) {
    setLoadedKey(storageKey);
    setProgress(readProgress(tabStorage(), storageKey));
  }

  const question = questions[currentIndex];
  const firstQuestionId = questions[0]?.id ?? null;

  /** Adds time the clock charged to a question. Called from handlers and listeners only. */
  const charge = useCallback((entry: ClockCharge | null): void => {
    if (!entry) return;
    setProgress((previous) => ({
      ...previous,
      timesMs: addTime(previous.timesMs, entry.questionId, entry.ms),
    }));
  }, []);

  // Start timing the first question once the set loads — nothing is owed yet, so no state update.
  useEffect(() => {
    if (firstQuestionId) clock.current.switchTo(firstQuestionId, Date.now());
  }, [firstQuestionId]);

  // Stop the clock while the tab is hidden (time in another app isn't counted).
  useEffect(() => {
    function handleVisibility(): void {
      if (document.visibilityState === 'hidden') charge(clock.current.pause(Date.now()));
      else clock.current.resume(Date.now());
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [charge]);

  // Mirror progress to tab storage so a refresh keeps it.
  useEffect(() => {
    if (storageKey && loadedKey === storageKey) writeProgress(tabStorage(), storageKey, progress);
  }, [progress, storageKey, loadedKey]);

  // Already taken → continue onboarding.
  useEffect(() => {
    if (view?.status === 'completed') router.replace(NEXT_STEP);
  }, [view?.status, router]);

  /** Moves to a question, charging the time spent on the one being left. */
  function jumpTo(index: number): void {
    const next = Math.max(0, Math.min(questions.length - 1, index));
    if (next === currentIndex) return;
    charge(clock.current.switchTo(questions[next]?.id ?? null, Date.now()));
    setCurrentIndex(next);
  }

  // Enter moves to the next question, or asks to finish on the last one. No dependency array:
  // it re-subscribes each render so it always calls the current `jumpTo`.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Enter' || finishOpen || questions.length === 0) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      if (currentIndex >= questions.length - 1) setFinishOpen(true);
      else jumpTo(currentIndex + 1);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  function toggleFlag(questionId: string): void {
    setFlaggedIds((previous) => {
      const next = new Set(previous);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }

  async function finish(): Promise<void> {
    if (view?.status !== 'not-started') return;
    setFinishing(true);
    setSubmitError(null);
    const owed = clock.current.pause(Date.now());
    const final: PreAssessmentProgress = owed
      ? { ...progress, timesMs: addTime(progress.timesMs, owed.questionId, owed.ms) }
      : progress;
    try {
      await submitPreAssessment({ version: view.version, responses: toSubmitResponses(final) });
      if (storageKey) clearProgress(tabStorage(), storageKey);
      router.push(NEXT_STEP);
    } catch (error) {
      if (
        error instanceof PreAssessmentApiError &&
        error.code === 'PRE_ASSESSMENT_ALREADY_COMPLETED'
      ) {
        if (storageKey) clearProgress(tabStorage(), storageKey);
        router.push(NEXT_STEP);
        return;
      }
      if (
        error instanceof PreAssessmentApiError &&
        error.code === 'PRE_ASSESSMENT_VERSION_CHANGED'
      ) {
        if (storageKey) clearProgress(tabStorage(), storageKey);
        setSubmitError('The questions were updated. Reload to start again.');
      } else {
        setSubmitError("We couldn't submit your answers. Check your connection and try again.");
      }
      clock.current.resume(Date.now());
      setFinishing(false);
      setFinishOpen(false);
    }
  }

  const notReviewed =
    viewQuery.error instanceof PreAssessmentApiError &&
    viewQuery.error.code === 'PRE_ASSESSMENT_NOT_REVIEWED';
  if (notReviewed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm font-semibold text-pb-ink">
          The pre-assessment isn&apos;t available yet.
        </p>
        <button
          type="button"
          onClick={() => router.push(NEXT_STEP)}
          className="pb-link text-[12px] font-semibold text-pb-green-700"
        >
          Continue to Study Roadmap
        </button>
      </div>
    );
  }

  const pending = viewQuery.isPending || view?.status === 'completed';
  const failed = viewQuery.isError;
  const answeredIndices = new Set(
    questions.flatMap((item, index) => (progress.choices[item.id] ? [index] : [])),
  );
  const flaggedIndices = new Set(
    questions.flatMap((item, index) => (flaggedIds.has(item.id) ? [index] : [])),
  );
  const unansweredCount = questions.length - answeredIndices.size;

  return (
    <ExamShell
      title={EXAM_TITLE}
      zoomLevel={zoom}
      onZoomChange={setZoom}
      footerStart={<ExamToolsMenu onRunCode={runScratchCode} />}
      footerCenter={
        questions.length > 0 ? (
          <ExamQuestionDots
            total={questions.length}
            currentIndex={currentIndex}
            answered={answeredIndices}
            flagged={flaggedIndices}
            onJumpTo={jumpTo}
          />
        ) : null
      }
      footerEnd={
        <button
          type="button"
          onClick={() => setFinishOpen(true)}
          disabled={pending || failed}
          className="h-9 rounded-full border-[1.5px] border-pb-green-700 bg-pb-green-700 px-5 text-[12px] font-semibold text-pb-surface transition-colors duration-200 hover:border-pb-green-800 hover:bg-pb-green-800"
        >
          Finish session
        </button>
      }
    >
      {view?.status === 'not-started' && view.unreviewed ? (
        <p
          role="status"
          className="bg-pb-red-50 px-4 py-2 text-center text-[12px] font-semibold text-pb-red-700"
        >
          Unreviewed questions — development only
        </p>
      ) : null}
      {submitError ? (
        <p role="alert" className="px-6 pt-4 text-center text-[13px] font-semibold text-pb-red-600">
          {submitError}
        </p>
      ) : null}

      {pending ? (
        <div
          className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-6 pt-7"
          aria-busy="true"
        >
          <div className="h-10 w-48 animate-pulse rounded-xl bg-pb-surface-3" />
          <div className="h-16 animate-pulse rounded-xl bg-pb-surface-3" />
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-12 animate-pulse rounded-[14px] bg-pb-surface-3" />
          ))}
        </div>
      ) : failed || !question ? (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center" role="alert">
          <p className="text-[15px] font-bold text-pb-ink">
            We couldn&apos;t load the Diagnostic. Check your connection and try again.
          </p>
          <PbButton variant="secondary" onClick={() => void viewQuery.refetch()}>
            Retry
          </PbButton>
        </div>
      ) : (
        <ExamMcqQuestion
          key={question.id}
          domainCode={question.domain}
          eyebrow="Pre-assessment"
          questionNumber={currentIndex + 1}
          typeLabel="Multiple choice"
          points={question.points}
          prompt={question.stem}
          code={question.code}
          diagram={question.diagram}
          options={question.options}
          extraOption={IDK_OPTION}
          selectedOptionId={progress.choices[question.id] ?? null}
          onSelect={(choice) =>
            setProgress((previous) => ({
              ...previous,
              choices: { ...previous.choices, [question.id]: choice },
            }))
          }
          flagged={flaggedIds.has(question.id)}
          onToggleFlag={() => toggleFlag(question.id)}
          zoomLevel={zoom}
          onPrevious={() => jumpTo(currentIndex - 1)}
          onNext={() => jumpTo(currentIndex + 1)}
          isFirst={currentIndex === 0}
          isLast={currentIndex === questions.length - 1}
        />
      )}

      <PbDialog
        open={finishOpen}
        onClose={() => (finishing ? undefined : setFinishOpen(false))}
        title="Finish this session?"
        description={
          unansweredCount > 0
            ? `You have ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'}. Unanswered questions score 0, and you can't change your answers after finishing.`
            : "You've answered every question. You can't change your answers after finishing."
        }
        footer={
          <>
            <PbButton variant="secondary" disabled={finishing} onClick={() => setFinishOpen(false)}>
              Keep going
            </PbButton>
            <PbButton variant="green" busy={finishing} onClick={() => void finish()}>
              {finishing ? 'Finishing…' : 'Finish session'}
            </PbButton>
          </>
        }
      />
    </ExamShell>
  );
}
```

- [ ] **Step 2: Typecheck, lint and test the student app**

Run: `pnpm exec turbo run typecheck lint --filter=student && pnpm --filter student test`
Expected: all successful. Time is charged only from `jumpTo`, the visibility listener and `finish` — never synchronously inside an effect body — so the `react-hooks` lint rules stay clean.

- [ ] **Step 3: Commit**

```bash
git add apps/student/app/pre-assessment/page.tsx
git commit -m "[STUDENT] feat: Run the pre-assessment from the question file with timing and idk"
```

---

### Task 12: Docs, decision log and full verification

**Files:**

- Modify: `docs/CODE-MAP.md`
- Modify: `CLOSED_DECISIONS.md`
- Modify: `docs/superpowers/specs/2026-11-01-pre-assessment-json-design.md` (three small corrections)

- [ ] **Step 1: CODE-MAP**

In `docs/CODE-MAP.md`'s list of real student routes, replace the two old Diagnostic lines (`practice/diagnostic-items` GET and `practice/sessions/:id/diagnostic-responses` POST) with:

```markdown
- `pre-assessment` GET/POST — 20 questions from `content-bank/pre-assessment/pre-assessment.json`
  (shuffled per student, answer keys server-only, unreviewed items blocked in production); one
  `DiagnosticResult` per student; domain scores seed every topic's mastery prior
```

- [ ] **Step 2: CLOSED_DECISIONS**

Append under `## BACKEND`:

```markdown
- **Pre-assessment from a JSON file (2026-11-01):** the Diagnostic is a fixed 20-question MCQ
  set in `apps/api/src/content-bank/pre-assessment/pre-assessment.json`, tagged by domain (M1–M4)
  with per-question points; questions and options shuffled per student (stable across reloads);
  an "I don't know" choice scores 0; taken once. Production serves it only when every item is
  `reviewStatus: "approved"` (design rule 3); development serves pending items with a banner.
  Each domain's clamped score (0.05–0.95) is the BKT prior for every topic in it.
```

Append under `## API-ENDPOINTS`:

```markdown
- **`GET/POST /student/pre-assessment` (2026-11-01):** replaces `GET /student/practice/diagnostic-items`
  and `POST /student/practice/sessions/:id/diagnostic-responses`. Error codes:
  `PRE_ASSESSMENT_VERSION_CHANGED` (409), `PRE_ASSESSMENT_ALREADY_COMPLETED` (409),
  `PRE_ASSESSMENT_NOT_REVIEWED` (503).
```

Append under `## DATABASE`:

```markdown
- **`DiagnosticResult` (2026-11-01):** one row per user (`@unique userId`) storing responses
  (choice or idk, time per question), domain scores computed at submit, totals and the
  question-set version/form. Replaces DIAGNOSTIC-mode practice sessions for the pre-assessment.
```

- [ ] **Step 3: Spec corrections**

In the spec:

- §7 "Recompute starts from the prior": change "All three recompute sites … (practice response, session completion, Mock Exam)" to "Both recompute sites … (practice response, Mock Exam); the old Diagnostic recompute is removed".
- §6: change the `domainScores` comment to "`PreAssessmentDomainScore[]` computed at submit".
- §8/§11: change "Add the `mermaid` dependency to `apps/student`" to "Add `mermaid` to `packages/ui` (where `MermaidDiagram` lives)", and note the progress storage key uses the student's email (the identity cookie has no user id).

- [ ] **Step 4: Full verification**

Run, from the repo root:

```bash
pnpm exec turbo run typecheck lint test
pnpm exec turbo run build
pnpm --filter @topsprep/db exec prisma migrate status
```

Expected: every task successful; the build lists `apps/api/dist/content-bank/pre-assessment/pre-assessment.json`; "Database schema is up to date!".

- [ ] **Step 5: Commit**

```bash
git add docs/CODE-MAP.md CLOSED_DECISIONS.md docs/superpowers/specs/2026-11-01-pre-assessment-json-design.md
git commit -m "[DOCS] docs: Record pre-assessment decisions and update the code map"
```
