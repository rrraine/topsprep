/**
 * Path of the Admin profile endpoint, relative to `API_BASE_URL`. Owned by the `admin/` backend
 * module — not yet implemented there (see `apps/api/src/admin/`), so requests to it currently
 * 404 and the page falls back to its empty state until the endpoint ships.
 */
export const ADMIN_PROFILE_ENDPOINT = '/admin/profile';
export const ADMIN_PROFILE_PASSWORD_ENDPOINT = '/admin/profile/password';
export const ADMIN_PROFILE_SECURITY_ENDPOINT = '/admin/profile/security';
export const ADMIN_PROFILE_SESSIONS_ENDPOINT = '/admin/profile/sessions';
export const ADMIN_PROFILE_NOTIFICATIONS_ENDPOINT = '/admin/profile/notifications';

/** Fixed shell (label/description) for one Notifications tab row, independent of live data. */
export interface AdminNotificationPreferenceDefinition {
  id: string;
  label: string;
  description: string;
}

/**
 * The four Notifications tab rows always render in this shape and order, per the Figma design —
 * only their `enabled` state is live data. `mergeAdminNotificationPreferences` fills each one in
 * from the fetched overview by `id`, defaulting to `enabled: false` when the backend hasn't
 * reported that preference yet.
 */
export const ADMIN_NOTIFICATION_PREFERENCE_DEFINITIONS: AdminNotificationPreferenceDefinition[] = [
  {
    id: 'new-user-registered',
    label: 'New User Registered',
    description: 'When a new student account is created',
  },
  {
    id: 'content-awaiting-review',
    label: 'Content Awaiting Review',
    description: 'When questions are submitted for approval',
  },
  {
    id: 'weekly-summary-report',
    label: 'Weekly Summary Report',
    description: 'Cohort progress digest every Monday',
  },
  {
    id: 'mock-exam-completed',
    label: 'Mock Exam Completed',
    description: 'When any user finishes a mock exam',
  },
];
