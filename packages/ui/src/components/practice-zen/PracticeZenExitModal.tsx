'use client';

import { PbDialog } from '../pebble/PbDialog';

export interface PracticeZenExitModalProps {
  readonly open: boolean;
  readonly unansweredCount: number;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/**
 * @description End-session confirmation (SCREEN_SPECS.md §S7b, `screenshots/13-finish-confirm-
 * dialog.jpg`): plain title, an unanswered-question-count warning, and two side-by-side buttons —
 * green-outline "Keep working" (safe) and danger-filled "End session" (destructive). Every
 * answer still autosaves per item, same as before. Note: §S7 separately specs a distinct "Leave
 * Zen Mode?" wording for the exit button (vs. this end-session wording) — not split out yet,
 * tracked for the Zen/Mock Exam template pass.
 */
export function PracticeZenExitModal({
  open,
  unansweredCount,
  onClose,
  onConfirm,
}: PracticeZenExitModalProps): React.JSX.Element {
  return (
    <PbDialog
      open={open}
      onClose={onClose}
      title="Are you sure you want to end?"
      description={
        unansweredCount > 0
          ? `You have ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'}. Unanswered questions are scored as incorrect, and you can't change answers after ending.`
          : "You've answered every question. You can't change your answers after ending."
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-full border-[1.5px] border-pb-green-700 bg-pb-green-700 px-[22px] text-[14px] font-bold text-pb-surface transition-colors duration-200 hover:border-pb-green-800 hover:bg-pb-green-800"
          >
            Keep working
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 rounded-full border-[1.5px] border-pb-red-600 bg-pb-red-600 px-[22px] text-[14px] font-bold text-pb-surface transition-colors duration-200 hover:bg-pb-red-700 hover:border-pb-red-700"
          >
            End session
          </button>
        </>
      }
    />
  );
}
