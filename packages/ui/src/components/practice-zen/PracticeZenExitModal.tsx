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
      panelClassName="flex w-full max-w-[400px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
    >
      <div className="flex flex-col items-center px-6 pt-8 pb-2 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-[#eff6ff]">
          <InfoIcon className="size-7 text-[#155dfc]" />
        </div>
        <p className="pt-4 font-heading text-lg font-bold text-[#101828]">Finish Session?</p>
        <p className="pt-1.5 text-sm text-[#6a7282]">
          Your answers are saved as you go, so nothing is lost — you can pick this session back up
          later.
        </p>
      </div>

      <div className="flex flex-col gap-2 px-6 pt-4 pb-6">
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-xl bg-navy py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-navy-dark active:scale-[0.98]"
        >
          Finish Session
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[#e5e7eb] py-2.5 text-sm font-medium text-[#364153] transition-colors duration-150 hover:bg-[#f9fafb] active:scale-[0.98]"
        >
          Cancel
        </button>
      </div>
    </Modal>
  );
}
