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

/** Which tab of the Add User modal was used — decides which optional fields below apply.
 *  `admin-reviewer` maps to `Role.ADMIN_REVIEWER`. */
export type NewUserRole = 'student' | 'admin' | 'admin-reviewer';

/**
 * Payload for creating a new account from the Add User modal. `studentId`/`yearLevel`/`program`
 * only apply when `role` is `'student'` — the Administrator and Admin reviewer tabs have no
 * equivalent fields.
 */
export interface CreateUserInput {
  role: NewUserRole;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  /** studentId is optional on the form; yearLevel is optional; program is required for students. */
  studentId?: string;
  yearLevel?: string;
  program?: string;
}
