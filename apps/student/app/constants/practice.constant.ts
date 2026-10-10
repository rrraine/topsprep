/**
 * Path of the Practice Area overview endpoint, relative to `API_BASE_URL`. Not yet implemented on
 * the backend, so requests currently 404 and the page falls back to an empty session list. See
 * `PracticeAreaOverview` in `@topsprep/types` for the exact response shape backend devs should
 * target.
 */
export const PRACTICE_AREA_OVERVIEW_ENDPOINT = '/student/practice/overview';

/** Scratch-run route for coding items (`execution/`, Judge0). */
export const RUN_CODE_ENDPOINT = '/student/practice/run-code';

/** Languages a practice coding item can be answered in — mirrors the backend's
 *  `SUPPORTED_LANGUAGES` (`apps/api/src/execution/constants/execution.constant.ts`). */
export const PRACTICE_CODE_LANGUAGES = ['python', 'java', 'c', 'cpp', 'javascript'] as const;

/** Items routed up front, and the look-ahead kept beyond the current question. */
export const PRACTICE_INITIAL_BATCH = 5;
export const PRACTICE_LOOKAHEAD = 2;
export const PRACTICE_REFILL_BATCH = 3;

/** Mock Exam routes (`student/` → `mock-exam/`). */
export const MOCK_EXAM_ELIGIBILITY_ENDPOINT = '/student/mock-exam/eligibility';
export const MOCK_EXAM_ATTEMPTS_ENDPOINT = '/student/mock-exam/attempts';
