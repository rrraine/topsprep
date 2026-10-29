// MOCK: the Diagnostic (Pre-Assessment) has no real question-bank/grading backend yet — it's a
// fixed mock set, same as before this rewrite (see `packages/ui/src/constants/pre-assessment.
// constant.ts`, the previous source of this content). Reshaped into `PracticeMcqQuestion` so the
// Diagnostic can run on the real shared Zen template (`McqPractice`) instead of its own one-off
// quiz UI — `correctOptionId`/`explanation`/`wrongOptionReasons` are intentionally empty since the
// Diagnostic never reveals feedback (SCREEN_SPECS.md §S7b: "no instant feedback, no Check button").

import type { PracticeMcqQuestion } from '@topsprep/types';

const CATEGORY_TOPIC: Record<string, string> = {
  'Software Development': 'M1 · Software Development',
  'Data Management': 'M2 · Data Management',
  'Systems Architecture & Information Security': 'M3 · Systems Architecture & Information Security',
  'IT Business': 'M4 · IT Business',
};

function question(
  id: string,
  category: string,
  prompt: string,
  options: Array<{ id: string; text: string }>,
  exampleCode: string | null = null,
): PracticeMcqQuestion {
  return {
    id,
    type: 'mcq',
    topic: CATEGORY_TOPIC[category] ?? category,
    isNewTopic: false,
    isTeacherReviewed: false,
    reviewer: null,
    referenceLessonUrl: null,
    exampleCode,
    prompt,
    options,
    correctOptionId: '',
    explanation: '',
    wrongOptionReasons: {},
  };
}

// The circled-letter markers (Ⓐ Ⓑ Ⓒ Ⓓ) are literal Unicode characters embedded in the code
// string itself (`screenshots/12-diagnostic-question.jpg`) — no special rendering is needed
// beyond a monospace `<pre>` block, see `ExampleCodeBlock`.
const EXAMPLE_COMPILE_ERROR_CODE = `class Example1 {
    public static void main(String[] args) {    // Ⓐ
        int arrNum = { 1, 2, 3, 4, 5, 6 };       // Ⓑ
        for (int i = 0; i < arrNum.length; i++) { // Ⓒ
            arrNum[i] *= 10;                      // Ⓓ
            System.out.println(arrNum[i]);
        }
    }
}`;

export const MOCK_DIAGNOSTIC_QUESTIONS: PracticeMcqQuestion[] = [
  question(
    'q1',
    'Software Development',
    'The [Example] should multiply every value in the array by 10 and print it in Java. Which marked line causes a compile error?',
    [
      { id: 'a', text: 'Line Ⓐ' },
      { id: 'b', text: 'Line Ⓑ' },
      { id: 'c', text: 'Line Ⓒ' },
      { id: 'd', text: 'Line Ⓓ' },
    ],
    EXAMPLE_COMPILE_ERROR_CODE,
  ),
  question(
    'q2',
    'Software Development',
    'What is the time complexity of searching for an element in a balanced binary search tree?',
    [
      { id: 'a', text: 'O(1)' },
      { id: 'b', text: 'O(n)' },
      { id: 'c', text: 'O(log n)' },
      { id: 'd', text: 'O(n log n)' },
    ],
  ),
  question(
    'q3',
    'Software Development',
    "In version control, what does creating a 'branch' primarily allow a developer to do?",
    [
      { id: 'a', text: 'Permanently delete previous commit history' },
      { id: 'b', text: 'Work on changes in isolation from the main codebase' },
      { id: 'c', text: 'Automatically deploy code to production' },
      { id: 'd', text: 'Merge two unrelated repositories into one' },
    ],
  ),
  question(
    'q4',
    'Data Management',
    'Which SQL join returns only the rows that have matching values in both tables?',
    [
      { id: 'a', text: 'LEFT JOIN' },
      { id: 'b', text: 'RIGHT JOIN' },
      { id: 'c', text: 'INNER JOIN' },
      { id: 'd', text: 'FULL OUTER JOIN' },
    ],
  ),
  question('q5', 'Data Management', 'What is the main goal of normalizing a relational database?', [
    { id: 'a', text: 'To increase data redundancy for faster reads' },
    { id: 'b', text: 'To reduce data redundancy and improve data integrity' },
    { id: 'c', text: 'To remove all foreign key constraints' },
    { id: 'd', text: 'To merge all tables into a single flat table' },
  ]),
  question(
    'q6',
    'Systems Architecture & Information Security',
    'Which ITIL process is responsible for tracking and recording configuration items (CIs)?',
    [
      { id: 'a', text: 'Change Management' },
      { id: 'b', text: 'Incident Management' },
      { id: 'c', text: 'Configuration Management' },
      { id: 'd', text: 'Release Management' },
    ],
  ),
  question(
    'q7',
    'Systems Architecture & Information Security',
    'Which of the following best describes the principle of "least privilege" in information security?',
    [
      { id: 'a', text: 'Granting every user administrator access by default' },
      { id: 'b', text: 'Giving users only the access rights needed to perform their job' },
      { id: 'c', text: 'Disabling all user accounts after business hours' },
      { id: 'd', text: 'Encrypting all traffic regardless of sensitivity' },
    ],
  ),
  question(
    'q8',
    'Systems Architecture & Information Security',
    'At which layer of the OSI model do routers primarily operate?',
    [
      { id: 'a', text: 'Layer 1 — Physical' },
      { id: 'b', text: 'Layer 2 — Data Link' },
      { id: 'c', text: 'Layer 3 — Network' },
      { id: 'd', text: 'Layer 7 — Application' },
    ],
  ),
  question(
    'q9',
    'IT Business',
    'In Agile project management, what is the primary purpose of a daily stand-up meeting?',
    [
      { id: 'a', text: 'To formally evaluate individual employee performance' },
      { id: 'b', text: 'To synchronize the team on progress, plans, and blockers' },
      { id: 'c', text: 'To finalize the project budget for the sprint' },
      { id: 'd', text: 'To present the product to external stakeholders' },
    ],
  ),
  question(
    'q10',
    'IT Business',
    'Which SDLC phase focuses on identifying and documenting what the system should do?',
    [
      { id: 'a', text: 'Requirements Analysis' },
      { id: 'b', text: 'Deployment' },
      { id: 'c', text: 'Maintenance' },
      { id: 'd', text: 'Unit Testing' },
    ],
  ),
];
