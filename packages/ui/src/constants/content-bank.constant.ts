import type { ColumnOption } from '../components/content-bank/ColumnVisibilityPopover';

/**
 * The Content Bank table's toggleable columns, in display order. "Actions" is always shown and
 * isn't part of this list. Consumed by both `ContentBankTable` (to know which `<th>`/`<td>` to
 * render) and the admin page's `ColumnVisibilityPopover` (to list the toggles) — kept in one place
 * so the two stay in sync.
 */
export const CONTENT_BANK_TOGGLEABLE_COLUMNS: ColumnOption[] = [
  { id: 'question', label: 'Question' },
  { id: 'topic', label: 'Topic' },
  { id: 'type', label: 'Type' },
  { id: 'difficulty', label: 'Difficulty' },
  { id: 'status', label: 'Status' },
  { id: 'lastUpdated', label: 'Last Updated' },
];

/** All toggleable columns visible — the table's default state. */
export const DEFAULT_VISIBLE_CONTENT_BANK_COLUMNS: string[] = CONTENT_BANK_TOGGLEABLE_COLUMNS.map(
  (column) => column.id,
);

/** The column-visibility popover won't let fewer than this many columns stay checked. */
export const MIN_VISIBLE_CONTENT_BANK_COLUMNS = 3;
