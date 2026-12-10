'use client';

import type { ReviewQueueItem, StaticRubricCriterion } from '@topsprep/types';
import { rubricForContent } from '@topsprep/types';
import {
  ChevronLeftIcon,
  InfoIcon,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_CARD,
  PB_CHIP,
  PB_CHIP_TONE,
  PB_SPINNER,
  PencilIcon,
  RubricPanel,
} from '@topsprep/ui';
import { useState } from 'react';
import { REVIEW_STATUS_META } from '../../constants/review-queue.constant';
import {
  QuestionContentView,
  QuestionContextView,
  QuestionProse,
  QuestionSection,
} from '../../content-bank/_components/QuestionContentView';
import { formatDateTime, formatRelative } from './format.util';
import { personLabel, typeLabel } from './ReviewQueueList';

export type ReviewItemPendingAction = 'approve' | 'submit' | null;

export interface ReviewItemPanelProps {
  item: ReviewQueueItem;
  /** 1-based place of `item` in the current list, and the list's length, for "3 of 12". */
  position: number;
  total: number;
  /** Back to the list of the current tab. */
  onBack: () => void;
  /** Open the previous / next question of the list; `null` at that end of the list. */
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  onApprove: (item: ReviewQueueItem) => void;
  onReject: (item: ReviewQueueItem) => void;
  onEdit: (item: ReviewQueueItem) => void;
  onSubmit: (item: ReviewQueueItem) => void;
  /** Which action is saving, for its spinner; every button locks meanwhile. */
  pendingAction: ReviewItemPendingAction;
  /** Why the last approve or send-for-review failed, shown above the buttons. */
  actionError: string | null;
  /** Whether the rubric preview (shown whenever the item has one) may also be unlocked and
   *  edited here — `true` for To review/My questions, `false` for Rejected. */
  canEditRubric: boolean;
  /** Persists a locked-in rubric edit (rejects to leave the panel unlocked so the admin can
   *  retry — the caller is expected to also surface the failure, e.g. via a toast). */
  onSaveRubric: (item: ReviewQueueItem, rubric: StaticRubricCriterion[]) => Promise<void>;
}

const NAV_BUTTON = `${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary}`;

/**
 * @description A question in the Review queue, in full, shown on the page under the tabs in place
 * of the list: Back to list plus Previous / Next to step through the list, then the rejection
 * reason first when it was sent back, the question, answers and explanation, and who wrote and
 * last edited it. The footer shows only the actions the server allows this person, and says why
 * Approve is missing when it is (their own question, or they made the last edit). Editing someone
 * else's question shows a reminder that bigger changes should be a rejection with a reason.
 */
export function ReviewItemPanel({
  item,
  position,
  total,
  onBack,
  onPrevious,
  onNext,
  onApprove,
  onReject,
  onEdit,
  onSubmit,
  pendingAction,
  actionError,
  canEditRubric,
  onSaveRubric,
}: ReviewItemPanelProps): React.JSX.Element {
  const [rubricItemId, setRubricItemId] = useState<string | null>(null);
  const [rubricDraft, setRubricDraft] = useState<StaticRubricCriterion[]>([]);
  const [rubricLocked, setRubricLocked] = useState(true);
  const [rubricSaving, setRubricSaving] = useState(false);
  // Re-seed the draft only when moving to a different question (Previous/Next) — not on every
  // refetch of the same one (e.g. right after a successful save), so an in-progress edit is never
  // clobbered mid-type. Adjusted during render, not in an effect, to avoid an extra render pass.
  if (item.id !== rubricItemId) {
    const base = rubricForContent(item.content);
    setRubricDraft(base ? structuredClone(base) : []);
    setRubricLocked(true);
    setRubricItemId(item.id);
  }

  async function handleRubricLockedChange(locked: boolean): Promise<void> {
    if (!locked) {
      setRubricLocked(locked);
      return;
    }
    setRubricSaving(true);
    try {
      await onSaveRubric(item, rubricDraft);
      setRubricLocked(true);
    } catch {
      // The caller already surfaced the failure (a toast) — stay unlocked so they can retry.
    } finally {
      setRubricSaving(false);
    }
  }

  const busy = pendingAction !== null || rubricSaving;
  const { actions } = item;
  const isOthersQuestion = Boolean(item.submittedBy && !item.submittedBy.isYou);
  const rubric = rubricForContent(item.content);

  return (
    <section
      aria-labelledby="review-item-title"
      className={`${PB_CARD} flex scroll-mt-6 flex-col overflow-hidden`}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-pb-divider px-5 py-3 sm:px-6">
        <button type="button" onClick={onBack} className={NAV_BUTTON}>
          <ChevronLeftIcon className="size-3.5" />
          Back to list
        </button>
        <div className="flex-1" />
        <span className="text-xs text-pb-muted tabular-nums" aria-live="polite">
          {position} of {total}
        </span>
        <button
          type="button"
          onClick={onPrevious ?? undefined}
          disabled={!onPrevious || busy}
          aria-label="Previous question"
          className={NAV_BUTTON}
        >
          <ChevronLeftIcon className="size-3.5" />
          Previous
        </button>
        <button
          type="button"
          onClick={onNext ?? undefined}
          disabled={!onNext || busy}
          aria-label="Next question"
          className={NAV_BUTTON}
        >
          Next
          <ChevronLeftIcon className="size-3.5 rotate-180" />
        </button>
      </div>

      <header className="flex flex-col gap-2 px-5 pt-5 sm:px-6">
        <h2 id="review-item-title" className="text-base font-bold text-pb-ink">
          Review question
        </h2>
        <div className="flex flex-wrap gap-1.5">
          <span className={`${PB_CHIP} ${PB_CHIP_TONE[REVIEW_STATUS_META[item.status].tone]}`}>
            {REVIEW_STATUS_META[item.status].label}
          </span>
          <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>{typeLabel(item)}</span>
          <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>
            {item.points} {item.points === 1 ? 'point' : 'points'}
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
        {item.rejection ? (
          <section className="flex flex-col gap-1.5 rounded-2xl border border-pb-red-300 bg-pb-red-50 px-4 py-3">
            <p className="text-xs font-bold text-pb-red-700">
              Rejected by {personLabel(item.rejection.by)} · {formatRelative(item.rejection.at)}
            </p>
            <p className="text-sm leading-relaxed whitespace-pre-line text-pb-ink">
              {item.rejection.reason}
            </p>
          </section>
        ) : null}
        <QuestionSection label="Question">
          <p className="text-[15px] leading-relaxed font-semibold whitespace-pre-line text-pb-ink">
            {item.question}
          </p>
        </QuestionSection>
        <QuestionContextView context={item.context} />
        <QuestionContentView content={item.content} itemId={item.id} />
        <QuestionSection
          label={item.type === 'description' ? 'Model answer · explanation' : 'Explanation'}
        >
          {item.explanation ? (
            <QuestionProse>{item.explanation}</QuestionProse>
          ) : (
            <p className="text-sm text-pb-muted italic">No explanation yet.</p>
          )}
        </QuestionSection>
        <dl className="grid gap-x-4 gap-y-2 rounded-2xl bg-pb-surface-2 px-4 py-3 text-xs sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
          <div>
            <dt className="text-pb-muted">Topic</dt>
            <dd className="font-semibold text-pb-ink">
              {item.moduleCode} · {item.topic.name}
            </dd>
          </div>
          <div>
            <dt className="text-pb-muted">Written by</dt>
            <dd className="font-semibold text-pb-ink">{personLabel(item.submittedBy)}</dd>
          </div>
          <div>
            <dt className="text-pb-muted">Last edited by</dt>
            <dd className="font-semibold text-pb-ink">
              {item.lastEditedBy ? personLabel(item.lastEditedBy) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-pb-muted">Last updated</dt>
            <dd className="text-pb-ink">{formatDateTime(item.updatedAt)}</dd>
          </div>
        </dl>
        {rubric ? (
          <RubricPanel
            rubric={rubricDraft}
            locked={rubricLocked}
            editable={canEditRubric}
            saving={rubricSaving}
            onLockedChange={(locked) => void handleRubricLockedChange(locked)}
            onRubricChange={setRubricDraft}
          />
        ) : null}
      </div>

      <footer className="flex flex-col gap-3 border-t border-pb-divider px-5 py-4 sm:px-6">
        {item.status === 'under-review' && !actions.approve.allowed && actions.approve.reason ? (
          <p className="flex items-start gap-2 text-xs text-pb-muted">
            <InfoIcon className="mt-px size-3.5 shrink-0" />
            <span>{actions.approve.reason}</span>
          </p>
        ) : null}
        {actions.edit.allowed && isOthersQuestion ? (
          <p className="flex items-start gap-2 text-xs text-pb-muted">
            <InfoIcon className="mt-px size-3.5 shrink-0" />
            <span>
              This is {item.submittedBy?.name}&apos;s question. Edit it for small fixes; for
              anything bigger, reject it with a reason so they can fix it.
            </span>
          </p>
        ) : null}
        {actionError ? (
          <p role="alert" className="text-xs font-semibold text-pb-red-600">
            {actionError}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          {actions.edit.allowed ? (
            <button
              type="button"
              onClick={() => onEdit(item)}
              disabled={busy}
              className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary}`}
            >
              <PencilIcon className="size-3.5" />
              Edit
            </button>
          ) : null}
          <div className="hidden flex-1 sm:block" />
          {actions.reject.allowed ? (
            <button
              type="button"
              onClick={() => onReject(item)}
              disabled={busy}
              className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.dangerOutline}`}
            >
              Reject
            </button>
          ) : null}
          {actions.submit.allowed ? (
            <button
              type="button"
              onClick={() => onSubmit(item)}
              disabled={busy}
              aria-busy={pendingAction === 'submit'}
              className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.primary}`}
            >
              {pendingAction === 'submit' ? <span className={PB_SPINNER} /> : null}
              Send for review
            </button>
          ) : null}
          {actions.approve.allowed ? (
            <button
              type="button"
              onClick={() => onApprove(item)}
              disabled={busy}
              aria-busy={pendingAction === 'approve'}
              className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.green}`}
            >
              {pendingAction === 'approve' ? <span className={PB_SPINNER} /> : null}
              Approve &amp; publish
            </button>
          ) : null}
        </div>
      </footer>
    </section>
  );
}
