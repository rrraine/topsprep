# Content Bank Preview Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Preview page in the Admin Content Bank that shows each question drawn like the Mock Exam, with an Edit mode (inline text boxes plus a narrow Syllabus / Type / Score form).

**Architecture:** Pure front-end feature on existing routes. A pure mapper turns a `ContentBankItemDetail` into the Mock Exam's `ExamQuestionView`; View mode renders the unchanged shared `MockExamQuestion`; Edit mode renders an admin-side card laid out in the same places. Saving reuses `PUT /admin/content-bank/items/:id` (published) and `PUT /admin/review-queue/:id` (draft / under review).

**Tech Stack:** Next.js 16 (read `node_modules/next/dist/docs/` before Next-specific code, per `apps/admin/AGENTS.md`), React, `@topsprep/ui`, `@topsprep/types`, Vitest (only `packages/ui` and `apps/api` have it).

**Spec:** `docs/superpowers/specs/2026-12-04-content-bank-preview-mode-design.md`

## Global Constraints

- No change to student code or to `MockExamQuestion`; no schema change; no new API routes.
- Preview never changes a question's status. Draft edits go through the Review queue route (it enforces "someone else approves").
- Commit format `[CONTENT-BANK] <type>: <Sentence>`; the husky hook runs prettier, eslint, typecheck. No `console.log`. Explicit return types, JSDoc on non-trivial functions.
- Left list: 20 per page (`CONTENT_BANK_PAGE_SIZE`), same search/filters/sort as the Content Bank.
- A question whose text mentions `[Context]` needs a context block and vice versa (`CONTEXT_REFERENCE`); the server enforces it.
- Add a `### Admin` line under `[Unreleased]` in `CHANGELOG.md` with `(PR #N)`; `pnpm changelog:check` must pass.

## Review Focus

- A question with sub-questions (`///SUBQUESTIONS`): the preview must show the part tabs, not the raw markers.
- A question with a context block, and one whose text mentions `[Context]` with no block: preview renders, Save explains why it can't save.
- A draft opened in Edit by the admin who submitted it: Save goes to the Review queue route and keeps the "someone else approves" rule; a 403 shows the server's reason.
- Changing type on an answered published question: the server's 409 reason is shown, the form stays filled in.
- Leaving Edit with unsaved changes (Cancel, picking another question in the list): asks before discarding.

## File Structure

- Create `packages/ui/src/components/content-bank/to-exam-question-view.ts` (+ `.spec.ts`): pure mapper. Lives in `packages/ui` because that is where Vitest runs and where `ExamQuestionView` is defined.
- Modify `packages/ui/src/index.ts`: export it.
- Create `apps/admin/app/content-bank/preview/page.tsx`: the route; owns selection, mode and unsaved-change guard.
- Create `apps/admin/app/content-bank/preview/_components/PreviewQuestionList.tsx`: left list.
- Create `apps/admin/app/content-bank/preview/_components/PreviewExamCard.tsx`: View mode (wraps `MockExamQuestion`).
- Create `apps/admin/app/content-bank/preview/_components/PreviewEditCard.tsx`: Edit mode's inline editable card.
- Create `apps/admin/app/content-bank/preview/_components/PreviewSettingsForm.tsx`: right-hand Syllabus / Type / Score form.
- Create `apps/admin/lib/preview-edit-rules.ts` (+ spec in `packages/ui` is not possible, so keep it a thin wrapper with no logic of its own): see Task 3.
- Modify `apps/admin/lib/content-bank-api.ts`: no change expected; reuse `updatePublishedContentBankItem`. Modify `apps/admin/lib/review-queue-api.ts` only if its update call isn't exported.
- Modify `apps/admin/app/content-bank/page.tsx`: Preview button in the toolbar.
- Modify `CHANGELOG.md`, `docs/CODE-MAP.md`.

---

### Task 1: Map a Content Bank question to the Mock Exam's shape

**Files:**

- Create: `packages/ui/src/components/content-bank/to-exam-question-view.ts`
- Test: `packages/ui/src/components/content-bank/to-exam-question-view.spec.ts`
- Modify: `packages/ui/src/index.ts`

**Interfaces:**

- Produces: `toExamQuestionView(detail: ContentBankItemDetail): ExamQuestionView` (`ExamQuestionView` from `../mock-exam/MockExamQuestionPanels`). `typeLabel` is taken from a local map of the four content types (same wording as `ITEM_TYPE_LABEL` in `apps/api/src/mock-exam/mock-exam.service.ts`).

- [ ] **Step 1: Write the failing tests.** Fixtures built from a base `ContentBankItemDetail`. Assert: multiple-choice → `{ type: 'mcq', prompt, options, points, context }`; short-answer with 3 answers → `type: 'short-answer', requiredCount: 3`; short-answer with 1 answer → no `requiredCount`; description whose text has `///SUBQUESTIONS` with 2 parts → `subQuestionCount: 2` (use `countSubQuestionParts` from `@topsprep/types`); critical-thinking with `practicalKind: 'diagram'` → `type: 'diagram', practicalKind`; with a code kind → `type: 'code'`; `context` passes through, `null` when absent.
- [ ] **Step 2: Run** `pnpm --filter @topsprep/ui exec vitest run to-exam-question-view`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `toExamQuestionView` mirroring `toMockExamQuestion` in `mock-exam.service.ts:152-188`, reading the detail's `content` union. Practical kinds: see how `ContentBankItemContent` marks diagram vs code (`practicalKind` values) and map the same way the server does.
- [ ] **Step 4: Run the test again.** Expected: PASS. Then `pnpm --filter @topsprep/ui exec tsc --noEmit` clean.
- [ ] **Step 5: Export from `packages/ui/src/index.ts` and commit** `[CONTENT-BANK] feat: Map a Content Bank question to the Mock Exam question shape`.

### Task 2: Preview page, question list and View mode

**Files:**

- Create: `apps/admin/app/content-bank/preview/page.tsx`, `_components/PreviewQuestionList.tsx`, `_components/PreviewExamCard.tsx`
- Modify: `apps/admin/app/content-bank/page.tsx` (toolbar), `CHANGELOG.md`

**Interfaces:**

- Consumes: `useContentBankItems(query: ContentBankListQuery)` (`apps/admin/lib/hooks/use-content-bank-items.ts`), `fetchContentBankItem(id, signal)`, `toExamQuestionView`, `MockExamQuestion` props (`readOnly`, `zoomLevel`, `flagged`, `onToggleFlag`, `saveState`, `value`, `onChange`).
- Produces: route `/content-bank/preview?search=&domain=&topic=&type=&status=&sortBy=&sortDir=&id=`. The Content Bank's Preview button builds this URL from its current `listQuery`.
- `PreviewQuestionList` props: `{ items: ContentBankItem[]; total: number; selectedId: string | null; onSelect: (id: string) => void; onShowMore: () => void; isLoading: boolean }`; shows position, first 8 characters of the id, and topic; footer button "Show 20 more" while `items.length < total`.
- `PreviewExamCard` props: `{ detail: ContentBankItemDetail; onEdit: () => void }`.

- [ ] **Step 1: Read** the Next.js docs for search params in this version, then build the page inside `AdminShell` (`fillHeight`, `activeNavId="content-bank"`), two columns (list | card), "Exit preview" link back to `/content-bank` keeping the same query.
- [ ] **Step 2: Implement `PreviewQuestionList`** and the selection logic: first item is selected when `id` is absent; selecting writes `id` to the URL.
- [ ] **Step 3: Implement `PreviewExamCard`:** render `MockExamQuestion` read-only for `toExamQuestionView(detail)` with number = position in the list, zoom 0, no flag/answer behaviour (no-op handlers), plus an Edit button. Show the question's status chip above the card.
- [ ] **Step 4: Add the Preview button** to the Content Bank toolbar (next to Export CSV, `id="cb-preview"`).
- [ ] **Step 5: Verify in the browser** (dev servers are running): list loads 20 then 20 more, a multiple-choice, a sub-question (Review Focus 1) and a context question each render like the student side. Then `pnpm --filter admin exec tsc --noEmit` and `pnpm --filter admin lint`.
- [ ] **Step 6: CHANGELOG** `### Admin` line, run `pnpm changelog:check`, commit `[CONTENT-BANK] feat: Add a Preview mode that shows questions like the Mock Exam`.

### Task 3: Edit mode (inline card, settings form, save)

**Files:**

- Create: `_components/PreviewEditCard.tsx`, `_components/PreviewSettingsForm.tsx`, `apps/admin/lib/preview-edit-rules.ts`
- Modify: `preview/page.tsx`, `apps/admin/lib/review-queue-api.ts` (only if the update call isn't exported)

**Interfaces:**

- Consumes: `toEditInput(item: EditableQuestion, status)` (`apps/admin/lib/to-edit-input.ts`), `updatePublishedContentBankItem(id, input)`, the Review queue update call used by `useReviewQueueActions().update`, `buildQuestionChildRows` / `QuestionChildRowsError` from `@topsprep/types`, `fetchSyllabusTaxonomy`.
- Produces: `findEditProblem(input: CreateContentBankItemInput): string | null` in `preview-edit-rules.ts`. It requires a topic id, a non-empty question, then runs `buildQuestionChildRows` and returns the `QuestionChildRowsError` message; no other logic. An empty explanation is allowed only when the question never had one (same rule as `AddQuestionModal`).
- `PreviewEditCard` props: `{ value: CreateContentBankItemInput; onChange: (next: CreateContentBankItemInput) => void }`. It shows, in the exam card's positions: the question text (stem plus one box per sub-question part), the context block (text or image alt/URL), the answer area for the type (MCQ options with a "correct" radio and add/remove; short-answer blanks; model answer box; for diagram/code only the stem and model answer), and the explanation box.
- `PreviewSettingsForm` props: `{ value: CreateContentBankItemInput; taxonomy: SyllabusTaxonomyDomain[]; onChange: (next) => void; typeLocked: boolean }`. Only Domain/Section/Subsection/Topic, Question type and (critical thinking only) Score `{40,60,80,100}` via `CRITICAL_THINKING_SCORE_TIERS`.

- [ ] **Step 1: Read** `buildQuestionChildRows` in `packages/types/src/utils/question-child-rows.util.ts` (its signature and the errors it throws), so `findEditProblem` delegates to it. The admin app has no Vitest, so `findEditProblem` stays logic-free and its behaviour is covered by that function's existing tests plus the browser checks in Step 6.
- [ ] **Step 2: Implement `preview-edit-rules.ts`** as above.
- [ ] **Step 3: Implement `PreviewEditCard` and `PreviewSettingsForm`.** Changing the type resets only the type-specific fields. Reuse the existing UI primitives (`PB_INPUT`, etc.) from `@topsprep/ui`.
- [ ] **Step 4: Wire Edit in `page.tsx`:** pressing Edit seeds a draft with `toEditInput(detail, status)`, shows the card plus settings form side by side, and Save / Cancel buttons. Save is disabled when `findEditProblem` returns text, and that text is shown next to the button (never a silent grey button). Published → `updatePublishedContentBankItem`; draft/under review → Review queue update. Show the server's message on failure and keep the form filled (Review Focus 3 and 4). On success: toast, refresh the detail and the list row, return to View.
- [ ] **Step 5: Unsaved-change guard:** Cancel, selecting another list item, Exit preview and the browser tab closing ask first when the draft differs from the seed (Review Focus 5).
- [ ] **Step 6: Verify in the browser:** edit a published MCQ's option and Score on a critical-thinking item and save; open a draft and edit; try a question with a missing `[Context]` mention and confirm the reason shows; try a type change on an answered question. `pnpm --filter admin exec tsc --noEmit`, `pnpm --filter admin lint`, `pnpm --filter @topsprep/ui exec tsc --noEmit`.
- [ ] **Step 7: Update `docs/CODE-MAP.md`** with the preview route and commit `[CONTENT-BANK] feat: Edit questions inside Preview mode`.

---

## Self-review notes

- Spec coverage: Preview button (T2), left list 20 at a time with current filters (T2), real Mock Exam component read-only (T2), inline edit plus narrow form (T3), existing save routes (T3), no student/DB/API change (constraints), unsaved changes and "say why Save is off" (T3).
- Admin has no Vitest, so only the pure mapper (T1) gets automated tests; T3 relies on delegating to the server's tested validator plus browser checks. If you want automated component tests, add Vitest to `apps/admin` as a separate task first.
- Names used across tasks: `toExamQuestionView`, `findEditProblem`, `PreviewQuestionList`, `PreviewExamCard`, `PreviewEditCard`, `PreviewSettingsForm`, `toEditInput`.
