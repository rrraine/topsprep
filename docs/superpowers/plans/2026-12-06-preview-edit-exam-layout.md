# Preview edit in Mock Exam layout — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Edit mode on the Content Bank Preview page looks like the Mock Exam question screen and edits in place; Context moves to Settings.

**Architecture:** Rewrite `PreviewEditCard` as an editable twin of `MockExamQuestion` (same classes: number tile, question card, "•••" divider, answer card). Move the Context controls into `PreviewSettingsForm`. No change to `packages/ui` or the API.

**Tech Stack:** Next.js (apps/admin), React, `@topsprep/ui` tokens (`PB_INPUT`, `PB_TEXTAREA`, `PbSelect`).

**Spec:** `docs/superpowers/specs/2026-12-06-preview-edit-exam-layout-design.md`

## Global Constraints

- Do not touch `packages/ui` exam components or student app.
- Save rules unchanged (`findEditProblem`, `PreviewEditCard`'s props `value`/`onChange` unchanged).
- No `console.log`; explicit return types; JSDoc on non-trivial components.
- Commit format: `[CONTENT-BANK] feat: Sentence case description`.

## Review Focus

- Switching context kind none→text→image keeps/clears values without crashing.
- MCQ: editing or removing the correct option keeps `correctAnswer` consistent (existing behavior preserved).
- Practical (diagram/code) questions: model-answer box hidden/hinted as before.
- Long question text: card scrolls, doesn't overflow the page.

---

### Task 1: Move Context controls into Settings

**Files:**

- Modify: `apps/admin/app/content-bank/preview/_components/PreviewSettingsForm.tsx`
- Modify: `apps/admin/app/content-bank/preview/_components/PreviewEditCard.tsx` (remove Context block, `CONTEXT_KIND_OPTIONS`, `setContextKind`)

**Interfaces:**

- Produces: `PreviewSettingsForm` renders a "Context" section (kind select: none / text or code / image; text area for text; path + description inputs for image) above "Domain", using the same `onChange(next: CreateContentBankItemInput)` and the same `value.context` shapes (`PracticeItemContext`) as today.

- [ ] **Step 1:** In `PreviewSettingsForm`, add the Context section, moving the logic verbatim from `PreviewEditCard` (kind select, `Refer to it in the question as [Context].` hint, text area, image inputs).
- [ ] **Step 2:** Delete the Context block and its helpers from `PreviewEditCard`.
- [ ] **Step 3:** Run `pnpm --filter admin typecheck` — expected: no errors.
- [ ] **Step 4:** Commit `[CONTENT-BANK] feat: Move question context into the Preview settings`.

### Task 2: Mock Exam layout for the edit card

**Files:**

- Modify: `apps/admin/app/content-bank/preview/_components/PreviewEditCard.tsx`
- Modify: `apps/admin/app/content-bank/preview/page.tsx` (pass `number` and `typeLabel` source to the card)

**Interfaces:**

- Produces: `PreviewEditCardProps` gains `number: number` (1-based position, same value `PreviewExamCard` gets). `value`/`onChange` unchanged.

- [ ] **Step 1:** Rebuild the card's outer structure to match `MockExamQuestionPanels.tsx` lines ~262–330: question `<section>` with grid `grid-cols-[76px_minmax(0,1fr)]`, 56px number tile, type label (`QUESTION_TYPE_LABEL[value.type]`), then the "•••" divider, then the answer `<section>` (same border/radius/padding classes). Question text is a borderless-looking auto-growing textarea at the exam's question font size.
- [ ] **Step 2:** Answer card: MCQ options rendered like exam options (`OPTION_MARKS` ①–⑥, round dot selects the correct one, text box per option, Remove, "Add an option" up to 6 / min 2); short answer blanks as text boxes with Add/Remove (min 1); model answer textarea for description / critical-thinking (hint text unchanged, hidden-hint behavior for practical kept).
- [ ] **Step 3:** Explanation textarea in a small card under the answer card, label "Explanation (shown to students after answering)".
- [ ] **Step 4:** In `page.tsx` pass `number={Math.max(position, 0) + 1}`.
- [ ] **Step 5:** Run `pnpm --filter admin typecheck` and `pnpm --filter admin lint` — expected: clean.
- [ ] **Step 6:** Verify in the running admin app (`/content-bank/preview`, press Edit on an MCQ, a short-answer, and a descriptive question): layout matches view mode, edits save, Context appears in Settings.
- [ ] **Step 7:** Commit `[CONTENT-BANK] feat: Edit Preview questions in the Mock Exam layout`.

### Task 3: Docs

- [ ] **Step 1:** Add a line to `CHANGELOG.md` under `## [Unreleased]` → `Admin` (plain language, with `(PR #N)` as the team does) only if the existing Preview entry doesn't already cover editing; adjust `docs/CODE-MAP.md` Preview line if it describes the edit card.
- [ ] **Step 2:** Run `pnpm changelog:check` — expected: pass. Commit `[DOCS] docs: Note the Preview edit layout`.
