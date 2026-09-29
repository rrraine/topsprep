import type { StudyPlanModuleSummary } from '@topsprep/types';

/**
 * Path of the Study Plan overview endpoint, relative to `API_BASE_URL`. Not yet implemented on
 * the backend, so requests currently 404 and the page falls back to its all-empty overview. See
 * `StudyPlanOverview` in `@topsprep/types` for the exact response shape backend devs should
 * target.
 */
export const STUDY_PLAN_OVERVIEW_ENDPOINT = '/student/study-plan/overview';

/** Base path for the practice-session start/complete endpoints — see `lib/practice-session-api.ts`. */
export const PRACTICE_SESSIONS_ENDPOINT = '/student/practice/sessions';

/**
 * The four TOPCIT modules as static syllabus facts (code + display name never change per
 * student) — only `questionsCompleted`/`questionsTotal` are per-student and come from the API,
 * defaulting to 0/0 until real progress data exists.
 */
export const SYLLABUS_MODULES: Array<Pick<StudyPlanModuleSummary, 'code' | 'name'>> = [
  { code: 'M1', name: 'Software Dev' },
  { code: 'M2', name: 'Data Mgmt' },
  { code: 'M3', name: 'Systems & Security' },
  { code: 'M4', name: 'IT Business' },
];
