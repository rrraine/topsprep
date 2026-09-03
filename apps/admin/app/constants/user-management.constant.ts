import type { FilterGroup } from '@topsprep/ui';

/**
 * Path of the User Management list endpoint, relative to `API_BASE_URL`. Owned by the `auth/`
 * backend module (it holds the `users` table per CLAUDE.md's module map) — not yet exposed there,
 * so requests to it currently 404 and the table falls back to its empty state until the endpoint
 * ships.
 */
export const USER_MANAGEMENT_LIST_ENDPOINT = '/admin/users';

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
