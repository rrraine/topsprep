import type { UserManagementLevel } from '@topsprep/types';
import type { ColumnOption } from '../components/content-bank/ColumnVisibilityPopover';

/**
 * Badge styling per knowledge-tracing level, keyed by `UserManagementLevel`. Shared by the User
 * Management table's Level column and the Single User Profile header card so both render the same
 * color for a given level.
 */
export const USER_LEVEL_META: Record<UserManagementLevel, { label: string; classes: string }> = {
  1: { label: 'Level 1', classes: 'bg-pb-surface-3 text-pb-muted' },
  2: { label: 'Level 2', classes: 'bg-pb-surface-3 text-pb-ink' },
  3: { label: 'Level 3', classes: 'bg-pb-green-50 text-pb-green-700' },
  4: { label: 'Level 4', classes: 'bg-pb-green-100 text-pb-green-700' },
  5: { label: 'Level 5', classes: 'bg-pb-green-200 text-pb-ink' },
  6: { label: 'Level 6', classes: 'bg-pb-ink text-pb-surface' },
};

/**
 * The User Management table's toggleable columns, in display order. "Actions" is always shown
 * and isn't part of this list. Consumed by both `UserManagementTable` (to know which
 * `<th>`/`<td>` to render) and the admin page's `ColumnVisibilityPopover` (to list the toggles) —
 * kept in one place so the two stay in sync.
 */
export const USER_MANAGEMENT_TOGGLEABLE_COLUMNS: ColumnOption[] = [
  { id: 'name', label: 'User Name' },
  { id: 'email', label: 'Email Address' },
  { id: 'program', label: 'Program' },
  { id: 'year', label: 'Year' },
  { id: 'level', label: 'Level' },
  { id: 'lastActive', label: 'Last Active' },
];

/** All toggleable columns visible — the table's default state. */
export const DEFAULT_VISIBLE_USER_MANAGEMENT_COLUMNS: string[] =
  USER_MANAGEMENT_TOGGLEABLE_COLUMNS.map((column) => column.id);

/** The column-visibility popover won't let fewer than this many columns stay checked. */
export const MIN_VISIBLE_USER_MANAGEMENT_COLUMNS = 3;
