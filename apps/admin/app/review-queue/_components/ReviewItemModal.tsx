'use client';

import type { ReviewQueueItem, StaticRubricCriterion } from '@topsprep/types';
import { rubricForContent } from '@topsprep/types';
import {
  InfoIcon,
  Modal,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_CHIP,
  PB_CHIP_TONE,
  PB_DIALOG_PANEL,
  PB_ICON_BUTTON,
  PB_MODAL_BACKDROP,
  PB_SPINNER,
  PencilIcon,
  RubricPanel,
  XIcon,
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

export interface ReviewItemModalProps {
  /** The question to show; `null` closes the modal. */
  item: ReviewQueueItem | null;
  onClose: () => void;
  onApprove: (item: ReviewQueueItem) => void;
  onReject: (item: ReviewQueueItem) => void;
  onEdit: (item: ReviewQueueItem) => void;
  onSubmit: (item: ReviewQueueItem) => void;
  /** Which action is saving, for its spinner; every button locks meanwhile. */
  pendingAction: ReviewItemPendingAction;
  /** Why the last approve or send-for-review failed, shown above the buttons. */
  actionError: string | null;
  /** Whether the rubric preview (To review/My questions/Rejected, whenever the item has one) may
   *  also be unlocked and edited here — `true` for To review/My questions, `false` for Rejected. */
  canEditRubric: boolean;
  /** Persists a locked-in rubric edit (rejects to leave the panel unlocked so the admin can
   *  retry — the caller is expected to also surface the failure, e.g. via a toast). */
  onSaveRubric: (item: ReviewQueueItem, rubric: StaticRubricCriterion[]) => Promise<void>;
}

/**
 * @description A question in the Review queue, in full: the rejection reason first when it was
 * sent back, then the question, answers and explanation, then who wrote and last edited it. The
 * footer shows only the actions the server allows this person, and says why Approve is missing
 * when it is (their own question, or they made the last edit). Editing someone else's question
 * shows a reminder that bigger changes should be a rejection with a reason instead.
 */
export function ReviewItemModal({
  item,
  onClose,
  onApprove,
  onReject,
  onEdit,
  onSubmit,
  pendingAction,
  actionError,
  canEditRubric,
  onSaveRubric,
}: ReviewItemModalProps): React.JSX.Element {
  // Keep showing the last question while the modal animates closed (`item` is already null).
  const [shown, setShown] = useState(item);
  if (item && item !== shown) setShown(item);

  const [rubricItemId, setRubricItemId] = useState<string | null>(null);
  const [rubricDraft, setRubricDraft] = useState<StaticRubricCriterion[]>([]);
  const [rubricLocked, setRubricLocked] = useState(true);
  const [rubricSaving, setRubricSaving] = useState(false);
  // Re-seed the draft only when switching to a different item — not on every refetch of the same
  // one (e.g. right after a successful save), so an in-progress edit is never clobbered mid-type.
  // Adjusted during render (same pattern as `shown` above), not in an effect, to avoid an extra
  // render pass.
  if (shown && shown.id !== rubricItemId) {
    const base = rubricForContent(shown.content);
    setRubricDraft(base ? structuredClone(base) : []);
    setRubricLocked(true);
    setRubricItemId(shown.id);
  }

  async function handleRubricLockedChange(locked: boolean): Promise<void> {
    if (!locked || !shown) {
      setRubricLocked(locked);
      return;
    }
    setRubricSaving(true);
    try {
      await onSaveRubric(shown, rubricDraft);
      setRubricLocked(true);
    } catch {
      // The caller already surfaced the failure (e.g. a toast) — stay unlocked so they can retry.
    } finally {
      setRubricSaving(false);
    }
  }

  const busy = pendingAction !== null || rubricSaving;
  const { actions } = shown ?? { actions: null };
  const isOthersQuestion = Boolean(shown?.submittedBy && !shown.submittedBy.isYou);
  const rubric = shown && rubricForContent(shown.content);

  return (
    <Modal
      open={item !== null}
      onClose={onClose}
      panelClassName={`${PB_DIALOG_PANEL} flex max-h-[calc(100dvh-2rem)] w-[min(880px,calc(100vw-2rem))] flex-col overflow-hidden`}
      backdropClassName={PB_MODAL_BACKDROP}
    >
      {shown && actions ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-item-title"
          className="flex min-h-0 flex-col"
        >
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-pb-divider px-5 py-4 sm:px-6">
            <div className="flex min-w-0 flex-col gap-2">
              <h2 id="review-item-title" className="text-base font-bold text-pb-ink">
                Review question
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <span
                  className={`${PB_CHIP} ${PB_CHIP_TONE[REVIEW_STATUS_META[shown.status].tone]}`}
                >
                  {REVIEW_STATUS_META[shown.status].label}
                </span>
                <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>{typeLabel(shown)}</span>
                <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>
                  {shown.points} {shown.points === 1 ? 'point' : 'points'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className={`${PB_ICON_BUTTON} size-9`}
            >
              <XIcon className="size-4" />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
            <div className="flex flex-col gap-5">
              {shown.rejection ? (
                <section className="flex flex-col gap-1.5 rounded-2xl border border-pb-red-300 bg-pb-red-50 px-4 py-3">
                  <p className="text-xs font-bold text-pb-red-700">
                    Rejected by {personLabel(shown.rejection.by)} ·{' '}
                    {formatRelative(shown.rejection.at)}
                  </p>
                  <p className="text-sm leading-relaxed whitespace-pre-line text-pb-ink">
                    {shown.rejection.reason}
                  </p>
                </section>
              ) : null}
              <QuestionSection label="Question">
                <p className="text-[15px] leading-relaxed font-semibold whitespace-pre-line text-pb-ink">
                  {shown.question}
                </p>
              </QuestionSection>
              <QuestionContextView context={shown.context} />
              <QuestionContentView content={shown.content} itemId={shown.id} />
              <QuestionSection
                label={shown.type === 'description' ? 'Model answer · explanation' : 'Explanation'}
              >
                {shown.explanation ? (
                  <QuestionProse>{shown.explanation}</QuestionProse>
                ) : (
                  <p className="text-sm text-pb-muted italic">No explanation yet.</p>
                )}
              </QuestionSection>
              <dl className="grid gap-x-4 gap-y-2 rounded-2xl bg-pb-surface-2 px-4 py-3 text-xs sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
                <div>
                  <dt className="text-pb-muted">Topic</dt>
                  <dd className="font-semibold text-pb-ink">
                    {shown.moduleCode} · {shown.topic.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-pb-muted">Written by</dt>
                  <dd className="font-semibold text-pb-ink">{personLabel(shown.submittedBy)}</dd>
                </div>
                <div>
                  <dt className="text-pb-muted">Last edited by</dt>
                  <dd className="font-semibold text-pb-ink">
                    {shown.lastEditedBy ? personLabel(shown.lastEditedBy) : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-pb-muted">Last updated</dt>
                  <dd className="text-pb-ink">{formatDateTime(shown.updatedAt)}</dd>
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
          </div>

          <footer className="flex shrink-0 flex-col gap-3 border-t border-pb-divider px-5 py-4 sm:px-6">
            {shown.status === 'under-review' &&
            !actions.approve.allowed &&
            actions.approve.reason ? (
              <p className="flex items-start gap-2 text-xs text-pb-muted">
                <InfoIcon className="mt-px size-3.5 shrink-0" />
                <span>{actions.approve.reason}</span>
              </p>
            ) : null}
            {actions.edit.allowed && isOthersQuestion ? (
              <p className="flex items-start gap-2 text-xs text-pb-muted">
                <InfoIcon className="mt-px size-3.5 shrink-0" />
                <span>
                  This is {shown.submittedBy?.name}&apos;s question. Edit it for small fixes; for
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
                  onClick={() => onEdit(shown)}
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
                  onClick={() => onReject(shown)}
                  disabled={busy}
                  className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.dangerOutline}`}
                >
                  Reject
                </button>
              ) : null}
              {actions.submit.allowed ? (
                <button
                  type="button"
                  onClick={() => onSubmit(shown)}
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
                  onClick={() => onApprove(shown)}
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
        </div>
      ) : null}
    </Modal>
  );
}
