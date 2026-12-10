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
import { QUESTION_STATUS_META } from '../../constants/content-bank.constant';

/** What the admin asked to do to the ticked questions. */
export type BulkActionRequest = { kind: 'delete' } | { kind: 'status'; status: ContentBankStatus };

export interface BulkActionConfirmModalProps {
  /** The action to confirm; `null` closes the modal. */
  request: BulkActionRequest | null;
  /** How many questions are ticked. */
  count: number;
  onCancel: () => void;
  /** Runs the action. Throws to keep the modal open and show why. */
  onConfirm: (request: BulkActionRequest) => Promise<void>;
}

/** The title, explanation and button wording for one kind of bulk action. */
function describeRequest(
  request: BulkActionRequest,
  count: number,
): { title: string; body: string; confirm: string; busy: string; destructive: boolean } {
  const noun = `${count} question${count === 1 ? '' : 's'}`;
  if (request.kind === 'delete') {
    return {
      title: `Delete ${noun}?`,
      body: "They'll be removed from the Content Bank for everyone. This can't be undone. Any that students have already answered are skipped. The other admins get one notice.",
      confirm: `Delete ${noun}`,
      busy: 'Deleting…',
      destructive: true,
    };
  }
  const to = QUESTION_STATUS_META[request.status].label;
  return {
    title: `Move ${noun} to ${to}?`,
    body:
      request.status === 'published'
        ? "Approved questions go live for students. A question you wrote yourself can't be approved by you, so it's skipped. The other admins get one notice."
        : "Any that can't make this move (for example, ones already published) are skipped and listed afterwards. The other admins get one notice.",
    confirm: `Move ${noun}`,
    busy: 'Moving…',
    destructive: false,
  };
}

/**
 * @description "Are you sure?" before a bulk move or delete. Says how many questions it covers and
 * what will be skipped, and makes backing out the easy choice (Cancel is the primary button for a
 * delete). While the request runs both buttons lock and closing is blocked; if the whole request
 * fails the reason shows in place and the admin can try again.
 * @param props - The pending action, the selection size and the page's handlers.
 */
export function BulkActionConfirmModal({
  request,
  count,
  onCancel,
  onConfirm,
}: BulkActionConfirmModalProps): React.JSX.Element {
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Keep the last wording while the modal animates closed (`request` is already null), and clear
  // a previous attempt's error when a new request opens.
  const [shown, setShown] = useState(request);
  if (request && request !== shown) {
    setShown(request);
    setError(null);
  }
  const text = shown ? describeRequest(shown, count) : null;

  const handleConfirm = async (): Promise<void> => {
    if (!request) return;
    setIsRunning(true);
    setError(null);
    try {
      await onConfirm(request);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't finish this action.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleClose = (): void => {
    if (!isRunning) onCancel();
  };

  return (
    <Modal
      open={request !== null}
      onClose={handleClose}
      closeOnBackdropClick={!isRunning}
      panelClassName={`${PB_DIALOG_PANEL} w-[min(420px,calc(100vw-2rem))]`}
      backdropClassName={PB_MODAL_BACKDROP}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="bulk-action-title"
        aria-describedby="bulk-action-description"
        className="flex flex-col gap-4 px-6 pt-7 pb-6"
      >
        {text?.destructive ? (
          <div className="flex size-12 items-center justify-center rounded-full bg-pb-red-50">
            <ExclamationTriangleIcon className="size-6 text-pb-red-600" />
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <h2 id="bulk-action-title" className="text-lg font-bold text-pb-ink">
            {text?.title}
          </h2>
          <p id="bulk-action-description" className="text-sm text-pb-muted">
            {text?.body}
          </p>
        </div>

        {error ? (
          <p role="alert" className="text-xs font-semibold text-pb-red-600">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleClose}
            disabled={isRunning}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.md} ${
              text?.destructive ? PB_BUTTON_VARIANT.primary : PB_BUTTON_VARIANT.secondary
            }`}
            autoFocus={text?.destructive}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={isRunning}
            aria-busy={isRunning}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.md} ${
              text?.destructive ? PB_BUTTON_VARIANT.danger : PB_BUTTON_VARIANT.primary
            }`}
          >
            {isRunning ? <span className={PB_SPINNER} /> : null}
            {isRunning ? text?.busy : text?.confirm}
          </button>
        </div>
      </div>
    </Modal>
  );
}
