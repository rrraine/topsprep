'use client';

import { PbDialog } from '../pebble/PbDialog';

// ---------------------------------------------------------------------------
// Exit confirmation
// ---------------------------------------------------------------------------

export interface MockExamExitModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/**
 * @description Confirms leaving mid-attempt (SCREEN_SPECS.md §S8: "Quit the mock exam?"), on the
 * same plain-dialog/side-by-side-buttons shape as every other finish/exit dialog
 * (`screenshots/13-finish-confirm-dialog.jpg`). Copy deliberately hedges on the exact consequence
 * ("may be lost or may count as incomplete") rather than asserting specific save/scoring behavior
 * that hasn't been confirmed with the team — see the Mock Exam UI brief.
 */
export function MockExamExitModal({
  open,
  onClose,
  onConfirm,
}: MockExamExitModalProps): React.JSX.Element {
  return (
    <PbDialog
      open={open}
      onClose={onClose}
      title="Quit the mock exam?"
      description="Leaving now may lose your progress on the current timer, or your attempt may count as incomplete. This isn't like Study Area or Zen Mode, where progress saves per item."
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-full border-[1.5px] border-pb-green-700 px-[22px] text-[14px] font-bold text-pb-green-700 transition-colors duration-200 hover:bg-pb-green-50"
          >
            Keep working
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 rounded-full border-[1.5px] border-pb-red-600 bg-pb-red-600 px-[22px] text-[14px] font-bold text-pb-surface transition-colors duration-200 hover:bg-pb-red-700 hover:border-pb-red-700"
          >
            Quit exam
          </button>
        </>
      }
    />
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
 * @description Confirms submission (SCREEN_SPECS.md §S8's "unanswered-questions submit dialog"),
 * surfacing the unanswered count (from the same Answered/Flagged tracking the sidebar uses) when
 * there is one, since submitting with gaps is common and easy to do by accident. Same title/button
 * wording as Diagnostic's finish dialog (§S7b) for consistency across test modes.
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
    <PbDialog
      open={open}
      onClose={submitting ? () => {} : onClose}
      closeOnBackdropClick={!submitting}
      title="Are you sure you want to finish?"
      description={
        hasUnanswered
          ? `You have ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'} out of ${totalQuestions}. Unanswered questions are scored as incorrect, and you can't change answers after finishing.`
          : `You've answered all ${totalQuestions} questions. You can't change your answers after finishing.`
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-12 rounded-full border-[1.5px] border-pb-green-700 px-[22px] text-[14px] font-bold text-pb-green-700 transition-colors duration-200 hover:bg-pb-green-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Keep working
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="h-12 rounded-full border-[1.5px] border-pb-red-600 bg-pb-red-600 px-[22px] text-[14px] font-bold text-pb-surface transition-colors duration-200 hover:bg-pb-red-700 hover:border-pb-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Finishing…' : 'Finish session'}
          </button>
        </>
      }
    />
  );
}
