/**
 * Path of the Student dashboard overview endpoint, relative to `API_BASE_URL`. Owned by the
 * `student/` backend module — not yet implemented there (see `apps/api/src/student/`), so
 * requests to it currently 404 and the dashboard falls back to its all-empty overview until the
 * endpoint ships. See `StudentDashboardOverview` in `@topsprep/types` for the exact response
 * shape backend devs should target.
 */
export const STUDENT_DASHBOARD_OVERVIEW_ENDPOINT = '/student/dashboard/overview';

/**
 * Maps `AppSidebar` nav item ids to their route. An id with no entry here (e.g. "study-plan",
 * "practice") has no page yet — `onNavigate` no-ops for it rather than routing to a 404.
 */
export const STUDENT_NAV_ROUTES: Partial<Record<string, string>> = {
  home: '/dashboard',
};
