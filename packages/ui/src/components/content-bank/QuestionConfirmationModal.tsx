'use client';

import type { ContentBankStatus } from '@topsprep/types';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { XCircleIcon } from '../icons/XCircleIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { Modal } from '../Modal';

const STATUS_LABEL: Record<ContentBankStatus, string> = {
  draft: 'Draft',
  'under-review': 'Under Review',
  published: 'Published',
};

export interface QuestionConfirmationModalProps {
  open: boolean;
  onClose: () => void;
  /** `success` shows the saved item's status; `error` offers a retry instead. */
  variant: 'success' | 'error';
  status?: ContentBankStatus;
  onAddAnother: () => void;
  onRetry: () => void;
}

/**
 * @description Confirmation shown after an Add Question submit resolves. Success mirrors the
 * Figma "Question Added!" state (status pill + "Review & Publish" next step, since a freshly
 * authored item still has to clear `review-queue/` before it's live). Error is this project's own
 * addition — Figma only designed the happy path — styled to match: same shell, red palette,
 * "Try Again" reopens the editor pre-filled with what was just submitted instead of losing it.
 * @param props - Open state, which variant to render, the saved item's status, and the two
 * follow-up actions (add another / retry) plus close.
 */
export function QuestionConfirmationModal({
  open,
  onClose,
  variant,
  status = 'draft',
  onAddAnother,
  onRetry,
}: QuestionConfirmationModalProps): React.JSX.Element {
  const isSuccess = variant === 'success';

  return (
    <Modal
      open={open}
      onClose={onClose}
      panelClassName="flex w-full max-w-[384px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
    >
      <div className="flex flex-col items-center px-6 pt-8 pb-2 text-center">
        <div
          className={`flex size-16 items-center justify-center rounded-full ${
            isSuccess ? 'bg-[#fef9eb]' : 'bg-[#fef2f2]'
          }`}
        >
          {isSuccess ? (
            <CheckCircleIcon className="size-8 text-[#f5b731]" />
          ) : (
            <XCircleIcon className="size-8 text-[#ef4444]" />
          )}
        </div>
        <p className="pt-4 font-heading text-lg font-bold text-[#101828]">
          {isSuccess ? 'Question Added!' : "Couldn't Add Question"}
        </p>
        <p className="pt-1.5 text-sm text-[#6a7282]">
          {isSuccess
            ? 'The question has been saved to the Content Bank and is ready for review or publishing.'
            : "Something went wrong while saving to the Content Bank. Your answers weren't lost — try again."}
        </p>
      </div>

      {isSuccess ? (
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#faf8f2] p-3 text-center">
              <p className="text-xs text-[#99a1af]">Status</p>
              <span className="mt-1 inline-block rounded-full bg-[#fef9eb] px-2.5 py-1 text-xs font-semibold text-[#c9940a]">
                {STATUS_LABEL[status]}
              </span>
            </div>
            <div className="rounded-xl bg-[#faf8f2] p-3 text-center">
              <p className="text-xs text-[#99a1af]">Next step</p>
              <p className="mt-1 text-xs font-semibold text-[#364153]">Review & Publish</p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2 px-6 pt-4 pb-6">
        {isSuccess ? (
          <button
            type="button"
            onClick={onAddAnother}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#e5e7eb] py-2.5 text-sm font-medium text-[#364153] hover:bg-[#f9fafb]"
          >
            <PlusIcon className="size-3.5" />
            Add Another Question
          </button>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-xl bg-[#f5b731] py-2.5 text-sm font-semibold text-[#101828] hover:brightness-95"
          >
            Try Again
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className={
            isSuccess
              ? 'rounded-xl bg-[#f5b731] py-2.5 text-sm font-semibold text-[#101828] hover:brightness-95'
              : 'rounded-xl border border-[#e5e7eb] py-2.5 text-sm font-medium text-[#364153] hover:bg-[#f9fafb]'
          }
        >
          {isSuccess ? 'Done' : 'Cancel'}
        </button>
      </div>
    </Modal>
  );
}
