'use client';

import type { ContentBankItem } from '@topsprep/types';
import {
  ChevronLeftIcon,
  FilterPopover,
  PB_INPUT_SM,
  SearchIcon,
  type FilterGroup,
} from '@topsprep/ui';
import { CONTENT_BANK_PAGE_SIZE } from '../../../constants/content-bank.constant';

export interface PreviewQuestionListProps {
  items: ContentBankItem[];
  /** Every question matching the list's search and filters, loaded or not. */
  total: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  isLoading: boolean;
  /** Disables choosing another question (e.g. while edits are unsaved and being decided). */
  disabled?: boolean;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  /** Domain and Question Type, the only two groups this sidebar filters by. */
  filterGroups: FilterGroup[];
  selectedFilters: Record<string, string[]>;
  onToggleFilterOption: (groupId: string, value: string) => void;
  onClearFilters: () => void;
  /** The current server page (1-based) and a change handler for the footer's Previous/Next. */
  page: number;
  onPageChange: (page: number) => void;
}

/** First characters of an id: enough to tell questions apart at a glance. */
const SHORT_ID_LENGTH = 8;

/**
 * @description The Preview page's left panel: a search box and a Domain/Question Type filter atop
 * the questions in the Content Bank's order, each with its position, short id and topic, one
 * server page at a time — Previous/Next in the footer move between pages. The toolbar sits outside
 * the bordered list so its Filter popover isn't clipped by the list's `overflow-hidden`.
 */
export function PreviewQuestionList({
  items,
  total,
  selectedId,
  onSelect,
  isLoading,
  disabled = false,
  searchQuery,
  onSearchChange,
  filterGroups,
  selectedFilters,
  onToggleFilterOption,
  onClearFilters,
  page,
  onPageChange,
}: PreviewQuestionListProps): React.JSX.Element {
  const totalPages = Math.max(1, Math.ceil(total / CONTENT_BANK_PAGE_SIZE));
  const canPaginate = totalPages > 1;

  return (
    <div className="flex min-h-0 flex-col gap-2">
      {/* Kept out of the bordered `<nav>` below, which clips (`overflow-hidden`, for its rounded
       *  corners) anything wider than itself — the Filter popover isn't, so it can't live inside. */}
      <div className="flex shrink-0 flex-col gap-2">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-pb-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search question or id…"
            aria-label="Search questions"
            className={`${PB_INPUT_SM} w-full pl-8`}
          />
        </div>
        <FilterPopover
          groups={filterGroups}
          selected={selectedFilters}
          onToggleOption={onToggleFilterOption}
          onClearAll={onClearFilters}
        />
      </div>
      <nav
        aria-label="Questions"
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-pb-border bg-pb-surface"
      >
        <p className="shrink-0 border-b border-pb-divider px-4 py-2.5 text-xs text-pb-muted">
          {isLoading ? 'Loading…' : `${items.length} of ${total} questions`}
        </p>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {items.map((item, index) => {
            const selected = item.id === selectedId;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  disabled={disabled}
                  aria-current={selected ? 'true' : undefined}
                  className={`flex w-full items-start gap-3 px-4 py-2.5 text-left text-xs transition-colors ${
                    selected ? 'bg-pb-ink text-pb-surface' : 'text-pb-ink hover:bg-pb-surface-2'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <span className="w-6 shrink-0 font-semibold tabular-nums">
                    {(page - 1) * CONTENT_BANK_PAGE_SIZE + index + 1}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="font-mono">{item.id.slice(0, SHORT_ID_LENGTH)}</span>
                    <span className={`truncate ${selected ? 'opacity-80' : 'text-pb-muted'}`}>
                      {item.topic}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {!isLoading && items.length === 0 ? (
            <li className="px-4 py-6 text-center text-xs text-pb-muted">No questions match.</li>
          ) : null}
        </ul>
        {canPaginate ? (
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-pb-divider px-3 py-2.5">
            <button
              type="button"
              onClick={() => onPageChange(page - 1)}
              disabled={disabled || isLoading || page <= 1}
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
              onClick={() => onPageChange(page + 1)}
              disabled={disabled || isLoading || page >= totalPages}
              aria-label="Next page"
              className="pb-hit flex items-center gap-1 text-xs font-semibold text-pb-ink transition-colors hover:text-pb-green-700 disabled:cursor-not-allowed disabled:text-pb-muted disabled:opacity-50 disabled:hover:text-pb-muted"
            >
              Next
              <ChevronLeftIcon className="size-3 rotate-180" />
            </button>
          </div>
        ) : null}
      </nav>
    </div>
  );
}
