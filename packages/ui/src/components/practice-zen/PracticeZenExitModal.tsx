'use client';

import { InfoIcon } from '../icons/InfoIcon';
import { Modal } from '../Modal';

export interface PracticeZenExitModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/**
 * @description Confirms leaving a Study Area/Zen Mode session. Lighter copy than Mock Exam's exit
 * modal (`<MockExamExitModal />`) since every answer autosaves per item here — there's no timer
 * or attempt state at risk, just a reminder that this ends the session.
 */
export function PracticeZenExitModal({
  open,
  onClose,
  onConfirm,
}: PracticeZenExitModalProps): React.JSX.Element {
  return (
    <Modal
      open={open}
      onClose={onClose}
      panelClassName="flex w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border border-pb-border bg-pb-surface"
    >
      <div className="flex flex-col items-center px-6 pt-8 pb-2 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-pb-green-100">
          <InfoIcon className="size-7 text-pb-green-700" />
        </div>
        <p className="pt-4 text-lg font-bold text-pb-ink">Finish Session?</p>
        <p className="pt-1.5 text-sm text-pb-muted">
          Your answers are saved as you go, so nothing is lost — you can pick this session back up
          later.
        </p>
      </div>

      <div className="flex flex-col gap-2 px-6 pt-4 pb-6">
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-xl bg-pb-green-700 py-2.5 text-sm font-semibold text-pb-surface transition-colors duration-150 hover:bg-pb-green-800 active:scale-[0.98]"
        >
          Finish Session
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
