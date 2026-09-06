import type { FilterGroup } from '@topsprep/ui';

/**
 * Path of the User Management list endpoint, relative to `API_BASE_URL`. `auth/` holds the
 * `users` table (per CLAUDE.md's module map), but this route lives on `AdminController`
 * (`apps/api/src/admin/`), which calls into `AuthService`. Guarded by
 * `JwtAuthGuard`/`RolesGuard('ADMIN')` — `user-management-api.ts` attaches the `Authorization`
 * header via `@topsprep/ui/auth-token`; see `docs/API-ENDPOINTS.md` for the query params. Several
 * row fields (`name`, `program`, `year`, `level`) fall back to placeholders — those aren't
 * modeled on `User` yet either (see the doc).
 */
export const USER_MANAGEMENT_LIST_ENDPOINT = '/admin/users';

/**
 * Path of the Single User Profile detail endpoint for one student, relative to `API_BASE_URL`.
 * Same not-yet-built `auth/` module as the list endpoint above — every request 404s until it
 * ships, so the profile page falls back to its section-level empty states.
 * @param userId - The student's id, as routed via `/user-management/[userId]`.
 */
export function userProfileDetailEndpoint(userId: string): string {
  return `${USER_MANAGEMENT_LIST_ENDPOINT}/${userId}`;
}

/** Program options for the Add User modal's Student tab. */
export const STUDENT_PROGRAM_OPTIONS: string[] = [
  'BS Computer Science',
  'BS Information Technology',
  'BS Information Systems',
  'BS Computer Engineering',
];

/** Year level options for the Add User modal's Student tab. */
export const STUDENT_YEAR_LEVEL_OPTIONS: string[] = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
];

/** Filter groups for the "Filter by" popover — Level is the only filterable dimension for now. */
export const USER_MANAGEMENT_FILTER_GROUPS: FilterGroup[] = [
  {
    id: 'level',
    label: 'Level',
    options: [
      { value: '1', label: 'Level 1' },
      { value: '2', label: 'Level 2' },
      { value: '3', label: 'Level 3' },
      { value: '4', label: 'Level 4' },
      { value: '5', label: 'Level 5' },
      { value: '6', label: 'Level 6' },
    ],
  },
];
