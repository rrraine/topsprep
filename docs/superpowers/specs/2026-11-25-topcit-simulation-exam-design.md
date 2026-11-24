# TOPCIT Simulation Exam — design

Date: 2026-11-25 · Status: **draft, awaiting approval** · Branch base: `feat/gianna/uml-playground`

This document describes the feature only. It contains none of the exam's question text: that
material is real TOPCIT content (CLAUDE.md rule 2 exception, `CLOSED_DECISIONS.md` BACKEND
2026-11-24) and is never committed. Source files live in `docs/` and are git-ignored.

## Intent

Students get a **fixed practice paper** written in TOPCIT's own style, so they can see what a
real TOPCIT sitting looks like before the exam. It is a new card on the Review page, next to
the Mock Exam and Practical Playground cards.

## Decided by the developer

- Fixed paper: every student gets the same questions in the same order.
- Source: the TOPCIT Simulation Exam question set in `docs/` (20 questions, 510 raw points).
- Score shown as **raw points out of the paper total** (and a percentage). No TOPCIT level and
  no `readinessEstimate` (a 510-point paper cannot honestly be scaled to the 1000-point scale).
- **No time limit.**
- The AI drafts the answer key; the developer reviews it in chat before anything goes live.

## My calls (change any of these)

1. **Name:** "TOPCIT Simulation Exam", not "Official …". The paper is a practice set; the word
   "official" would imply it is the real exam, which the project's wording rules avoid.
2. **Exam conditions without a timer:** answer all questions, then submit; no answer key,
   explanations or correctness shown until submission (same as Mock Exam rule 5). Answers
   autosave and the attempt can be resumed. Unlimited retakes; one open attempt at a time.
3. **Question types:** MCQ / short answer / descriptive / critical-thinking with
   sub-questions as the content bank already models them. Q19 mixes three kinds of task, and
   a question may not mix types, so it becomes three linked questions (activity diagram,
   ERD, SQL). The two diagram parts use the Practical Playground canvas (`ACTIVITY`, `ERD`);
   code/pseudo-code/SQL answers stay as text answers (the code kinds do not cover pseudo-code
   or SQL).
4. **Kept out of every other pool.** Simulation questions are marked so Zen, targeted
   practice, the adaptive Mock Exam, Practical Playground, the Knowledge Map/mastery updates
   and the original-authored bank never serve them. Simulation attempts are excluded from
   Mock Exam history, benchmark and mastery so they cannot skew either.
5. **Reuse the Mock Exam engine** (attempt, autosave, grading, per-item results, report) with a
   fixed item list instead of assembling a random paper; only the paper source, the missing
   timer and the scoring display differ.
6. **Figures** (three images supplied) are attached to the questions as image context blocks;
   they are git-ignored like the text.

## Schema (needs the developer's explicit confirmation before it is written)

- New table `simulation_exams` (id, name) and `simulation_exam_items` (examId, questionId,
  position, points) holding the fixed paper.
- New nullable `questions.simulation_exam_id` FK marking a question as simulation-only.
- Pool reads add `simulation_exam_id IS NULL` through the central `PUBLISHED_QUESTION_FILTER`;
  the simulation engine reads with its own filter.
- Possibly a nullable `simulation_exam_id` on the mock-exam attempt rows (to be settled in
  the plan after reading the attempt model).

## Content and review

- Questions are imported from an ignored local file (`packages/db/seed-data/private/`) as
  drafts, never from committed data, using the existing import script extended for this set.
- Answer key: drafted by the AI, posted in chat in batches, **approved by the developer in
  chat**. How that approval is recorded (instead of the review queue's second-admin step) is
  settled before release and logged in `CLOSED_DECISIONS.md`.

## Open items

- **Q18** (customer system backup, 60 points): the supplied image is a copy of the Q3
  Person/Beverage class diagram, and the status/interview text the question refers to is
  absent. It cannot be answered as given. Excluded until the real text is supplied.
- **Q20 sub-question 2** says "Functional requirement"; the paper has none. It is read as the
  Performance requirement.
- Q4's figure (supplied) disagrees with the garbled text in the file; the figure wins.

## Out of scope

Timer, TOPCIT level estimate, leaderboard/percentile, offline use, any other real item.
