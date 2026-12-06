# Preview edit mode in the Mock Exam layout — design

Status: approved by the developer ("go"), 2026-12-06. Size: small change.

## Intent

Edit mode on `/content-bank/preview` should look like the Mock Exam question screen and be edited in place. Context moves to the Settings column.

## Goals

- Edit card mirrors `MockExamQuestion`: number tile + type/points column, question card, "•••" divider, answer card.
- Question text, MCQ options (①–⑥, round dot marks correct), short-answer blanks, model answer are text boxes in those spots.
- Explanation stays in a small box under the answer card.
- Context (none / text or code / image) moves into `PreviewSettingsForm`, above the syllabus pickers.

## Non-goals / anti-goals

- No change to the shared `MockExamQuestion` or the student exam.
- No live context preview while editing (visible in view mode after save).
- No change to save rules, `findEditProblem`, or API.

## Approaches

1. Editable twin of the exam layout inside `apps/admin` using the exam's classes (chosen — zero risk to the student exam).
2. Add editable slots to `MockExamQuestion` in `packages/ui` (rejected — touches the student-facing exam).

## Left to the builder

Exact spacing/fonts (copy the exam's); sub-question stored form (`///SUBQUESTIONS`, `Question 1:`) stays as plain text with hints.
