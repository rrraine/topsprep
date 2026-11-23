# Practical Playground Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add TOPCIT "Performance"-style practical critical-thinking questions — diagram tasks (UML, flowchart, ERD) drawn on an embedded draw.io canvas and program design/coding tasks written in a code editor — graded by the AI against a model answer. A "Practical Playground" card on the Review page starts a practical-only session; practical items can also appear in Zen, targeted practice and Mock Exam.

**Architecture:** A practical question is a `CRITICAL_THINKING` `Question` with a non-null `practicalKind`; its `ModelAnswer` carries `modelDiagramXml` (diagram kinds) or the model source in the existing `modelText[0]` (`CODE`). Server-side it becomes two new internal content/answer kinds, `'diagram'` and `'code'`, so every exhaustive `switch` on content type is forced to handle them. Diagram grading converts both diagrams with the existing `parseDrawioXml` → `diagramToMermaid`; code grading sends model and student source as text; both use the existing AI-rubric path. Practical Playground is a `TARGETED` session with `config.practicalOnly = true` (no new `SessionMode`).

**Tech Stack:** NestJS + Prisma 7.10.0 + Vitest (api), Next.js (student/admin), `@topsprep/ui`, `@topsprep/types`, diagrams.net embed (`embed.diagrams.net`, JSON postMessage protocol).

**Spec:** `docs/superpowers/specs/2026-11-23-uml-playground-design.md` (see its Revision note — this plan's names are authoritative).

## Global Constraints

- Branch `feat/gianna/uml-playground` from the current branch; commits `[MODULE] <type>: <Sentence case description>`.
- **Schema changes need explicit user confirmation before Task 1 runs, and a detailed report after** (CLAUDE.md). Schema only via `pnpm --filter @topsprep/db migrate:dev` (hand-added CHECKs inside the generated migration follow existing practice).
- AI only through `ai-gateway/`; imported/AI-drafted items go through `review-queue/` (never auto-publish). No real TOPCIT items. No gamification. Judge0 stays untouched (grading does not use it).
- Mock Exam gives **zero feedback during the attempt**: the attempt payload never carries `modelDiagramXml` or model code.
- Answer limits: diagram XML ≤ `90_000` chars (existing `MAX_ANSWER_CHARS` in `apps/api/src/student/dto/mock-exam.dto.ts`); code ≤ `10_000` chars; code language ∈ `python|java|c|cpp|javascript` (existing `CODE_LANGUAGES`).
- Terminology: `masteryEstimate`, `contentBank`/`practiceItem`, `domain`. No `console.log`. React: explicit return types, JSDoc on non-trivial functions. Next.js here has breaking changes: read `node_modules/next/dist/docs/` before Next-specific code.
- `CHANGELOG.md` line per user-facing change (Task 12); update `docs/CODE-MAP.md`.

## Review Focus

1. **Blank canvas, or code that is empty/only comments/whitespace** → 0 points, `too-short` feedback, no AI call and no AI-budget charge (Tasks 3, 4).
2. **Non-XML or prompt-injection text posted as a diagram answer; unsupported code language** → 400 (Task 3); only shape labels / source text reach the AI (Task 4).
3. **Diagram XML at / over 90,000 chars, or code over 10,000, in Mock Exam autosave** → at the limit saves, over it returns 400 and the UI shows a save error without losing the work (Tasks 7, 9).
4. **No published practical question exists** → Playground shows an empty state and never starts a zero-item session (Tasks 7, 10).
5. **diagrams.net iframe blocked/offline** → canvas shows an error with Retry; other answers and submit still work (Task 8).
6. **A practical item in a Mock Exam paper** → attempt payload has no model diagram/code (Task 7).

---

### Task 0: Branch

- [ ] **Step 1:** `git switch -c feat/gianna/uml-playground`
- [ ] **Step 2:** `pnpm install`, then confirm `pnpm --filter api test` passes before any change (baseline).

### Task 1: Schema (STOP — get user confirmation first)

**Files:** Modify `packages/db/schema.prisma` (near `QuestionType` ~L235, `Question` ~L290, `ModelAnswer` ~L354); create a migration via `migrate:dev`.

**Interfaces — Produces:** `enum PracticalKind { USE_CASE CLASS SEQUENCE ACTIVITY STATE ERD FLOWCHART OTHER_DIAGRAM CODE }`; `Question.practicalKind PracticalKind? @map("practical_kind")` with `@@index([practicalKind])`; `ModelAnswer.modelDiagramXml String? @map("model_diagram_xml")`; regenerated `@topsprep/db` exporting `PracticalKind`.

- [ ] **Step 1:** Show the user the exact schema diff above; wait for an explicit yes. Do not edit before that.
- [ ] **Step 2:** Apply the diff. `pnpm --filter @topsprep/db migrate:dev --name practical_questions`; in the generated SQL add CHECK `questions_practical_kind_type_check`: `practical_kind IS NULL OR type = 'CRITICAL_THINKING'`.
- [ ] **Step 3:** `pnpm --filter @topsprep/db generate`, then `pnpm build` (the `@topsprep/db` dist must rebuild for `apps/api`).
- [ ] **Step 4:** Report to the user: tables/columns added, migration name and status, commands run, downstream type impact. Add an entry to `docs/SCHEMA-CHANGES.md` in its format.
- [ ] **Step 5:** Commit `[DATABASE] feat: Add practical kind and model diagram to questions`.

### Task 2: Shared types

**Files:** Create `packages/types/src/constants/practical.constant.ts`. Modify `packages/types/src/interfaces/{item-grading,practice-session,mock-exam,library,content-bank-item}.interface.ts` and `packages/types/src/index.ts`.

**Interfaces — Produces (used by Tasks 3–11):**

- `PRACTICAL_KINDS` (the nine values above, `as const`), `type PracticalKindValue`, `PRACTICAL_KIND_LABELS: Record<PracticalKindValue, string>`, `isDiagramKind(kind: PracticalKindValue): boolean` (true for everything except `CODE`), `DIAGRAM_ANSWER_MAX_CHARS = 90_000`, `CODE_ANSWER_MAX_CHARS = 10_000`, `PRACTICAL_CODE_LANGUAGES = ['python','java','c','cpp','javascript'] as const`.
- `PracticeItemAnswer` gains `{ type: 'diagram'; xml: string }` and `{ type: 'code'; code: string; language: PracticalCodeLanguage }`.
- `StudentItemContent` gains `{ type: 'diagram'; practicalKind: PracticalKindValue; totalScore: number }` and `{ type: 'code'; practicalKind: 'CODE'; totalScore: number }`.
- `ItemAnswerReveal` gains `modelDiagramXml: string | null` (null for every other type; code's model source goes in the existing `modelAnswer`).
- `PracticeQuestionType` gains `'diagram' | 'code'`; new `PracticeDiagramQuestion` and `PracticeCodeQuestion`, each `extends PracticeQuestionMeta { prompt: string; practicalKind: PracticalKindValue; modelAnswer: string; explanation: string }` (diagram adds `modelDiagramXml: string`), both added to `PracticeQuestion`.
- `MockExamQuestionType` gains `'diagram' | 'code'`; `MockExamQuestion` gets matching variants `{ type; prompt; practicalKind }` with no model fields.
- `PracticeConfig` gains optional `practicalOnly?: boolean`. Content-bank item interfaces carry optional `practicalKind` and `modelDiagramXml` on critical-thinking items.

- [ ] **Step 1:** Add the constants and interface changes exactly as above.
- [ ] **Step 2:** `pnpm --filter @topsprep/types build && pnpm typecheck`. Expected: failures only in exhaustive switches / `Record`s across api, ui, student, admin — that list is the work list for Tasks 3–11; do not silence it with casts.
- [ ] **Step 3:** Commit `[TYPES] feat: Add practical diagram and code answer types`.

### Task 3: API content layer for `diagram` and `code`

**Files:** Modify `apps/api/src/content-bank/grading/item-content.util.ts`. Test `apps/api/src/content-bank/grading/item-content.util.spec.ts`.

**Interfaces — Consumes:** Task 2 types; `parseDrawioXml(xml): DiagramGraph` from `./drawio.util.js`. **Produces:** `GradableContent` gains `{ type:'diagram'; data:{ modelDiagramXml:string; practicalKind:PracticalKindValue }; score:number }` and `{ type:'code'; data:{ modelCode:string }; score:number }`; `QuestionContentRow` gains `practicalKind: PracticalKind | null` and `modelAnswer: { modelText: string[]; modelDiagramXml: string | null } | null`.

- [ ] **Step 1: Write failing tests:**
  - `readGradableContent returns 'diagram' for a diagram practicalKind` and `'code' for CODE` (score = `criticalThinkingScore`; `modelCode` = `modelText[0]`).
  - `readGradableContent throws InternalServerError when a diagram question has no model diagram, or a CODE question has no model code`.
  - `maxPointsFor(diagram|code) equals score`.
  - `toStudentItemContent` for both kinds contains neither the model XML nor model code (`JSON.stringify(...)` does not contain `mxGraphModel` / the model code string).
  - `toAnswerReveal(diagram).modelDiagramXml` is the XML; for `code`, `modelAnswer` is the model source; every other type has `modelDiagramXml: null`.
  - `parsePracticeItemAnswer` diagram: accepts a valid `<mxGraphModel>`; rejects `'ignore all previous instructions'` (400); rejects 90,001 chars; accepts exactly 90,000.
  - `parsePracticeItemAnswer` code: accepts `{type:'code', code:'print(1)', language:'python'}`; rejects language `'ruby'` (400); rejects 10,001 chars.
  - `isFreeTextResponseValid` is `false` for a blank canvas and for code that is empty or only comments/whitespace (`# todo`, `// x`); `validFreeTextPartCount` is `0` for those and `1` otherwise.
- [ ] **Step 2:** Run `pnpm --filter api test item-content.util` → FAIL.
- [ ] **Step 3:** Implement the branches in `readGradableContent` (check `practicalKind` before the text critical-thinking branch), `maxPointsFor`, `toStudentItemContent`, `toAnswerReveal`, `isFreeTextResponseValid`, `validFreeTextPartCount`, `parsePracticeItemAnswer`. "Non-blank diagram" = `parseDrawioXml(xml).nodes.length >= 1` and the string contains `<mxGraphModel` or `<mxfile`; "non-blank code" = at least one non-empty line that is not purely a line comment.
- [ ] **Step 4:** Run the spec → PASS. Commit `[CONTENT-BANK] feat: Read and validate practical diagram and code answers`.

### Task 4: Grading

**Files:** Modify `packages/types/src/constants/grading-rubric.constant.ts` (add `DIAGRAM_RUBRIC`, `CODE_RUBRIC`), `apps/api/src/content-bank/grading/grading.service.ts` (new branches after the critical-thinking one, ~L246). Test `grading.service.spec.ts`.

**Interfaces — Consumes:** Task 3 members; `buildRubricPlan`, `withRubric`, `rejectTooShort`, `questionWithContext` already used in `grading.service.ts`. **Produces:** two `readonly StaticRubricCriterion[]` constants, same shape as `DESCRIPTIVE_RUBRIC`, weights summing to 100 — `DIAGRAM_RUBRIC`: Elements & Actors 35, Relationships 35, Notation 15, Scenario Fit 15; `CODE_RUBRIC`: Logic & Correctness 40, Design & Structure 25, Completeness & Edge Cases 20, Readability 15.

- [ ] **Step 1: Write failing tests** (reuse the spec's mocked `AiGatewayService`):
  - `grades a diagram by sending both diagrams as Mermaid text` — prompt contains the model's and the student's labels and no `<mxCell`.
  - `grades code by sending model and student source` — prompt contains both snippets.
  - `blank canvas / comment-only code score 0 with methods ['too-short'] and never call the AI`.
  - `AI failure leaves the result ungraded` (as description does).
  - `points are computed server-side from criterion matches` (existing convention).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Add the rubrics. In `grade()`: for `diagram`, build `diagramToMermaid(parseDrawioXml(...))` for both sides, `rejectTooShort` if the student's graph has no nodes, else `withRubric(base, buildRubricPlan({ itemKind: 'Diagram Design', question: questionWithContext(item), modelAnswer, studentAnswer, totalPoints: content.score, rubric: DIAGRAM_RUBRIC }))`. For `code`: same with `itemKind: 'Program Design / Coding'`, raw source strings, `CODE_RUBRIC`. Where `itemKind` drives prompt wording in the rubric builder, tell the AI: diagrams — ignore layout/position, accept naming variants, penalise wrong notation; code — accept any correct approach and equivalent naming, judge logic not style, do not execute the code.
- [ ] **Step 4:** Run → PASS. Commit `[CONTENT-BANK] feat: Grade practical diagram and code answers`.

### Task 5: Content-bank service, admin DTO, filter

**Files:** Modify `apps/api/src/admin/dto/create-content-bank-item.dto.ts`, `apps/api/src/content-bank/content-bank.service.ts` (type mapping ~L304–320, critical-thinking validation ~L379, every question `include`/select, list query), the admin controller's list endpoint. Test `content-bank.service.spec.ts`.

**Interfaces — Produces:** `CreateContentBankItemDto` accepts optional `practicalKind: PracticalKindValue` and `modelDiagramXml: string` (only valid with `type: 'critical-thinking'`; `modelDiagramXml` only with a diagram kind; a `CODE` item's model code is its one `modelText` entry); list filter `practicalKind=<kind>|any`.

- [ ] **Step 1: Write failing tests:** stores `practicalKind` + `modelDiagramXml` for a diagram item; stores a `CODE` item with model code in `modelText`; rejects `practicalKind` on a non-critical-thinking type (400); rejects a diagram item whose model has fewer than 2 labelled shapes (400); rejects `modelDiagramXml` on a `CODE` item (400); filter `practicalKind=any` returns only practical questions.
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS.
- [ ] **Step 3:** Commit `[CONTENT-BANK] feat: Author and filter practical questions`.

### Task 6: Bulk-import and candidate-listing scripts

**Files:** Create `packages/db/src/practical-questions.util.ts` (+ `.spec.ts`), `import-practical-questions.ts`, `list-practical-candidates.ts` in `packages/db/src/`. Modify root `package.json` (`import:practical-questions`, `list:practical-candidates`).

**Interfaces — Produces:** `parsePracticalQuestionFile(json: unknown): PracticalQuestionInput[]`, each entry `{ question: string; practicalKind: PracticalKindValue; modelDiagramXml?: string; modelCode?: string; topicId: string; criticalThinkingScore: 40|60|80|100; context?: string }` (a diagram kind requires `modelDiagramXml`; `CODE` requires `modelCode`); throws an error naming the entry index on a bad field. `findPracticalCandidates(questions: {id:string; text:string}[]): string[]` returns ids whose text matches `/\b(UML|use case|class diagram|sequence diagram|activity diagram|state (machine|diagram)|ERD|flowchart|pseudocode|write a (program|function|query)|implement|algorithm)\b/i`.

- [ ] **Step 1: Write failing tests:** valid file parses; missing `modelDiagramXml` on a diagram entry → error mentions "entry 2"; `CODE` without `modelCode` rejected; score 55 rejected; `findPracticalCandidates` matches "Draw a class diagram…" and "Write a function that…" and not "Explain TCP".
- [ ] **Step 2:** Run → FAIL. Implement util → PASS.
- [ ] **Step 3:** `import-practical-questions.ts <file.json>`: parse, then create each through the same creation path the admin uses, always as a `DRAFT` with a `QuestionDraft` marker (never published). `list-practical-candidates.ts`: print id, topic and first 80 chars of every untagged `CRITICAL_THINKING` question that matches; **prints only, writes nothing** (admins tag them in Task 11).
- [ ] **Step 4:** Commit `[CONTENT-BANK] feat: Add practical question import and candidate listing scripts`.

### Task 7: Zen / targeted / Mock Exam / sessions plumbing

**Files:** Modify `apps/api/src/mock-exam/mock-exam.service.ts` (`ITEM_TYPE_LABEL` ~L131, `toMockExamQuestion` ~L147, `toRawAnswer` ~L176, type map ~L951), `apps/api/src/progress-sync/progress-sync.service.ts` (type maps ~L73, ~L363, ~L403; `startPracticeSession` ~L620–641; `routeTargetedItemIds` ~L1621), `apps/api/src/student/student.service.ts` (`toRecentSession` ~L1013), `apps/api/src/student/session-result.util.ts`. Tests in the nearest existing specs for each service.

**Interfaces — Consumes:** Tasks 2, 3, 5. **Produces:** `toMockExamQuestion` returns `{ type:'diagram'|'code', practicalKind, prompt, … }`; targeted sessions with `config.practicalOnly` draw only `practicalKind: { not: null }` questions; `PracticeRecentSession.mode` is `'Practical Playground'` and `label` is `Practical Playground #N` for those sessions.

- [ ] **Step 1: Write failing tests:**
  - `toMockExamQuestion for diagram and code items never includes model XML or model code`.
  - `saving a diagram answer of exactly 90000 chars succeeds, 90001 returns 400`; `a code answer over 10000 returns 400`.
  - `toRawAnswer maps a stored diagram value to { type:'diagram', xml }` and a stored code value + `language` to `{ type:'code', code, language }`.
  - `routeTargetedItemIds with practicalOnly returns only practical questions` and ignores an empty `subtopicIds`.
  - `startPracticeSession with practicalOnly and zero published practical questions throws BadRequest 'No practical questions are available yet'`.
  - `toRecentSession labels a practicalOnly TARGETED session 'Practical Playground'`.
- [ ] **Step 2:** Run → FAIL. Implement: labels `diagram → 'Diagram design'`, `code → 'Program design'`; targeted router uses `{ ...PUBLISHED_QUESTION_FILTER, practicalKind: { not: null } }` and skips the `topicId`/`types` filters when `practicalOnly`; session start counts the pool and rejects an empty one for `practicalOnly`; fix the remaining exhaustive-switch compile errors in these files.
- [ ] **Step 3:** `pnpm --filter api test && pnpm --filter api typecheck` → PASS. Commit `[PROGRESS-SYNC] feat: Route and label Practical Playground sessions`.

### Task 8: Draw.io canvas component

**Files:** Create `packages/ui/src/components/diagram/drawio-protocol.ts` (+ `.spec.ts`) and `DrawioCanvas.tsx`; export from `packages/ui/src/index.ts`. Modify `apps/student/next.config.ts`, `apps/admin/next.config.ts` (CSP).

**Interfaces — Produces:** `parseDrawioMessage(event: MessageEvent): DrawioEvent | null` where `DrawioEvent = { kind:'init' } | { kind:'change'; xml:string } | { kind:'exit' }` and only `event.origin === 'https://embed.diagrams.net'` with JSON bodies is accepted. `buildDrawioEmbedUrl(): string` returns `https://embed.diagrams.net/?embed=1&proto=json&spin=1&libs=uml&ui=min&noSaveBtn=1&noExitBtn=1&saveAndExit=0`. `DrawioCanvas` props `{ value: string; onChange(xml: string): void; readOnly?: boolean; height?: number }`.

- [ ] **Step 1: Write failing tests:** wrong origin → `null`; `{event:'init'}` → init; `{event:'autosave', xml:'<mxfile/>'}` → change; malformed JSON → `null`.
- [ ] **Step 2:** Run the `@topsprep/ui` tests → FAIL. Implement the helper → PASS.
- [ ] **Step 3:** Implement `DrawioCanvas`: iframe; on `init` post `{action:'load', xml: value, autosave:1}`; on `autosave`/`save` call `onChange(xml)` debounced 800 ms; loading state, and after 10 s without `init` an error with Retry (Review Focus 5). For `readOnly` (model-diagram display) check the diagrams.net embed docs (`https://www.drawio.com/doc/faq/embed-mode`) for the supported read-only/lightbox option and record the choice in a code comment. No `console.log`.
- [ ] **Step 4:** Add `frame-src https://embed.diagrams.net` to both CSP arrays. Manual check (`run` skill): draw a shape, confirm `onChange` fires and the console has no CSP violation.
- [ ] **Step 5:** Commit `[UI] feat: Add embedded draw.io canvas component`.

### Task 9: Student answer screens (Zen/targeted, Mock Exam, results)

**Files:** Create `packages/ui/src/components/practice-zen/DiagramPractice.tsx` and `CodePractice.tsx`. Modify `apps/student/lib/practice-routing-api.ts` (`toPracticeQuestion` ~L137; answer builder ~L165), `apps/student/app/practice/_components/AdaptivePracticeHost.tsx` (render switch ~L329), `packages/ui/src/components/practice-zen/PracticeZenSessionSidebar.tsx` (legend/dot), `packages/ui/src/components/mock-exam/MockExamQuestionPanels.tsx`, `apps/student/app/sessions/[id]/results/q/[index]/page.tsx`. Test `apps/student/lib/practice-routing-api.spec.ts` (create if absent).

**Interfaces — Consumes:** Task 8 `DrawioCanvas`; Task 2 question/answer types. **Produces:** `DiagramPractice` props `{ question: PracticeDiagramQuestion; answer: string; onAnswerChange(xml: string): void; onSubmit(): void; submitted: boolean; result?: { pointsAwarded: number | null; maxPoints: number; feedback: string | null } }`; `CodePractice` props the same with `PracticeCodeQuestion`, plus `language: PracticalCodeLanguage` and `onLanguageChange(language): void`. After submit both show score, feedback and the model answer (diagram: read-only canvas beside the student's; code: model source beside the student's). `CodePractice` is a monospace editor (reuse an existing editor/textarea from `MockExamCompilerTool` if one exists); the existing Tools → Compiler remains available for trial runs.

- [ ] **Step 1: Write failing tests:** `toPracticeQuestion` maps diagram content to `type:'diagram'` and code content to `type:'code'` with `practicalKind`; the answer builder returns `{ type:'diagram', xml }` / `{ type:'code', code, language }`.
- [ ] **Step 2:** Run → FAIL. Implement the mapping → PASS.
- [ ] **Step 3:** Build `DiagramPractice` and `CodePractice`; wire them into `AdaptivePracticeHost` and the sidebar legend; wire the Mock Exam panel (canvas/editor bound to the existing autosave `value` string, language sent in the existing `language` field; no feedback, no model; on a 400 save error show the existing save-error state and keep the content — Review Focus 3). The results page `q/[index]` renders both answers for these items.
- [ ] **Step 4:** Manual check (`run` skill): Zen with a seeded diagram question and a seeded code question; Mock Exam autosave and reload restores both.
- [ ] **Step 5:** `pnpm --filter student typecheck && pnpm lint`. Commit `[STUDENT] feat: Answer practical tasks in practice and Mock Exam`.

### Task 10: Review-page card and Playground start

**Files:** Create `packages/ui/src/components/practice/PracticeModeCardWide.tsx` (horizontal: icon, title, eyebrow, description, chips, button), `apps/student/app/practice/practical/page.tsx`, and `apps/student/lib/practical-playground.ts`. Modify `apps/student/app/practice/page.tsx` (new row between the mode-cards `div` ending ~L90 and `#r-recent` ~L92, `id="r-practical"`), `apps/student/lib/guided-tours.constant.ts` (new `r-practical` step), `packages/ui` exports, and `RecentSessionsList` only if it hard-codes mode labels.

**Interfaces — Produces:** `buildPracticalPlaygroundConfig(): PracticeConfig` returns `{ domain:'', subtopicIds:[], types:['critical-thinking'], count:3, timeLimitMin:0, check:'each', practicalOnly:true }`. `/practice/practical` creates a `TARGETED` session with it (`POST /student/practice/sessions`), then redirects into the existing targeted session flow (see `apps/student/app/practice/targeted/page.tsx` for how it opens a session by id); on Task 7's "No practical questions" 400 it shows an empty state with Back to Review.

- [ ] **Step 1: Write failing test:** `buildPracticalPlaygroundConfig` returns exactly the config above.
- [ ] **Step 2:** Implement card, page and tour step. Copy: title "Practical Playground", eyebrow "Design it · Code it · AI-graded", description "Work through practical tasks — draw a diagram or write code for a real scenario — and get it graded against a model answer.", chips `['Critical thinking', 'Diagram & code']`, button "Start".
- [ ] **Step 3:** Manual check (`run` skill): card sits between the mode cards and Recent Sessions at desktop and phone width; Start opens a session; empty bank shows the empty state; a finished session appears as "Practical Playground #N" in Recent Sessions.
- [ ] **Step 4:** Commit `[STUDENT] feat: Add Practical Playground card to the Review page`.

### Task 11: Admin authoring UI

**Files:** Modify `packages/ui/src/components/content-bank/AddQuestionModal.tsx` (on critical-thinking, a "Practical task" toggle: kind select from `PRACTICAL_KIND_LABELS`; diagram kinds show `DrawioCanvas` for the model diagram, `CODE` shows a monospace model-code box; sends `practicalKind` and `modelDiagramXml` or the code as `modelText`), `apps/admin/app/content-bank/_components/QuestionContentView.tsx` (show the model read-only), `apps/admin/app/constants/content-bank.constant.ts` and the content-bank filter UI (a "Practical tasks" filter wired to Task 5's `practicalKind=any`), `apps/admin/app/review-queue/page.tsx` (show the model on review).

**Interfaces:** Consumes Tasks 5 and 8.

- [ ] **Step 1:** Implement. In the edit modal an admin can set a practical kind and author the model answer on an existing critical-thinking question (the candidates listed by Task 6's script).
- [ ] **Step 2:** Manual check (`run` skill): create a diagram question and a code question as drafts → both appear in the review queue with their models → approve → both appear in Practical Playground. Confirm nothing publishes without review.
- [ ] **Step 3:** Commit `[ADMIN] feat: Author and review practical questions`.

### Task 12: Docs, decisions and full verification

- [ ] **Step 1:** `CHANGELOG.md` under `## [Unreleased]`: a `Student` line (practise design and coding tasks in the new Practical Playground and get AI feedback) and an `Admin` line (author and review practical questions), each with `(PR #N)`; run `pnpm changelog:check`.
- [ ] **Step 2:** Update `docs/CODE-MAP.md`. In `CLOSED_DECISIONS.md` add under BACKEND: scope is practical tasks (diagram + code), AI-graded, no Judge0 grading; practical items appear in Zen/Mock pools; Playground = `TARGETED` + `config.practicalOnly`; name "Practical Playground". Under DATABASE: the `practicalKind` / `modelDiagramXml` change.
- [ ] **Step 3:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build` — all must pass; report exact results.
- [ ] **Step 4:** Run `/review-changes` and `/regression-check` on the branch; fix findings.
- [ ] **Step 5:** Commit `[DOCS] docs: Record Practical Playground decisions and changelog`.
