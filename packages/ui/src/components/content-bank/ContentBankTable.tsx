import type {
  ContentBankDifficulty,
  ContentBankItem,
  ContentBankStatus,
  PerformanceSubtype,
} from '@topsprep/types';
import { CONTENT_BANK_TOGGLEABLE_COLUMNS } from '../../constants/content-bank.constant';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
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

// Performance's three sub-formats keep distinct badges, same as before the Coding/Diagramming
// flat types were merged into one Performance `ItemType` — see `PerformanceSubtype`.
const PERFORMANCE_SUBTYPE_META: Record<PerformanceSubtype, TypeMeta> = {
  CODING: { code: '{ }', label: 'Coding' },
  UML_DIAGRAM: { code: '∿', label: 'UML/Diagram' },
  CASE_ANALYSIS: { code: 'CA', label: 'Case Analysis' },
};
const PERFORMANCE_FALLBACK_META: TypeMeta = { code: 'PF', label: 'Performance' };

function typeMetaFor(item: ContentBankItem): TypeMeta {
  if (item.type === 'performance') {
    return item.performanceSubtype
      ? PERFORMANCE_SUBTYPE_META[item.performanceSubtype]
      : PERFORMANCE_FALLBACK_META;
  }
  return TYPE_META[item.type];
}

const DIFFICULTY_META: Record<ContentBankDifficulty, { label: string; classes: string }> = {
  easy: { label: 'Easy', classes: 'bg-[#fef9eb] text-[#c9940a]' },
  medium: { label: 'Medium', classes: 'bg-[#fffbeb] text-[#92400e]' },
  hard: { label: 'Hard', classes: 'bg-[#fef2f2] text-[#991b1b]' },
};

const STATUS_META: Record<ContentBankStatus, { label: string; classes: string }> = {
  published: { label: 'Published', classes: 'bg-[#eff6ff] text-[#1e40af]' },
  draft: { label: 'Draft', classes: 'bg-[#f3f4f6] text-[#6a7282]' },
  'under-review': { label: 'Under Review', classes: 'bg-[#fffbeb] text-[#92400e]' },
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
  /** Ids of `CONTENT_BANK_TOGGLEABLE_COLUMNS` currently shown. Actions is always shown. */
  visibleColumnIds: string[];
  isLoading: boolean;
  emptyMessage?: string;
  onEditItem?: (item: ContentBankItem) => void;
  onDeleteItem?: (item: ContentBankItem) => void;
  onShowMore?: () => void;
  className?: string;
}

/**
 * @description The Content Bank table card: a sticky-header, internally-scrolling table (the
 * page never scrolls from interacting with it — the card owns its own bounded scroll region) plus
 * a pinned "Showing X of Y" / "Show More" footer. Renders a skeleton while loading and an empty
 * state when `items` is empty, so every state — data, loading, and no-data — has a home here
 * rather than being handled ad hoc by the host page.
 * @param props - The rows to render, the optional-column selection, loading state, and handlers.
 */
export function ContentBankTable({
  items,
  total,
  visibleColumnIds,
  isLoading,
  emptyMessage = 'No questions match yet.',
  onEditItem,
  onDeleteItem,
  onShowMore,
  className = '',
}: ContentBankTableProps): React.JSX.Element {
  const visibleColumns = CONTENT_BANK_TOGGLEABLE_COLUMNS.filter((column) =>
    visibleColumnIds.includes(column.id),
  );
  const columnCount = visibleColumns.length + 1; // + Actions
  const canShowMore = !isLoading && items.length < total;

  return (
    <div
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border-[0.6px] border-[#e5e7eb] bg-white ${className}`}
    >
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <table className="w-full min-w-[640px] table-auto border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-[#faf8f2]">
            <tr className="border-b border-[#e5e7eb] text-[11px] font-semibold tracking-[0.275px] text-[#99a1af] uppercase">
              {visibleColumns.map((column) => (
                <th key={column.id} className="px-5 py-3 font-semibold whitespace-nowrap">
                  {column.label}
                </th>
              ))}
              <th className="px-5 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: SKELETON_ROW_COUNT }).map((_, index) => (
                <tr key={index} className="border-b border-[#f3f4f6]">
                  {Array.from({ length: columnCount }).map((__, cellIndex) => (
                    <td key={cellIndex} className="px-5 py-4">
                      <div className="h-4 w-full max-w-[160px] animate-pulse rounded bg-[#f3f4f6]" />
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
                const difficultyMeta = DIFFICULTY_META[item.difficulty];
                const statusMeta = STATUS_META[item.status];

                return (
                  <tr key={item.id} className="border-b border-[#f3f4f6] hover:bg-[#f9fafb]">
                    {visibleColumnIds.includes('question') ? (
                      <td className="px-5 py-3 align-top">
                        <p className="line-clamp-2 max-w-[320px] text-sm text-[#1e2939]">
                          {item.question}
                        </p>
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('topic') ? (
                      <td className="px-5 py-3 align-top text-xs whitespace-nowrap text-[#6a7282]">
                        {item.topic}
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('type') ? (
                      <td className="px-5 py-3 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#f3f4f6] px-1.5 py-0.5 font-mono text-xs text-[#4a5565]">
                            {typeMeta.code}
                          </span>
                          <span className="text-xs text-[#6a7282]">{typeMeta.label}</span>
                        </div>
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('difficulty') ? (
                      <td className="px-5 py-3 align-top whitespace-nowrap">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${difficultyMeta.classes}`}
                        >
                          {difficultyMeta.label}
                        </span>
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('status') ? (
                      <td className="px-5 py-3 align-top whitespace-nowrap">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusMeta.classes}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                    ) : null}
                    {visibleColumnIds.includes('lastUpdated') ? (
                      <td className="px-5 py-3 align-top text-xs whitespace-nowrap text-[#99a1af]">
                        {formatLastUpdated(item.lastUpdated)}
                      </td>
                    ) : null}
                    <td className="px-5 py-3 align-top whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditItem?.(item)}
                          aria-label={`Edit "${item.question}"`}
                          className="flex size-7 items-center justify-center rounded-md text-[#6a7282] hover:bg-[#f3f4f6]"
                        >
                          <PencilIcon className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem?.(item)}
                          aria-label={`Delete "${item.question}"`}
                          className="flex size-7 items-center justify-center rounded-md text-[#991b1b] hover:bg-[#fef2f2]"
                        >
                          <TrashIcon className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-[#f3f4f6] bg-[#f9fafb] px-5 py-3">
        <p className="text-xs text-[#99a1af]">
          Showing <span className="font-semibold text-[#4a5565]">{items.length}</span> out of{' '}
          <span className="font-semibold text-[#4a5565]">{total}</span> questions
        </p>
        {canShowMore ? (
          <button
            type="button"
            onClick={onShowMore}
            className="flex items-center gap-1 text-xs font-semibold text-[#c9940a] hover:underline"
          >
            Show More
            <ChevronDownIcon className="size-3" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
