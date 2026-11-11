/** Practice Area overview (`PracticeAreaOverview`): recent sessions + the Zen recommendation. */
export const PRACTICE_AREA_OVERVIEW_ENDPOINT = '/student/practice/overview';

/** Scratch-run route for coding items (`execution/`, Judge0). */
export const RUN_CODE_ENDPOINT = '/student/practice/run-code';

/** AI Grading Usage bar's data (`AiGradingBudgetStatus`) — a read-only peek at the Zen/Targeted
 *  AI-grading budget, shown in the session header, Dashboard and Review tab. */
export const AI_GRADING_BUDGET_ENDPOINT = '/student/practice/ai-budget';

/** Languages a practice coding item can be answered in — mirrors the backend's
 *  `SUPPORTED_LANGUAGES` (`apps/api/src/execution/constants/execution.constant.ts`). */
export const PRACTICE_CODE_LANGUAGES = ['python', 'java', 'c', 'cpp', 'javascript'] as const;

/** Items routed up front, and the look-ahead kept beyond the current question. */
export const PRACTICE_INITIAL_BATCH = 5;
export const PRACTICE_LOOKAHEAD = 2;
export const PRACTICE_REFILL_BATCH = 3;
/** `POST .../next-items` returns at most this many items per call (the API DTO's cap). */
export const PRACTICE_MAX_FETCH_BATCH = 10;
/** The API accepts at most this many held-item ids per call (`servedItemIds` cap). */
export const PRACTICE_MAX_HELD_ITEMS = 100;

/** Mock Exam routes (`student/` → `mock-exam/`). */
export const MOCK_EXAM_ELIGIBILITY_ENDPOINT = '/student/mock-exam/eligibility';
export const MOCK_EXAM_ATTEMPTS_ENDPOINT = '/student/mock-exam/attempts';
export const MOCK_EXAM_HISTORY_ENDPOINT = '/student/mock-exam/history';

/** Pre-assessment route (`GET` the view, `POST` the submit). Replaces the Diagnostic items route. */
export const PRE_ASSESSMENT_ENDPOINT = '/student/pre-assessment';
export const PRE_ASSESSMENT_REVIEW_ENDPOINT = '/student/pre-assessment/review';
/** The student page that reviews a taken pre-assessment. */
export const PRE_ASSESSMENT_REVIEW_PATH = '/pre-assessment/review';

/** Progress views (`roadmap/` → Knowledge Map, Study Profile Radar). */
export const KNOWLEDGE_MAP_ENDPOINT = '/student/progress/knowledge-map';
export const STUDY_PROFILE_RADAR_ENDPOINT = '/student/progress/radar';
