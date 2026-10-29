/**
 * Path of the Student dashboard overview endpoint, relative to `API_BASE_URL`. Owned by the
 * `student/` backend module — not yet implemented there (see `apps/api/src/student/`), so
 * requests to it currently 404 and the dashboard falls back to its all-empty overview until the
 * endpoint ships. See `StudentDashboardOverview` in `@topsprep/types` for the exact response
 * shape backend devs should target.
 */
export const STUDENT_DASHBOARD_OVERVIEW_ENDPOINT = '/student/dashboard/overview';

/** `PATCH` this to persist the onboarding exam-date/goal-level pick — see `lib/onboarding-api.ts`. */
export const STUDENT_EXAM_GOAL_ENDPOINT = '/student/profile/exam-goal';

/**
 * Maps `PebbleStudentShell`/`PEBBLE_STUDENT_NAV_ITEMS` nav item ids to their route. `concepts` is
 * kept for direct deep links even though it's no longer in the nav (Pebble's Library supersedes
 * it — see the plan's Phase 1.4 note); `settings` opens the existing `/profile` page, since the
 * prototype's Account tabs (Profile/Study Goal/Settings/Privacy) collapse onto that one page here.
 */
export const STUDENT_NAV_ROUTES: Partial<Record<string, string>> = {
  home: '/dashboard',
  'study-plan': '/study-plan',
  concepts: '/concepts',
  library: '/library',
  practice: '/practice',
  progress: '/progress',
  settings: '/profile',
};
