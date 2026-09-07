import type { StudyPlanModuleSummary, StudyPlanTopic } from '@topsprep/types';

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

/**
 * Static syllabus topic catalog — topic *names* and their parent module are content-bank facts
 * set by the curriculum, not per-student data, so they're safe to hardcode here as reference data
 * per the ticket's acceptance criteria ("if a static topic list from the syllabus is available").
 * Every topic's `status`/`competencyPercent` still comes from the (currently empty) API response,
 * defaulting to `'not-started'`/`null` for all of them until the diagnostic assessment runs.
 *
 * NOTE: this only covers the M3 (Systems & Security) topics shown in the design reference. Once
 * the other three modules' topic catalogs are finalized, extend this list — nothing else needs to
 * change, `TopicList` renders however many topics it's given.
 */
export const DEFAULT_SYLLABUS_TOPICS: Array<Pick<StudyPlanTopic, 'id' | 'name' | 'moduleCode'>> = [
  { id: 'system-architecture', name: 'System Architecture', moduleCode: 'M3' },
  { id: 'operating-systems', name: 'Operating Systems', moduleCode: 'M3' },
  { id: 'networking-fundamentals', name: 'Networking Fundamentals', moduleCode: 'M3' },
  { id: 'security-fundamentals', name: 'Security Fundamentals', moduleCode: 'M3' },
  {
    id: 'application-data-system-security',
    name: 'Application / Data / System Security',
    moduleCode: 'M3',
  },
  { id: 'cryptography-principles', name: 'Cryptography Principles', moduleCode: 'M3' },
  { id: 'network-management', name: 'Network Management', moduleCode: 'M3' },
];
