'use client';

import type { ReviewPerson, ReviewQueueItem } from '@topsprep/types';
import {
  ArrowRightIcon,
  DashboardEmptyState,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_CARD,
  PB_CHIP,
  PB_CHIP_TONE,
} from '@topsprep/ui';
import {
  PERFORMANCE_SUBTYPE_LABEL,
  QUESTION_DIFFICULTY_LABEL,
  QUESTION_TYPE_LABEL,
} from '../../constants/content-bank.constant';
import { REVIEW_STATUS_META } from '../../constants/review-queue.constant';
import { formatRelative } from './format.util';

const SKELETON_ROWS = 4;

/** "You", "Carla Santos", or "AI generator" for a question nobody submitted by hand. */
export function personLabel(person: ReviewPerson | null): string {
  if (!person) return 'AI generator';
  return person.isYou ? 'You' : person.name;
}

/** @description "Multiple choice" or "Performance · Case analysis". */
export function typeLabel(item: Pick<ReviewQueueItem, 'type' | 'performanceSubtype'>): string {
  return item.performanceSubtype
    ? `${QUESTION_TYPE_LABEL[item.type]} · ${PERFORMANCE_SUBTYPE_LABEL[item.performanceSubtype]}`
    : QUESTION_TYPE_LABEL[item.type];
}

export interface ReviewQueueListProps {
  items: ReviewQueueItem[];
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  emptyMessage: string;
  onOpen: (item: ReviewQueueItem) => void;
}

/**
 * @description One Review queue list as stacked rows: status and tags, the question (two lines),
 * its topic and author, and for a rejected question the start of the reason. The whole row opens
 * the question. Loading, failed and empty each have their own state.
 */
export function ReviewQueueList({
  items,
  isLoading,
  hasError,
  onRetry,
  emptyMessage,
  onOpen,
}: ReviewQueueListProps): React.JSX.Element {
  if (isLoading) {
    return (
      <div className={`${PB_CARD} flex flex-col divide-y divide-pb-divider`} aria-busy="true">
        {Array.from({ length: SKELETON_ROWS }).map((_, index) => (
          <div key={index} className="flex flex-col gap-2.5 px-5 py-4">
            <div className="h-4 w-40 animate-pulse rounded bg-pb-surface-3" />
            <div className="h-4 w-full max-w-[560px] animate-pulse rounded bg-pb-surface-3" />
            <div className="h-3 w-56 animate-pulse rounded bg-pb-surface-3" />
          </div>
        ))}
      </div>
    );
  }

  if (hasError) {
    return (
      <div
        role="alert"
        className={`${PB_CARD} flex flex-col items-center gap-3 px-6 py-12 text-center`}
      >
        <p className="text-sm font-semibold text-pb-ink">Couldn&apos;t load the review queue.</p>
        <button
          type="button"
          onClick={onRetry}
          className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.xs} ${PB_BUTTON_VARIANT.secondary}`}
        >
          Try again
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className={`${PB_CARD} p-6`}>
        <DashboardEmptyState message={emptyMessage} minHeight={200} />
      </div>
    );
  }

  return (
    <ul className={`${PB_CARD} flex flex-col divide-y divide-pb-divider overflow-hidden`}>
      {items.map((item) => {
        const status = REVIEW_STATUS_META[item.status];
        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onOpen(item)}
              className="group flex w-full flex-col gap-3 px-5 py-4 text-left transition-colors duration-200 hover:bg-pb-surface-2 sm:flex-row sm:items-center"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="flex flex-wrap gap-1.5">
                  <span className={`${PB_CHIP} ${PB_CHIP_TONE[status.tone]}`}>{status.label}</span>
                  {item.origin === 'ai-drafted' ? (
                    <span className={`${PB_CHIP} ${PB_CHIP_TONE.weak}`}>AI-drafted</span>
                  ) : null}
                  <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>{typeLabel(item)}</span>
                  <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>
                    {QUESTION_DIFFICULTY_LABEL[item.difficulty]}
                  </span>
                </span>
                <span className="line-clamp-2 text-sm font-semibold text-pb-ink">
                  {item.question}
                </span>
                <span className="text-xs text-pb-muted">
                  {item.moduleCode} · {item.topic.name} · by {personLabel(item.submittedBy)} ·{' '}
                  {item.status === 'rejected' && item.rejection
                    ? `rejected ${formatRelative(item.rejection.at)}`
                    : `updated ${formatRelative(item.updatedAt)}`}
                </span>
                {item.rejection ? (
                  <span className="line-clamp-2 rounded-xl bg-pb-red-50 px-3 py-2 text-xs text-pb-red-700">
                    <span className="font-semibold">{personLabel(item.rejection.by)}:</span>{' '}
                    {item.rejection.reason}
                  </span>
                ) : null}
              </span>
              <span className="flex shrink-0 items-center gap-1 self-end text-xs font-semibold text-pb-ink transition-colors group-hover:text-pb-green-700 sm:self-center">
                Open
                <ArrowRightIcon className="size-3.5" />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
