'use client';

import { PbDialog } from '../pebble/PbDialog';

const KEEP_BUTTON_CLASS =
  'h-[42px] rounded-full border-[1.5px] border-pb-green-700 bg-pb-green-700 px-[22px] text-[13px] font-semibold text-pb-surface transition-colors duration-200 hover:border-pb-green-800 hover:bg-pb-green-800 disabled:cursor-not-allowed disabled:opacity-60';
const CONFIRM_BUTTON_CLASS =
  'h-[42px] rounded-full border-[1.5px] border-pb-red-600 bg-pb-red-600 px-[22px] text-[13px] font-semibold text-pb-surface transition-colors duration-200 hover:border-pb-red-700 hover:bg-pb-red-700 disabled:cursor-not-allowed disabled:opacity-60';

// ---------------------------------------------------------------------------
// Exit confirmation
// ---------------------------------------------------------------------------

export interface MockExamExitModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/**
 * @description "Quit the mock exam?" (prototype `exitAsk`, mock mode), with "Keep going" as the
 * safe green action and "Quit exam" in red. The body states what actually happens here rather
 * than the prototype's "answers will be discarded": the attempt stays open with its answers
 * saved, and the server-side deadline keeps running and auto-submits it.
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
      description="Your answers so far are saved, but the timer can't be paused — it keeps running while you're away, and the exam is submitted automatically when time runs out."
      footer={
        <>
          <button type="button" onClick={onClose} className={KEEP_BUTTON_CLASS}>
            Keep going
          </button>
          <button type="button" onClick={onConfirm} className={CONFIRM_BUTTON_CLASS}>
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
  readonly submitting?: boolean;
}

/**
 * @description The unanswered-questions submit dialog (prototype `finishAsk`, mock mode): "Submit
 * with N questions unanswered?", "Keep working" / "Submit anyway". Only shown when something is
 * unanswered — with every question answered, Finish session submits straight away.
 */
export function MockExamSubmitModal({
  open,
  onClose,
  onConfirm,
  unansweredCount,
  submitting = false,
}: MockExamSubmitModalProps): React.JSX.Element {
  return (
    <PbDialog
      open={open}
      onClose={submitting ? () => {} : onClose}
      closeOnBackdropClick={!submitting}
      title={`Submit with ${unansweredCount} ${unansweredCount === 1 ? 'question' : 'questions'} unanswered?`}
      description="Unanswered questions are scored as incorrect. You can't change your answers after submitting."
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className={KEEP_BUTTON_CLASS}
          >
            Keep working
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className={CONFIRM_BUTTON_CLASS}
          >
            {submitting ? 'Submitting…' : 'Submit anyway'}
          </button>
        </>
      }
    />
  );
}
