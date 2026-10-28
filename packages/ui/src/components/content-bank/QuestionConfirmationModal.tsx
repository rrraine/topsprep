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
      panelClassName="flex w-full max-w-[384px] flex-col overflow-hidden rounded-[24px] border border-pb-border bg-pb-surface shadow-pb-modal"
      backdropClassName="bg-[rgba(var(--pb-shade),0.32)]"
    >
      <div className="flex flex-col items-center px-6 pt-8 pb-2 text-center">
        <div
          className={`flex size-16 items-center justify-center rounded-full ${
            isSuccess ? 'bg-pb-green-50' : 'bg-pb-red-50'
          }`}
        >
          {isSuccess ? (
            <CheckCircleIcon className="size-8 text-pb-green-700" />
          ) : (
            <XCircleIcon className="size-8 text-pb-red-600" />
          )}
        </div>
        <p className="pt-4 text-lg font-bold text-pb-ink">
          {isSuccess ? 'Question Added!' : "Couldn't Add Question"}
        </p>
        <p className="pt-1.5 text-sm text-pb-muted">
          {isSuccess
            ? 'The question has been saved to the Content Bank and is ready for review or publishing.'
            : "Something went wrong while saving to the Content Bank. Your answers weren't lost — try again."}
        </p>
      </div>

      {isSuccess ? (
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-pb-surface-3 p-3 text-center">
              <p className="text-xs text-pb-muted">Status</p>
              <span className="mt-1 inline-block rounded-full bg-pb-green-50 px-2.5 py-1 text-xs font-semibold text-pb-green-700">
                {STATUS_LABEL[status]}
              </span>
            </div>
            <div className="rounded-xl bg-pb-surface-3 p-3 text-center">
              <p className="text-xs text-pb-muted">Next step</p>
              <p className="mt-1 text-xs font-semibold text-pb-ink">Review & Publish</p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2 px-6 pt-4 pb-6">
        {isSuccess ? (
          <button
            type="button"
            onClick={onAddAnother}
            className="pb-hit flex items-center justify-center gap-2 rounded-full border-[1.5px] border-pb-ink py-2.5 text-sm font-semibold text-pb-ink transition-[background-color] duration-200 hover:bg-pb-surface-3"
          >
            <PlusIcon className="size-3.5" />
            Add Another Question
          </button>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full bg-pb-ink py-2.5 text-sm font-semibold text-pb-surface transition-[background-color] duration-200 hover:bg-pb-ink-hover"
          >
            Try Again
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className={
            isSuccess
              ? 'rounded-full bg-pb-ink py-2.5 text-sm font-semibold text-pb-surface transition-[background-color] duration-200 hover:bg-pb-ink-hover'
              : 'pb-hit rounded-full border-[1.5px] border-pb-ink py-2.5 text-sm font-semibold text-pb-ink transition-[background-color] duration-200 hover:bg-pb-surface-3'
          }
        >
          {isSuccess ? 'Done' : 'Cancel'}
        </button>
      </div>
    </Modal>
  );
}
