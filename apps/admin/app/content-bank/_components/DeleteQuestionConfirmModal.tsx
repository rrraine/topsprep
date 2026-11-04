'use client';

import type { ContentBankStatus } from '@topsprep/types';
import {
  ExclamationTriangleIcon,
  Modal,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_DIALOG_PANEL,
  PB_MODAL_BACKDROP,
  PB_SPINNER,
} from '@topsprep/ui';
import { useState } from 'react';
import { deleteContentBankItem } from '../../../lib/content-bank-api';
import { QUESTION_STATUS_META } from '../../constants/content-bank.constant';

/** The question the admin asked to delete. */
export interface DeleteQuestionTarget {
  id: string;
  question: string;
  topic: string;
  status: ContentBankStatus;
}

export interface DeleteQuestionConfirmModalProps {
  /** The question to confirm; `null` closes the modal. */
  target: DeleteQuestionTarget | null;
  /** Kept the question (Cancel, Escape, backdrop) or the delete failed and they gave up. */
  onCancel: () => void;
  /** The question was deleted on the server. */
  onDeleted: (target: DeleteQuestionTarget) => void;
}

/**
 * @description "Delete this question?" before anything is removed. Names the question, its topic
 * and status, says it can't be undone, and makes keeping it the easy choice: Keep question is the
 * primary button, Delete is the red one. While deleting, both buttons lock and closing is
 * blocked. A refusal from the server (e.g. students already answered it) is shown in place.
 * @param props - The question to delete and the page's handlers.
 */
export function DeleteQuestionConfirmModal({
  target,
  onCancel,
  onDeleted,
}: DeleteQuestionConfirmModalProps): React.JSX.Element {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Keep showing the last question while the modal animates closed (`target` is already null),
  // and clear a previous question's error when a new one opens.
  const [shown, setShown] = useState(target);
  if (target && target !== shown) {
    setShown(target);
    setError(null);
  }

  const handleDelete = async (): Promise<void> => {
    if (!target) return;
    setIsDeleting(true);
    setError(null);
    try {
      await deleteContentBankItem(target.id);
      onDeleted(target);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't delete this question.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleClose = (): void => {
    if (!isDeleting) onCancel();
  };

  return (
    <Modal
      open={target !== null}
      onClose={handleClose}
      closeOnBackdropClick={!isDeleting}
      panelClassName={`${PB_DIALOG_PANEL} w-[min(420px,calc(100vw-2rem))]`}
      backdropClassName={PB_MODAL_BACKDROP}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-question-title"
        aria-describedby="delete-question-description"
        className="flex flex-col gap-4 px-6 pt-7 pb-6"
      >
        <div className="flex size-12 items-center justify-center rounded-full bg-pb-red-50">
          <ExclamationTriangleIcon className="size-6 text-pb-red-600" />
        </div>
        <div className="flex flex-col gap-1.5">
          <h2 id="delete-question-title" className="text-lg font-bold text-pb-ink">
            Delete this question?
          </h2>
          <p id="delete-question-description" className="text-sm text-pb-muted">
            It will be removed from the Content Bank for everyone. This can&apos;t be undone. The
            other admins will be notified.
          </p>
        </div>

        {shown ? (
          <div className="flex flex-col gap-1 rounded-2xl bg-pb-surface-3 px-4 py-3">
            <p className="line-clamp-3 text-sm font-semibold text-pb-ink">{shown.question}</p>
            <p className="text-xs text-pb-muted">
              {shown.topic} · {QUESTION_STATUS_META[shown.status].label}
            </p>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-xs font-semibold text-pb-red-600">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleClose}
            disabled={isDeleting}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.md} ${PB_BUTTON_VARIANT.primary}`}
            autoFocus
          >
            Keep question
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={isDeleting}
            aria-busy={isDeleting}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.md} ${PB_BUTTON_VARIANT.danger}`}
          >
            {isDeleting ? <span className={PB_SPINNER} /> : null}
            {isDeleting ? 'Deleting…' : 'Delete question'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
