# Content Bank preview mode: design

Status: waiting for approval. Nothing is built yet.

## Intent

An admin wants to see each Content Bank question the way a student sees it in the Mock Exam, so
layout problems (a broken context box, a badly split sub-question, crowded options) can be spotted
and fixed. From that same view they can edit the question's wording and answers.

## Goals

- A **Preview** button on the Content Bank page opens a full-page preview mode.
- Left panel: the questions in order (position, short id, topic), 20 at a time with a "Show 20
  more" button. It uses the Content Bank's current search, filters and sort.
- Centre: the selected question drawn with the real Mock Exam question component, read-only.
- **Edit** button: the question text, options, answers (and model answer/explanation where the
  type has one) become editable in place. A narrow form on the right shows only Syllabus
  (Domain/Section/Subsection/Topic), Question type and Score.
- Save uses the routes that already exist: `PUT /admin/content-bank/items/:id` for published
  questions, `PUT /admin/review-queue/:id` for drafts and questions under review.

## Non-goals

- No change to what students see, and no change to the student app or the Mock Exam component.
- Preview shows no student answers, grades or timers; it is a layout check, not a simulated attempt.
- No new database fields, no new API routes.
- The Add Question form and the Review queue stay as they are.

## Constraints

- Design rules still hold: the preview never changes a question's status, and a draft's edit
  keeps the "someone else approves it" rule (the Review queue route enforces it).
- Next.js is a newer version; check `node_modules/next/dist/docs/` before writing Next-specific code.

## Approaches considered

1. Add an edit mode inside the shared Mock Exam question component. One renderer, but it changes
   student-facing code and risks Mock Exam regressions.
2. **Chosen:** use the Mock Exam component unchanged for View. For Edit, an admin-side card in
   the same positions with text boxes. Student code is untouched. The edit view may drift slightly
   from the real layout, but View stays exact.

## Design

- New admin route `/content-bank/preview` (opened from the Content Bank toolbar; it carries the
  current search/filters/sort in the URL, and the selected question id).
- `toExamQuestionView(detail)` (admin-side, pure, unit-tested) converts `ContentBankItemDetail`
  into the Mock Exam's question shape: multiple choice becomes `mcq`; short answer, descriptive
  and critical thinking become `short-answer` (with `requiredCount` / `subQuestionCount`
  worked out from the stored text); practical questions become `diagram` or `code`.
- Left list reuses `useContentBankItems` (20 per page); the centre loads the full detail with
  `fetchContentBankItem`.
- Edit state is a draft of `CreateContentBankItemInput` seeded by the existing `toEditInput`.
  Cancel discards it. Save validates with the same rules as the Add Question form, then calls the
  existing update route for the question's status and refreshes the preview.
- The right-hand form reuses the form's syllabus picker, type picker and score picker. Changing
  the type swaps which inline editor is shown (the existing guard still blocks a type change on an
  answered published question).

## Left to the builder

- Exact visual styling of the editable card (should sit in the same positions as the exam card).
- Whether the preview opens as a page or a full-screen modal (my call: a page, so the browser
  Back button and links work).
- Keyboard shortcuts for moving between questions.

## Open risks

- Some existing questions fail the form's rules (for example, a context block that the text never
  mentions). Those can be previewed but not saved until fixed; the editor must say why.
- Diagram and code questions render their canvas or editor; in Edit the stem and model answer are
  editable, but the practical settings stay in the existing form.
