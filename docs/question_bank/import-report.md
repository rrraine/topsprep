# Pebble Question Bank import report

Run at: 2026-11-10T20:17:57.730Z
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

- Copied from docs/question_bank/Question Images/ into apps/student/public/question-images/: 120

## Questions

- Created: 565
- Updated (already imported from a prior run): 1013
- Skipped (missing/unresolvable data): 0
- Imported with incomplete context data (missing image/text, filled with a fallback or dropped): 23
  - placeholder ids: 2, 3, 1028, 1061, 1172, 1251, 1326, 1329, 1364, 1365, 1368, 1376, 1379, 1385, 1431, 1446, 1505, 1521, 1524, 1541, 1545, 1547, 1553

## Pre-Test Questions tab

- Skipped entirely: 258 row(s) present, none imported — this
  tab doesn't map to how `DiagnosticResult` actually works (that's graded against the static
  `pre-assessment.json` file, not the `questions` table), and only 1 of them had any real
  question content anyway (the rest are template rows with just a created/updated date).
