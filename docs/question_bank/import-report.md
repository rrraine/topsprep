# Pebble Question Bank import report

Run at: 2026-11-09T17:42:50.060Z
Source: docs/question_bank/Pebble_Question_Bank_Partial.xlsx

## Schools

- Created: 0
- Skipped as duplicate of an existing school: 9
  - "Cebu Institute of Technology — University" -> matched existing "Cebu Institute of Technology — University"
  - "University of San Carlos" -> matched existing "University of San Carlos"
  - "University of Cebu" -> matched existing "University of Cebu"
  - "University of San Jose-Recoletos" -> matched existing "University of San Jose-Recoletos"
  - "Cebu Technological University" -> matched existing "Cebu Technological University"
  - "University of Southern Philippines Foundation" -> matched existing "University of Southern Philippines Foundation"
  - "University of the Philippines" -> matched existing "University of the Philippines"
  - "National University Cebu" -> matched existing "National University Cebu"
  - "College of Technological Sciences - Cebu" -> matched existing "College of Technological Sciences - Cebu"

## Context block images

- Copied from docs/question_bank/Question Images/ into apps/student/public/question-images/: 67

## Questions

- Created: 0
- Updated (already imported from a prior run): 1013
- Skipped (missing/unresolvable data): 0
- Imported with incomplete context data (missing image/text, filled with a fallback or dropped): 23
  - placeholder ids: 2, 3, 289, 296, 300, 305, 355, 358, 363, 369, 406, 421, 487, 501, 541, 543, 566, 573, 619, 661, 682, 731, 732

## Pre-Test Questions tab

- Skipped entirely: 258 row(s) present, none imported — this
  tab doesn't map to how `DiagnosticResult` actually works (that's graded against the static
  `pre-assessment.json` file, not the `questions` table), and only 1 of them had any real
  question content anyway (the rest are template rows with just a created/updated date).
