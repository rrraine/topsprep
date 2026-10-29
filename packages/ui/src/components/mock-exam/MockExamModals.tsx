'use client';

import { ExclamationTriangleIcon } from '../icons/ExclamationTriangleIcon';
import { Modal } from '../Modal';

// ---------------------------------------------------------------------------
// Exit confirmation
// ---------------------------------------------------------------------------

export interface MockExamExitModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/**
 * @description Confirms leaving mid-attempt. Copy deliberately hedges on the exact consequence
 * ("may be lost or may count as incomplete") rather than asserting specific save/scoring behavior
 * that hasn't been confirmed with the team — see the Mock Exam UI brief.
 */
export function MockExamExitModal({
  open,
  onClose,
  onConfirm,
}: MockExamExitModalProps): React.JSX.Element {
  return (
    <Modal
      open={open}
      onClose={onClose}
      panelClassName="flex w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border border-pb-border bg-pb-surface"
    >
      <div className="flex flex-col items-center px-6 pt-8 pb-2 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-pb-red-50">
          <ExclamationTriangleIcon className="size-7 text-pb-red-600" />
        </div>
        <p className="pt-4 text-lg font-bold text-pb-ink">Exit Mock Exam?</p>
        <p className="pt-1.5 text-sm text-pb-muted">
          Leaving now may lose your progress on the current timer, or your attempt may count as
          incomplete. This isn&apos;t like Study Area or Zen Mode, where progress saves per item.
        </p>
      </div>

      <div className="flex flex-col gap-2 px-6 pt-4 pb-6">
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-xl bg-pb-red-600 py-2.5 text-sm font-semibold text-pb-surface transition-colors duration-150 hover:bg-pb-red-700 active:scale-[0.98]"
        >
          Exit Mock Exam
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-pb-border py-2.5 text-sm font-medium text-pb-ink transition-colors duration-150 hover:bg-pb-surface-2 active:scale-[0.98]"
        >
          Cancel
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Submit confirmation
// ---------------------------------------------------------------------------

export interface MockExamSubmitModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
  readonly unansweredCount: number;
  readonly totalQuestions: number;
  readonly submitting?: boolean;
}

/**
 * @description Confirms submission, surfacing the unanswered count (from the same
 * Answered/Flagged tracking the sidebar uses) when there is one, since submitting with gaps is
 * common and easy to do by accident.
 */
export function MockExamSubmitModal({
  open,
  onClose,
  onConfirm,
  unansweredCount,
  totalQuestions,
  submitting = false,
}: MockExamSubmitModalProps): React.JSX.Element {
  const hasUnanswered = unansweredCount > 0;

  return (
    <Modal
      open={open}
      onClose={submitting ? () => {} : onClose}
      closeOnBackdropClick={!submitting}
      panelClassName="flex w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border border-pb-border bg-pb-surface"
    >
      <div className="flex flex-col items-center px-6 pt-8 pb-2 text-center">
        <div
          className={`flex size-14 items-center justify-center rounded-full ${
            hasUnanswered ? 'bg-pb-red-50' : 'bg-pb-green-50'
          }`}
        >
          <ExclamationTriangleIcon
            className={`size-7 ${hasUnanswered ? 'text-pb-red-700' : 'text-pb-green-700'}`}
          />
        </div>
        <p className="pt-4 text-lg font-bold text-pb-ink">Submit Exam?</p>
        <p className="pt-1.5 text-sm text-pb-muted">
          {hasUnanswered ? (
            <>
              You have{' '}
              <span className="font-semibold text-pb-red-700">
                {unansweredCount} unanswered question{unansweredCount === 1 ? '' : 's'}
              </span>{' '}
              out of {totalQuestions}. Submit anyway?
            </>
          ) : (
            `You've answered all ${totalQuestions} questions. Once submitted, you can't make further changes.`
          )}
        </p>
      </div>

      <div className="flex flex-col gap-2 px-6 pt-4 pb-6">
        <button
          type="button"
          onClick={onConfirm}
          disabled={submitting}
          className="rounded-xl bg-pb-ink py-2.5 text-sm font-semibold text-pb-surface transition-colors duration-150 hover:bg-pb-ink-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Submitting…' : 'Submit Exam'}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-xl border border-pb-border py-2.5 text-sm font-medium text-pb-ink transition-colors duration-150 hover:bg-pb-surface-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          Keep Reviewing
        </button>
      </div>
    </Modal>
  );
}
