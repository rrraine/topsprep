'use client';

import type { ContentBankStatus } from '@topsprep/types';
import { PB_BUTTON_BASE, PB_BUTTON_SIZE, PB_BUTTON_VARIANT, TrashIcon } from '@topsprep/ui';
import { QUESTION_STATUS_ACTION } from '../../constants/content-bank.constant';

/** The status moves offered for a selection, in the order they read left to right. */
const BULK_STATUS_MOVES: ContentBankStatus[] = ['draft', 'under-review', 'published'];

export interface BulkActionBarProps {
  /** How many questions are ticked. The bar only shows when this is above zero. */
  count: number;
  onMoveStatus: (status: ContentBankStatus) => void;
  onDelete: () => void;
  onClear: () => void;
}

/**
 * @description The strip above the table while questions are ticked: how many, a move for each
 * status, Delete, and Clear. Each move is checked per question on the server (a published
 * question can't go back, nobody approves their own), so the bar offers all three and the
 * result says which ones were refused. Admin-only: reviewers never see checkboxes.
 * @param props - The selection size and the page's handlers.
 */
export function BulkActionBar({
  count,
  onMoveStatus,
  onDelete,
  onClear,
}: BulkActionBarProps): React.JSX.Element | null {
  if (count === 0) return null;

  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className="flex shrink-0 flex-wrap items-center gap-2 rounded-2xl bg-pb-surface-3 px-4 py-2.5"
    >
      <p className="mr-auto text-xs font-semibold text-pb-ink" aria-live="polite">
        {count} selected
      </p>
      {BULK_STATUS_MOVES.map((status) => (
        <button
          key={status}
          type="button"
          onClick={() => onMoveStatus(status)}
          className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary}`}
        >
          {QUESTION_STATUS_ACTION[status]}
        </button>
      ))}
      <button
        type="button"
        onClick={onDelete}
        className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.dangerOutline}`}
      >
        <TrashIcon className="size-3.5" />
        Delete
      </button>
      <button
        type="button"
        onClick={onClear}
        className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.ghost}`}
      >
        Clear
      </button>
    </div>
  );
}
