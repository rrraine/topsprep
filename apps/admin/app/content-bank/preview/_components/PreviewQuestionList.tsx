'use client';

import type { ContentBankItem } from '@topsprep/types';
import { PB_BUTTON_BASE, PB_BUTTON_SIZE, PB_BUTTON_VARIANT } from '@topsprep/ui';
import { CONTENT_BANK_PAGE_SIZE } from '../../../constants/content-bank.constant';

export interface PreviewQuestionListProps {
  items: ContentBankItem[];
  /** Every question matching the list's search and filters, loaded or not. */
  total: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onShowMore: () => void;
  isLoading: boolean;
  /** Disables choosing another question (e.g. while edits are unsaved and being decided). */
  disabled?: boolean;
}

/** First characters of an id: enough to tell questions apart at a glance. */
const SHORT_ID_LENGTH = 8;

/**
 * @description The Preview page's left panel: the questions in the Content Bank's order, each
 * with its position, short id and topic. Twenty are loaded at a time; "Show more" adds the next
 * twenty.
 */
export function PreviewQuestionList({
  items,
  total,
  selectedId,
  onSelect,
  onShowMore,
  isLoading,
  disabled = false,
}: PreviewQuestionListProps): React.JSX.Element {
  return (
    <nav
      aria-label="Questions"
      className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-pb-border bg-pb-surface"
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
                <span className="w-6 shrink-0 font-semibold tabular-nums">{index + 1}</span>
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
      {items.length < total ? (
        <div className="shrink-0 border-t border-pb-divider p-2">
          <button
            type="button"
            onClick={onShowMore}
            disabled={disabled}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary} w-full`}
          >
            Show {Math.min(CONTENT_BANK_PAGE_SIZE, total - items.length)} more
          </button>
        </div>
      ) : null}
    </nav>
  );
}
