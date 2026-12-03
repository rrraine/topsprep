import type {
  CodeTestCase,
  MockExamAttempt,
  MockExamEligibility,
  MockExamHistoryOverview,
  MockExamResult,
  MockExamRunCase,
  MockExamRunResult,
  StartMockExamResult,
  SubmitMockExamResult,
} from '@topsprep/types';
import { readApiErrorMessage } from '@topsprep/ui/api-error';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  MOCK_EXAM_ATTEMPTS_ENDPOINT,
  MOCK_EXAM_ELIGIBILITY_ENDPOINT,
  MOCK_EXAM_HISTORY_ENDPOINT,
  RUN_CODE_ENDPOINT,
} from '../app/constants/practice.constant';
import { API_BASE_URL } from './env';
import {
  MockExamClosedError,
  MockExamRequestError,
  SAVE_ANSWER_TIMEOUT_MS,
  isPermanentSaveError,
} from './mock-exam-errors';

export type {
  MockExamBiggestGainTopic,
  MockExamCompetencyResult,
  MockExamHistoryEntry,
  MockExamHistoryOverview,
  MockExamResult,
  MockExamScoreCard,
  SubmitMockExamResult,
} from '@topsprep/types';

/** All-empty history — shown while loading never happens here (the page handles pending/error
 *  states itself), but kept as the one safe fallback if a future caller needs it. */
export const EMPTY_MOCK_EXAM_HISTORY: MockExamHistoryOverview = {
  history: [],
  latest: null,
  biggestGainTopic: null,
  bySectionChange: {},
  roughPracticeProgress: 0,
};

export { MockExamClosedError, MockExamRequestError, SAVE_ANSWER_TIMEOUT_MS, isPermanentSaveError };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await authorizedFetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...authHeader(), ...(init.headers ?? {}) },
  });
  if (response.status === 409) {
    throw new MockExamClosedError(await readApiErrorMessage(response, 'This Mock Exam is closed'));
  }
  if (!response.ok) {
    throw new MockExamRequestError(
      await readApiErrorMessage(response, (res) => `Request failed: ${res.status}`),
      response.status,
    );
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const attemptPath = (attemptId: string): string => `${MOCK_EXAM_ATTEMPTS_ENDPOINT}/${attemptId}`;

/** @description Whether a Mock Exam can start now (or there's an open attempt to resume), plus
 *  the official structure the confirmation dialog shows. */
export function fetchMockExamEligibility(): Promise<MockExamEligibility> {
  return request(MOCK_EXAM_ELIGIBILITY_ENDPOINT);
}

/**
 * @description Starts this week's attempt (or returns the open one). Only call after the student
 * confirmed — the server refuses a start without `confirmed: true`.
 */
export function startMockExam(): Promise<StartMockExamResult> {
  return request(MOCK_EXAM_ATTEMPTS_ENDPOINT, {
    method: 'POST',
    body: JSON.stringify({ confirmed: true }),
  });
}

/** @description The open attempt: questions (no answer keys), saved answers, flags, time left.
 *  Throws `MockExamClosedError` once it has been submitted. */
export function fetchMockExamAttempt(attemptId: string): Promise<MockExamAttempt> {
  return request(attemptPath(attemptId));
}

/** @description Autosaves one answer. The response carries nothing about correctness — feedback
 *  only exists after submission (design rule #5). `language` is for coding items. */
export function saveAnswer(
  attemptId: string,
  questionId: string,
  value: string,
  language?: string,
): Promise<void> {
  return request(`${attemptPath(attemptId)}/answers/${questionId}`, {
    method: 'PUT',
    body: JSON.stringify({ value, ...(language ? { language } : {}) }),
    signal: AbortSignal.timeout(SAVE_ANSWER_TIMEOUT_MS),
  });
}

export function toggleFlag(attemptId: string, questionId: string, flagged: boolean): Promise<void> {
  return request(`${attemptPath(attemptId)}/flags/${questionId}`, {
    method: 'PUT',
    body: JSON.stringify({ flagged }),
  });
}

/** @description Submits the attempt for grading — can take a while (AI and Judge0 grading). */
export function submitMockExam(
  attemptId: string,
  unsavedAnswers: readonly UnsavedAnswer[] = [],
): Promise<SubmitMockExamResult> {
  return request(`${attemptPath(attemptId)}/submit`, {
    method: 'POST',
    body: JSON.stringify(unsavedAnswers.length > 0 ? { answers: unsavedAnswers } : {}),
  });
}

/** An answer the browser could not save, sent along with the submit so it is still graded. */
export interface UnsavedAnswer {
  readonly questionId: string;
  readonly value: string;
  readonly language?: string;
}

/** @description The student's own Mock Exam history (Progress page): every submitted attempt
 *  newest first, the latest attempt's score-card headline, the biggest-gain topic, and each
 *  Knowledge Map section's mastery change since the previous attempt. */
export function fetchMockExamHistory(signal?: AbortSignal): Promise<MockExamHistoryOverview> {
  return request(MOCK_EXAM_HISTORY_ENDPOINT, { signal });
}

/** @description The submitted attempt's report, or `null` if it has none yet. */
export async function fetchMockExamResult(attemptId: string): Promise<MockExamResult | null> {
  try {
    return await request<MockExamResult>(`${attemptPath(attemptId)}/result`);
  } catch (error) {
    if (error instanceof Error && /not found|No result/i.test(error.message)) return null;
    throw error;
  }
}

/**
 * @description Runs the current coding answer against the item's sample test cases through the
 * Execution Service (Judge0) with `context: 'mock-exam'`. The backend redacts the verdict before
 * responding (design rule #5), so this only ever returns compile status and raw stdout/stderr.
 */
export async function runCode(
  testCases: CodeTestCase[],
  language: string,
  sourceCode: string,
): Promise<MockExamRunResult> {
  const raw = await request<unknown>(RUN_CODE_ENDPOINT, {
    method: 'POST',
    body: JSON.stringify({ language, sourceCode, testCases, context: 'mock-exam' }),
  });
  return normalizeRunResult(raw);
}

/**
 * Runs scratch code for an exam's Compiler tool (no question, no test cases) and resolves to the
 * text to show as its output: stdout/stderr, the compile error, or a still-running note.
 */
export async function runScratchCode(language: string, sourceCode: string): Promise<string> {
  const result = await runCode([{ stdin: '', expectedOutput: '' }], language, sourceCode);
  if (result.queued) return 'Still running — try again in a moment.';
  if (result.compileOutput) return result.compileOutput;
  const firstCase = result.cases[0];
  const output = [firstCase?.stdout, firstCase?.stderr].filter(Boolean).join('\n');
  return output || '(no output)';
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
 * @description Saves the coding answer with its language as the item's final answer. Purely a
 * save inside a Mock Exam — it's graded with everything else at submission (design rule #5).
 */
export function submitCode(
  attemptId: string,
  questionId: string,
  language: string,
  sourceCode: string,
): Promise<void> {
  return saveAnswer(attemptId, questionId, sourceCode, language);
}
