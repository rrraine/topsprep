import type { ColumnOption } from '../components/content-bank/ColumnVisibilityPopover';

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
