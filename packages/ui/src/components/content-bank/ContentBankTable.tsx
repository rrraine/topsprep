import type { ContentBankItem, ContentBankStatus } from '@topsprep/types';
import { CONTENT_BANK_TOGGLEABLE_COLUMNS } from '../../constants/content-bank.constant';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';
import { EyeIcon } from '../icons/EyeIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { DashboardEmptyState } from '../dashboard/DashboardEmptyState';

type TypeMeta = { code: string; label: string };

const TYPE_META: Record<
  'multiple-choice' | 'short-answer' | 'description' | 'critical-thinking',
  TypeMeta
> = {
  'multiple-choice': { code: 'MC', label: 'MCQ' },
  'short-answer': { code: 'SA', label: 'Short Answer' },
  description: { code: 'DE', label: 'Description' },
  'critical-thinking': { code: 'CT', label: 'Critical Thinking' },
};

function typeMetaFor(item: ContentBankItem): TypeMeta {
  return TYPE_META[item.type];
}

const STATUS_META: Record<ContentBankStatus, { label: string; classes: string }> = {
  published: { label: 'Published', classes: 'bg-pb-green-100 text-pb-green-700' },
  draft: { label: 'Draft', classes: 'bg-pb-surface-3 text-pb-muted' },
  'under-review': { label: 'Under Review', classes: 'bg-pb-surface-3 text-pb-ink' },
};

/** @description Formats an ISO timestamp as e.g. "Aug 20, 2026". */
function formatLastUpdated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const SKELETON_ROW_COUNT = 6;

export interface ContentBankTableProps {
  items: ContentBankItem[];
  /** Total matching items on the backend — may exceed `items.length` when more pages exist. */
  total: number;
  /** The page currently shown (1-based). Needed alongside `totalPages` to render Previous/Next. */
  page?: number;
  /** How many pages exist in total. Previous/Next only render when this is greater than 1. */
  totalPages?: number;
  onPageChange?: (page: number) => void;
  /** Ids of `CONTENT_BANK_TOGGLEABLE_COLUMNS` currently shown. Actions is always shown. */
  visibleColumnIds: string[];
  isLoading: boolean;
  emptyMessage?: string;
  /** Opens the question in full. Each action button only renders when its handler is passed. */
  onViewItem?: (item: ContentBankItem) => void;
  onEditItem?: (item: ContentBankItem) => void;
  onDeleteItem?: (item: ContentBankItem) => void;
  /** Ids of the rows ticked for a bulk action. A checkbox column shows when `onToggleRow` is set. */
  selectedIds?: ReadonlySet<string>;
  onToggleRow?: (item: ContentBankItem) => void;
  /** The header checkbox: ticks every row on screen, or clears them when all are ticked. */
  onToggleAllRows?: () => void;
  /** The column the rows are sorted by, if any. */
  sort?: { columnId: string; direction: 'asc' | 'desc' } | null;
  /** Ids of the columns whose header can be clicked to sort. Needs `onSortChange`. */
  sortableColumnIds?: string[];
  /** A sortable header was clicked; the host decides the next direction. */
  onSortChange?: (columnId: string) => void;
  className?: string;
}

/**
 * @description The Content Bank table card: a sticky-header, internally-scrolling table (the
 * page never scrolls from interacting with it — the card owns its own bounded scroll region) plus
 * a pinned "Showing X of Y" footer with Previous/Next page controls. Only one page of rows is ever
 * fetched or rendered at a time, so this stays cheap however large the bank grows. Renders a
 * skeleton while loading and an empty state when `items` is empty, so every state — data, loading,
 * and no-data — has a home here rather than being handled ad hoc by the host page.
 * @param props - The rows to render, the optional-column selection, loading state, and handlers.
 */
export function ContentBankTable({
  items,
  total,
  page = 1,
  totalPages = 1,
  onPageChange,
  visibleColumnIds,
  isLoading,
  emptyMessage = 'No questions match yet.',
  onViewItem,
  onEditItem,
  onDeleteItem,
  selectedIds,
  onToggleRow,
  onToggleAllRows,
  sort = null,
  sortableColumnIds = [],
  onSortChange,
  className = '',
}: ContentBankTableProps): React.JSX.Element {
  const visibleColumns = CONTENT_BANK_TOGGLEABLE_COLUMNS.filter((column) =>
    visibleColumnIds.includes(column.id),
  );
  const selectable = Boolean(onToggleRow);
  const columnCount = visibleColumns.length + 1 + (selectable ? 1 : 0); // + Actions (+ checkbox)
  const allSelected = items.length > 0 && items.every((item) => selectedIds?.has(item.id) ?? false);
  const canPaginate = Boolean(onPageChange) && totalPages > 1;

  return (
    <div
      className={`flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-pb-border bg-pb-surface ${className}`}
    >
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <table className="w-full min-w-[640px] table-auto border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-pb-surface-3">
            <tr className="text-xs font-semibold text-pb-ink">
              {selectable ? (
                <th className="w-10 py-3 pr-0 pl-5">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={onToggleAllRows}
                    disabled={isLoading || items.length === 0}
                    aria-label="Select all questions on screen"
                    className="size-4 cursor-pointer accent-pb-green-700"
                  />
                </th>
              ) : null}
              {visibleColumns.map((column) => {
                const sortable = Boolean(onSortChange) && sortableColumnIds.includes(column.id);
                const direction = sort?.columnId === column.id ? sort.direction : null;
                return (
                  <th
                    key={column.id}
                    aria-sort={
                      direction === 'asc'
                        ? 'ascending'
                        : direction === 'desc'
                          ? 'descending'
                          : undefined
                    }
                    className="px-5 py-3 font-semibold whitespace-nowrap"
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => onSortChange?.(column.id)}
                        title={`Sort by ${column.label}`}
                        className="pb-hit flex items-center gap-1 font-semibold transition-colors hover:text-pb-green-700"
                      >
                        {column.label}
                        <ChevronDownIcon
                          className={`size-3 transition-transform ${
                            direction === 'asc' ? 'rotate-180' : ''
                          } ${direction ? '' : 'opacity-30'}`}
                        />
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                );
              })}
              <th className="px-5 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: SKELETON_ROW_COUNT }).map((_, index) => (
                <tr key={index} className="border-b border-pb-divider">
                  {Array.from({ length: columnCount }).map((__, cellIndex) => (
                    <td key={cellIndex} className="px-5 py-4">
                      <div className="h-4 w-full max-w-[160px] animate-pulse rounded bg-pb-surface-3" />
                    </td>
                  ))}
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="p-6">
                  <DashboardEmptyState message={emptyMessage} minHeight={220} />
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const typeMeta = typeMetaFor(item);
                const statusMeta = STATUS_META[item.status];

                return (
                  <tr
                    key={item.id}
                    className={`border-b border-pb-divider transition-colors duration-200 hover:bg-pb-surface-2 ${
                      selectedIds?.has(item.id) ? 'bg-pb-surface-2' : ''
                    }`}
                  >
                    {selectable ? (
                      <td className="w-10 py-3 pr-0 pl-5 align-top">
                        <input
                          type="checkbox"
                          checked={selectedIds?.has(item.id) ?? false}
                          onChange={() => onToggleRow?.(item)}
                          aria-label={`Select "${item.question}"`}
                          className="size-4 cursor-pointer accent-pb-green-700"
                        />
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('question') ? (
                      <td className="px-5 py-3 align-top">
                        <p className="line-clamp-2 max-w-[320px] text-sm text-pb-ink">
                          {item.question}
                        </p>
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('topic') ? (
                      <td className="px-5 py-3 align-top text-xs whitespace-nowrap text-pb-muted">
                        {item.topic}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('type') ? (
                      <td className="px-5 py-3 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-pb-surface-3 px-1.5 py-0.5 font-mono text-xs text-pb-muted">
                            {typeMeta.code}
                          </span>
                          <span className="text-xs text-pb-muted">{typeMeta.label}</span>
                        </div>
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('status') ? (
                      <td className="px-5 py-3 align-top whitespace-nowrap">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusMeta.classes}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('lastUpdated') ? (
                      <td className="px-5 py-3 align-top text-xs whitespace-nowrap text-pb-muted">
                        {formatLastUpdated(item.lastUpdated)}
                      </td>
                    ) : null}
                    <td className="px-5 py-3 align-top whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        {onViewItem ? (
                          <button
                            type="button"
                            onClick={() => onViewItem(item)}
                            aria-label={`View "${item.question}"`}
                            title="View question"
                            className="pb-hit flex size-8 items-center justify-center rounded-full text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3"
                          >
                            <EyeIcon className="size-4" />
                          </button>
                        ) : null}
                        {onEditItem ? (
                          <button
                            type="button"
                            onClick={() => onEditItem(item)}
                            aria-label={`Edit "${item.question}"`}
                            title="Edit question"
                            className="pb-hit flex size-8 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3"
                          >
                            <PencilIcon className="size-3.5" />
                          </button>
                        ) : null}
                        {onDeleteItem ? (
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item)}
                            aria-label={`Delete "${item.question}"`}
                            title="Delete question"
                            className="pb-hit flex size-8 items-center justify-center rounded-full text-pb-red-700 transition-colors duration-200 hover:bg-pb-red-50"
                          >
                            <TrashIcon className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-pb-divider bg-pb-surface px-5 py-3">
        <p className="text-xs text-pb-muted">
          Showing <span className="font-semibold text-pb-ink">{items.length}</span> out of{' '}
          <span className="font-semibold text-pb-ink">{total}</span> questions
        </p>
        {canPaginate ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onPageChange?.(page - 1)}
              disabled={isLoading || page <= 1}
              aria-label="Previous page"
              className="pb-hit flex items-center gap-1 text-xs font-semibold text-pb-ink transition-colors hover:text-pb-green-700 disabled:cursor-not-allowed disabled:text-pb-muted disabled:opacity-50 disabled:hover:text-pb-muted"
            >
              <ChevronLeftIcon className="size-3" />
              Previous
            </button>
            <span className="text-xs text-pb-muted">
              Page <span className="font-semibold text-pb-ink">{page}</span> of{' '}
              <span className="font-semibold text-pb-ink">{totalPages}</span>
            </span>
            <button
              type="button"
              onClick={() => onPageChange?.(page + 1)}
              disabled={isLoading || page >= totalPages}
              aria-label="Next page"
              className="pb-hit flex items-center gap-1 text-xs font-semibold text-pb-ink transition-colors hover:text-pb-green-700 disabled:cursor-not-allowed disabled:text-pb-muted disabled:opacity-50 disabled:hover:text-pb-muted"
            >
              Next
              <ChevronLeftIcon className="size-3 rotate-180" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
