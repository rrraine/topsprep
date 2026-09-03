/** Knowledge-tracing proficiency tier shown on the User Management table's Level column. */
export type UserManagementLevel = 1 | 2 | 3 | 4 | 5 | 6;

/** One row of the User Management table — a student account. */
export interface UserManagementRow {
  id: string;
  name: string;
  email: string;
  program: string;
  /** e.g. "3rd Year" — empty string when not on record. */
  year: string;
  /** `null` when the student has no level yet (rendered as "—"). */
  level: UserManagementLevel | null;
  /** Drives the activity-dot color next to `lastActiveLabel` (gold vs. gray). */
  isRecentlyActive: boolean;
  /** Pre-formatted relative time, e.g. "2h ago". */
  lastActiveLabel: string;
}

/** Summary counts shown in the User Management page's top KPI cards. */
export interface UserManagementStats {
  totalUsers: number;
  activeLast48h: number;
}

/** Paginated response shape for the User Management list endpoint. */
export interface UserManagementListResponse {
  users: UserManagementRow[];
  /** Total matching users on the backend, independent of how many `users` were returned. */
  total: number;
  stats: UserManagementStats;
}
