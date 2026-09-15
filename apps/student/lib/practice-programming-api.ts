import type { PracticeProgrammingQuestion, PracticeSelfAssessment } from '@topsprep/types';

/**
 * Fixed placeholder question set — there's no real item bank or practice-session backend
 * connected yet. Every item is deliberately generic (never real TOPCIT content, per the project's
 * non-negotiable rule). Exported so the combined-type Zen demo
 * (`lib/practice-zen-api.ts`) can interleave these with the other types' placeholder sets instead
 * of duplicating question content.
 */
export const PROGRAMMING_PLACEHOLDER_QUESTIONS: PracticeProgrammingQuestion[] = [
  {
    id: 'pg1',
    type: 'programming',
    topic: 'Algorithms & Complexity',
    isNewTopic: false,
    isTeacherReviewed: true,
    prompt:
      'Write a function `solution(n)` that returns the nth Fibonacci number. The sequence starts: F(0) = 0, F(1) = 1, F(n) = F(n-1) + F(n-2). Your solution should handle n from 0 to 30. Aim for O(n) time complexity.',
    constraints: ['0 ≤ n ≤ 30', 'Return type: integer (long)', 'Time limit: 2 seconds'],
    languages: ['python', 'java', 'cpp'],
    starterCodeByLanguage: {
      python:
        'def solution(n):\n    # Write your solution here\n    # F(0) = 0, F(1) = 1, F(n) = F(n-1) + F(n-2)\n    pass\n',
      java: 'class Solution {\n    static long solution(int n) {\n        // Write your solution here\n        return 0;\n    }\n}\n',
      cpp: 'long long solution(int n) {\n    // Write your solution here\n    return 0;\n}\n',
    },
    testCases: [
      { name: 'Case 1', stdin: 'n=0', expectedOutput: '0' },
      { name: 'Case 2', stdin: 'n=1', expectedOutput: '1' },
      { name: 'Case 3', stdin: 'n=7', expectedOutput: '13' },
      { name: 'Case 4', stdin: 'n=10', expectedOutput: '55' },
      { name: 'Case 5', stdin: 'n=15', expectedOutput: '610' },
    ],
    rationale:
      'An iterative approach (O(n) time, O(1) space) is preferred over naive recursion (O(2ⁿ)). Memoization (top-down DP) also achieves O(n) time but uses O(n) space. For very large n, matrix exponentiation achieves O(log n) time.',
    reviewer: {
      name: 'Prof. Marco Delos Santos',
      subtitle: 'Faculty, Software Engineering',
      initials: 'PM',
    },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
  },
  {
    id: 'pg2',
    type: 'programming',
    topic: 'M2 Data Mgmt',
    isNewTopic: true,
    isTeacherReviewed: false,
    prompt:
      'Write a function `isPalindrome(s)` that returns whether a given string reads the same forwards and backwards, ignoring case and non-alphanumeric characters.',
    constraints: ['1 ≤ len(s) ≤ 1000', 'Return type: boolean', 'Time limit: 1 second'],
    languages: ['python', 'java'],
    starterCodeByLanguage: {
      python: 'def is_palindrome(s):\n    # Write your solution here\n    pass\n',
      java: 'class Solution {\n    static boolean isPalindrome(String s) {\n        // Write your solution here\n        return false;\n    }\n}\n',
    },
    testCases: [
      { name: 'Case 1', stdin: '"A man, a plan, a canal: Panama"', expectedOutput: 'true' },
      { name: 'Case 2', stdin: '"race a car"', expectedOutput: 'false' },
    ],
    rationale:
      'A two-pointer scan (one from each end, skipping non-alphanumeric characters and comparing case-insensitively) solves this in O(n) time and O(1) extra space, without needing to build a cleaned copy of the string first.',
    reviewer: null,
    referenceLessonUrl: null,
  },
  {
    id: 'pg3',
    type: 'programming',
    topic: 'M1 Software Dev',
    isNewTopic: false,
    isTeacherReviewed: true,
    prompt:
      'Write a function `isValid(s)` that checks whether a string of brackets `()[]{}` is validly matched and nested.',
    constraints: ['1 ≤ len(s) ≤ 10^4', 'Return type: boolean', 'Time limit: 1 second'],
    languages: ['python', 'java', 'cpp'],
    starterCodeByLanguage: {
      python: 'def is_valid(s):\n    # Write your solution here\n    pass\n',
      java: 'class Solution {\n    static boolean isValid(String s) {\n        // Write your solution here\n        return false;\n    }\n}\n',
      cpp: 'bool isValid(string s) {\n    // Write your solution here\n    return false;\n}\n',
    },
    testCases: [
      { name: 'Case 1', stdin: '"()[]{}"', expectedOutput: 'true' },
      { name: 'Case 2', stdin: '"(]"', expectedOutput: 'false' },
      { name: 'Case 3', stdin: '"([)]"', expectedOutput: 'false' },
    ],
    rationale:
      'A stack is the natural fit: push opening brackets, and on a closing bracket, check it matches the top of the stack before popping. A string is valid only if the stack is empty at the end — this handles nesting correctly, unlike a simple counter.',
    reviewer: {
      name: 'Prof. Marco Delos Santos',
      subtitle: 'Faculty, Software Engineering',
      initials: 'PM',
    },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
  },
];

const PLACEHOLDER_SESSION_META = {
  sessionTitle: 'Network Security Basics',
  modeLabel: 'Zen Mode',
  sessionNumber: 1,
};

export interface PracticeProgrammingSession {
  sessionTitle: string;
  modeLabel: string;
  sessionNumber: number;
  questions: PracticeProgrammingQuestion[];
  /** Keyed by question id — value is the current source code draft. Absent entries are
   *  unanswered (no code saved yet beyond the starter). */
  answers: Record<string, { value: string; savedAt: string | null }>;
  /** Keyed by question id — absent entries have no private notes yet. */
  notes: Record<string, { value: string; savedAt: string | null }>;
  flaggedQuestionIds: string[];
  /** Keyed by question id — absent entries have no self-rating yet. */
  selfAssessments: Record<string, PracticeSelfAssessment>;
}

/** In-memory store standing in for a real backend while there's no practice-session endpoint —
 *  resets on page reload. Keyed by session id so multiple tabs/sessions don't collide. */
const sessionStore = new Map<string, PracticeProgrammingSession>();

function getOrSeedSession(sessionId: string): PracticeProgrammingSession {
  const existing = sessionStore.get(sessionId);
  if (existing) return existing;

  const seeded: PracticeProgrammingSession = {
    ...PLACEHOLDER_SESSION_META,
    questions: PROGRAMMING_PLACEHOLDER_QUESTIONS,
    answers: {},
    notes: {},
    flaggedQuestionIds: [],
    selfAssessments: {},
  };
  sessionStore.set(sessionId, seeded);
  return seeded;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @description Stub for `GET /student/practice/programming-sessions/:sessionId` (not yet
 * implemented — the real endpoint would be driven by `progress-sync/`'s adaptive item routing for
 * Zen Mode, or the Study Roadmap's topic scoping for Study Area). Resolves a deep-cloned copy of
 * the in-memory placeholder session after a short simulated delay, so `useQuery`'s `pending`
 * status is actually visible in the UI.
 */
export async function fetchPracticeProgrammingSession(
  sessionId: string,
): Promise<PracticeProgrammingSession> {
  await delay(500);
  return structuredClone(getOrSeedSession(sessionId));
}

/** @description Stub for `PUT /student/practice/programming-sessions/:sessionId/answers/:questionId`
 *  — TODO swap for a real `fetch()` once that route exists. */
export async function saveCode(
  sessionId: string,
  questionId: string,
  value: string,
): Promise<void> {
  await delay(400);
  const session = getOrSeedSession(sessionId);
  session.answers[questionId] = { value, savedAt: new Date().toISOString() };
}

/** @description Stub for `PUT /student/practice/programming-sessions/:sessionId/notes/:questionId`
 *  — TODO swap for a real `fetch()` once that route exists. */
export async function saveNotes(
  sessionId: string,
  questionId: string,
  value: string,
): Promise<void> {
  await delay(400);
  const session = getOrSeedSession(sessionId);
  session.notes[questionId] = { value, savedAt: new Date().toISOString() };
}

/** @description Stub for `PUT /student/practice/programming-sessions/:sessionId/flags/:questionId`
 *  — TODO swap for a real `fetch()` call. */
export async function toggleFlag(
  sessionId: string,
  questionId: string,
  flagged: boolean,
): Promise<void> {
  await delay(150);
  const session = getOrSeedSession(sessionId);
  session.flaggedQuestionIds = flagged
    ? [...new Set([...session.flaggedQuestionIds, questionId])]
    : session.flaggedQuestionIds.filter((id) => id !== questionId);
}

/** @description Stub for
 *  `PUT /student/practice/programming-sessions/:sessionId/self-assessment/:questionId` — TODO
 *  swap for a real `fetch()` call. A student's own self-rating, never compared across students
 *  (design rule #1) and distinct from the server-computed mastery estimate. */
export async function setSelfAssessment(
  sessionId: string,
  questionId: string,
  value: PracticeSelfAssessment,
): Promise<void> {
  await delay(150);
  const session = getOrSeedSession(sessionId);
  session.selfAssessments[questionId] = value;
}

/**
 * @description Stub for the Execution Service's scratch-run call (`execution/`, Judge0-backed) —
 * TODO wire to the real endpoint once `execution/` is reachable from the Student API. Unlike Mock
 * Exam, Practice/Zen isn't required to withhold results once this is wired (design rule #5 is
 * Mock-Exam-only) — but none of the three Programming Figma frames mock up a results list, so
 * this stub still doesn't return one; see `<CodeExecutionPanelSlot />`'s Output tab.
 */
export async function runCode(
  sessionId: string,
  questionId: string,
  language: string,
  sourceCode: string,
): Promise<void> {
  void sessionId;
  void questionId;
  void language;
  void sourceCode;
  await delay(700);
}

/** @description Stub for a coding item's final scored submission (distinct from `runCode`'s
 *  scratch run) — TODO wire to the real endpoint alongside `runCode`. */
export async function submitCode(
  sessionId: string,
  questionId: string,
  language: string,
  sourceCode: string,
): Promise<void> {
  void language;
  await saveCode(sessionId, questionId, sourceCode);
}
