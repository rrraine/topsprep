import type {
  MockExamAttempt,
  MockExamProgrammingQuestion,
  MockExamQuestion,
  MockExamRunCase,
  MockExamRunResult,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { API_BASE_URL } from './env';

/**
 * Fixed placeholder question set — there's no real item bank or exam-attempt backend connected
 * yet, so this deliberately covers all four item types with generic content rather than anything
 * dressed up as real TOPCIT material. Swap `fetchMockExamAttempt` for a real
 * `GET /student/practice/mock-exam/:attemptId` call once that endpoint exists; every component
 * downstream only cares about the `MockExamAttempt` shape, not where it came from.
 */
const PLACEHOLDER_QUESTIONS: MockExamQuestion[] = [
  {
    id: 'q1',
    type: 'mcq',
    prompt:
      'Which software development model is best suited for projects with well-defined, stable requirements?',
    options: [
      { id: 'A', text: 'Agile' },
      { id: 'B', text: 'Spiral' },
      { id: 'C', text: 'Waterfall' },
      { id: 'D', text: 'Scrum' },
    ],
  },
  {
    id: 'q2',
    type: 'mcq',
    prompt: 'In relational database design, what does the term "normalization" primarily reduce?',
    options: [
      { id: 'A', text: 'Query response time' },
      { id: 'B', text: 'Data redundancy' },
      { id: 'C', text: 'Number of tables' },
      { id: 'D', text: 'Index size' },
    ],
  },
  {
    id: 'q3',
    type: 'short-answer',
    prompt:
      'Briefly explain the difference between symmetric and asymmetric encryption, and give one practical use case for each.',
  },
  {
    id: 'q4',
    type: 'diagramming',
    prompt:
      'Draw a sequence diagram showing the request flow between a client, an API gateway, and an auth service for a login request.',
  },
  {
    id: 'q5',
    type: 'programming',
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
  },
  {
    id: 'q6',
    type: 'mcq',
    prompt: 'Which HTTP status code indicates a successful request that created a new resource?',
    options: [
      { id: 'A', text: '200 OK' },
      { id: 'B', text: '201 Created' },
      { id: 'C', text: '204 No Content' },
      { id: 'D', text: '302 Found' },
    ],
  },
  {
    id: 'q7',
    type: 'short-answer',
    prompt:
      'Describe one advantage and one tradeoff of using a microservices architecture over a monolith.',
  },
  {
    id: 'q8',
    type: 'programming',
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
  },
];

const PLACEHOLDER_META = {
  title: 'Full Practice Test',
  subtitle: '26th TOPCIT Simulation',
  durationSeconds: 60 * 60,
};

/** In-memory store standing in for a real backend while there's no attempt endpoint — resets on
 *  page reload. Keyed by attempt id so multiple tabs/attempts don't collide within one session. */
const attemptStore = new Map<string, MockExamAttempt>();

function getOrSeedAttempt(attemptId: string): MockExamAttempt {
  const existing = attemptStore.get(attemptId);
  if (existing) return existing;

  const seeded: MockExamAttempt = {
    id: attemptId,
    meta: PLACEHOLDER_META,
    questions: PLACEHOLDER_QUESTIONS,
    answers: {},
    flaggedQuestionIds: [],
  };
  attemptStore.set(attemptId, seeded);
  return seeded;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @description Stub for `GET /student/practice/mock-exam/:attemptId` (not yet implemented on the
 * backend). Resolves a deep-cloned copy of the in-memory placeholder attempt after a short
 * simulated delay, so `useQuery`'s `pending` status is actually visible in the UI.
 */
export async function fetchMockExamAttempt(attemptId: string): Promise<MockExamAttempt> {
  await delay(500);
  return structuredClone(getOrSeedAttempt(attemptId));
}

/**
 * @description Stub for `PUT /student/practice/mock-exam/:attemptId/answers/:questionId` — TODO
 * swap the body for a real `fetch()` once that route exists. Persists into the in-memory store so
 * a refetch (e.g. after Retry) reflects what was already answered.
 */
export async function saveAnswer(
  attemptId: string,
  questionId: string,
  value: string,
): Promise<void> {
  await delay(400);
  const attempt = getOrSeedAttempt(attemptId);
  attempt.answers[questionId] = { value, savedAt: new Date().toISOString() };
}

/**
 * @description Stub for `PUT /student/practice/mock-exam/:attemptId/flags/:questionId` — TODO
 * swap for a real `fetch()` call.
 */
export async function toggleFlag(
  attemptId: string,
  questionId: string,
  flagged: boolean,
): Promise<void> {
  await delay(150);
  const attempt = getOrSeedAttempt(attemptId);
  attempt.flaggedQuestionIds = flagged
    ? [...new Set([...attempt.flaggedQuestionIds, questionId])]
    : attempt.flaggedQuestionIds.filter((id) => id !== questionId);
}

export interface SubmitMockExamResult {
  submittedAt: string;
}

export interface MockExamCompetencyResult {
  area: 'Technology' | 'Business & Strategy' | 'Integration';
  name: string;
  scorePercent: number;
}

export interface MockExamResult {
  attemptId: string;
  title: string;
  submittedAt: string;
  elapsedSeconds: number;
  scorePercent: number;
  readinessLevel: number;
  readinessLabel: string;
  answeredCount: number;
  totalCount: number;
  competencies: MockExamCompetencyResult[];
}

const resultStore = new Map<string, MockExamResult>();

/**
 * @description Stub for `POST /student/practice/mock-exam/:attemptId/submit` — TODO swap for a
 * real `fetch()` call. The demo report is illustrative until the backend scoring and performance
 * report endpoint is available.
 */
export async function submitMockExam(attemptId: string): Promise<SubmitMockExamResult> {
  await delay(800);
  const submittedAt = new Date().toISOString();
  const attempt = getOrSeedAttempt(attemptId);
  const result: MockExamResult = {
    attemptId,
    title: attempt.meta.title,
    submittedAt,
    elapsedSeconds: 52 * 60 + 18,
    scorePercent: 74,
    readinessLevel: 3,
    readinessLabel: 'Developing',
    answeredCount: Object.values(attempt.answers).filter((answer) => answer.value.trim()).length,
    totalCount: attempt.questions.length,
    competencies: [
      { area: 'Technology', name: 'Software Engineering', scorePercent: 82 },
      { area: 'Technology', name: 'Data Management', scorePercent: 64 },
      { area: 'Technology', name: 'Systems & Infrastructure', scorePercent: 77 },
      { area: 'Technology', name: 'Information Security', scorePercent: 61 },
      { area: 'Business & Strategy', name: 'IT Business & Ethics', scorePercent: 71 },
      { area: 'Business & Strategy', name: 'IT Project Management', scorePercent: 68 },
      { area: 'Integration', name: 'Integrated Problem Solving', scorePercent: 79 },
    ],
  };
  resultStore.set(attemptId, result);
  return { submittedAt };
}

/** @description Loads the in-memory demo report created when this attempt was submitted. */
export async function fetchMockExamResult(attemptId: string): Promise<MockExamResult | null> {
  await delay(250);
  const result = resultStore.get(attemptId);
  return result ? structuredClone(result) : null;
}

const RUN_CODE_ENDPOINT = '/student/practice/run-code';

/**
 * @description Runs the current coding answer through the Execution Service (Judge0), reached via
 * `POST /student/practice/run-code` with `context: 'mock-exam'`. The backend redacts the verdict
 * before responding (design rule #5), so what comes back — and all this returns — is a
 * `MockExamRunResult`: compile status plus raw stdout/stderr per case, never pass/fail.
 *
 * The still-mocked part is only the question source: test cases are read from the in-memory
 * placeholder attempt. Once `GET /student/practice/mock-exam/:attemptId` and a real item bank
 * exist, the item id alone will drive this and the client will stop passing test cases at all.
 */
export async function runCode(
  attemptId: string,
  questionId: string,
  language: string,
  sourceCode: string,
): Promise<MockExamRunResult> {
  const question = getOrSeedAttempt(attemptId).questions.find((item) => item.id === questionId);
  if (!question || question.type !== 'programming') {
    throw new Error(`runCode called for a non-programming question: ${questionId}`);
  }
  const { testCases } = question as MockExamProgrammingQuestion;

  const response = await fetch(`${API_BASE_URL}${RUN_CODE_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({
      language,
      sourceCode,
      testCases: testCases.map((testCase) => ({
        stdin: testCase.stdin,
        expectedOutput: testCase.expectedOutput,
        name: testCase.name,
      })),
      context: 'mock-exam',
    }),
  });

  if (!response.ok) {
    throw new Error(`Run failed: ${response.status}`);
  }

  return normalizeRunResult(await response.json());
}

/** Narrows the run-code response to a `MockExamRunResult`, defaulting anything missing so the
 *  caller never has to shape-check. Any verdict field the backend might send is ignored here. */
function normalizeRunResult(raw: unknown): MockExamRunResult {
  const body = (raw ?? {}) as Partial<MockExamRunResult>;
  const cases: MockExamRunCase[] = Array.isArray(body.cases)
    ? body.cases.map((runCase) => ({
        name: typeof runCase?.name === 'string' ? runCase.name : undefined,
        stdout: typeof runCase?.stdout === 'string' ? runCase.stdout : '',
        stderr: typeof runCase?.stderr === 'string' ? runCase.stderr : '',
        timeSeconds: typeof runCase?.timeSeconds === 'number' ? runCase.timeSeconds : null,
      }))
    : [];
  return {
    ran: body.ran === true,
    queued: body.queued === true,
    compileOutput: typeof body.compileOutput === 'string' ? body.compileOutput : null,
    cases,
  };
}

/**
 * @description Records the coding answer as the student's final submission for that item. Inside
 * a Mock Exam this is purely a save — no grading feedback is returned or shown during the
 * attempt (design rule #5); scoring happens server-side after the exam is submitted. Currently
 * persists to the in-memory attempt via `saveAnswer`; swap for the real submit route once it
 * exists.
 */
export async function submitCode(
  attemptId: string,
  questionId: string,
  language: string,
  sourceCode: string,
): Promise<void> {
  void attemptId;
  void language;
  await saveAnswer(attemptId, questionId, sourceCode);
}
