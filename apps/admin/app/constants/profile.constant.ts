/**
 * Path of the Admin profile endpoint (`GET` + `PATCH`), relative to `API_BASE_URL`. Served by
 * `AdminController`; only name/email/member-since are real — phone, department, last login, and
 * the Security/Notifications tabs have no backing data yet and come back empty.
 */
export const ADMIN_PROFILE_ENDPOINT = '/admin/profile';
/** Shared with the Student app — re-issues the session, see `changeAdminPassword`. */
export const ADMIN_PROFILE_PASSWORD_ENDPOINT = '/auth/change-password';
// Not built on the backend yet — no 2FA, session listing, or notification-preference storage.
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
