import type { DashboardKpiIcon, DashboardKpiTone } from '@topsprep/types';

/**
 * Path of the Admin dashboard overview endpoint, relative to `API_BASE_URL`. Owned by the
 * `admin/` backend module (`apps/api/src/admin/`) and implemented — guarded by
 * `JwtAuthGuard`/`RolesGuard('ADMIN')`, so a request needs an `Authorization: Bearer <token>`
 * header (attached in `dashboard-api.ts` via `@topsprep/ui/auth-token`, populated by
 * `apps/admin/app/page.tsx`'s real `POST /auth/login` call on sign-in) or it 401s.
 */
export const ADMIN_DASHBOARD_OVERVIEW_ENDPOINT = '/admin/dashboard/overview';

/** Fixed shell (label/icon/tone) for one top-row KPI card, independent of live data. */
export interface AdminDashboardKpiDefinition {
  id: string;
  label: string;
  icon: DashboardKpiIcon;
  tone: DashboardKpiTone;
  /** Shown in place of `deltaLabel` when the overview response has no entry for this card. */
  emptyMessage: string;
}

/**
 * The four top-row KPI cards always render in this shape and order, per the Figma dashboard
 * design — only their numbers are live data. `mergeAdminDashboardKpis` fills each one in from the
 * fetched overview by `id`, falling back to `value: 0` and `emptyMessage` per card when the
 * backend hasn't reported that metric yet.
 */
export const ADMIN_DASHBOARD_KPI_DEFINITIONS: AdminDashboardKpiDefinition[] = [
  {
    id: 'total-users',
    label: 'Total Users',
    icon: 'users',
    tone: 'gold',
    emptyMessage: 'No user data available yet.',
  },
  {
    id: 'active-this-week',
    label: 'Active This Week',
    icon: 'active-users',
    tone: 'indigo',
    emptyMessage: 'No activity data available yet.',
  },
  {
    id: 'total-questions',
    label: 'Total Questions',
    icon: 'questions',
    tone: 'amber',
    emptyMessage: 'No content data available yet.',
  },
  {
    id: 'awaiting-review',
    label: 'Awaiting Review',
    icon: 'review',
    tone: 'red',
    emptyMessage: 'No review data available yet.',
  },
];

/** Fixed shell (label/action) for one bottom-row quick-stat card, independent of live data. */
export interface AdminDashboardQuickStatDefinition {
  id: string;
  label: string;
  /** Shown in place of `sublabel` when the overview response has no entry for this card. */
  emptyMessage: string;
  /** Omitted entirely when the card falls back to `emptyMessage` — there's nothing to view yet. */
  actionLabel?: string;
}

/**
 * The four bottom-row quick-stat cards always render in this shape and order, per the Figma
 * dashboard design — only their numbers are live data. `mergeAdminDashboardQuickStats` fills each
 * one in from the fetched overview by `id`, falling back to `value: '0'` and `emptyMessage` per
 * card (with its action link hidden) when the backend hasn't reported that metric yet.
 */
export const ADMIN_DASHBOARD_QUICK_STAT_DEFINITIONS: AdminDashboardQuickStatDefinition[] = [
  {
    id: 'mock-exam-questions',
    label: 'Mock Exam Questions',
    emptyMessage: 'No mock exam content yet.',
    actionLabel: 'View →',
  },
  {
    id: 'avg-study-sessions-per-user',
    label: 'Avg Study Sessions / User',
    emptyMessage: 'No session data yet.',
  },
  {
    id: 'content-published',
    label: 'Content Published',
    emptyMessage: 'No published content yet.',
    actionLabel: 'View →',
  },
  {
    id: 'active-roadmap-users',
    label: 'Users w/ Active Roadmap',
    emptyMessage: 'No roadmap data yet.',
    actionLabel: 'View →',
  },
];
