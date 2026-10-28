'use client';

import type { ReviewQueueItem } from '@topsprep/types';
import { REJECTION_REASON_MAX_LENGTH, REJECTION_REASON_MIN_LENGTH } from '@topsprep/types';
import {
  Modal,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_DIALOG_PANEL,
  PB_FIELD_ERROR,
  PB_LABEL,
  PB_MODAL_BACKDROP,
  PB_SPINNER,
  PB_TEXTAREA,
} from '@topsprep/ui';
import { useState } from 'react';

export interface RejectQuestionModalProps {
  /** The question to reject; `null` closes the modal. */
  target: ReviewQueueItem | null;
  onCancel: () => void;
  /** Saves the rejection. Throw to keep the modal open and show the error. */
  onConfirm: (reason: string) => Promise<void>;
}

/**
 * @description Asks why before rejecting. The reason goes to the question's author so they know
 * what to fix, so it's required (10 to 1,000 characters). Keeps the typed reason if saving fails.
 */
export function RejectQuestionModal({
  target,
  onCancel,
  onConfirm,
}: RejectQuestionModalProps): React.JSX.Element {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Keep showing the last question while closing, and start blank for each new one.
  const [shown, setShown] = useState(target);
  if (target && target !== shown) {
    setShown(target);
    setReason('');
    setTouched(false);
    setError(null);
  }

  const trimmed = reason.trim();
  const tooShort = trimmed.length < REJECTION_REASON_MIN_LENGTH;
  const author = shown?.submittedBy;

  const handleConfirm = async (): Promise<void> => {
    setTouched(true);
    if (tooShort || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onConfirm(trimmed);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't reject this question.");
    } finally {
      setSaving(false);
    }
  };

  const handleClose = (): void => {
    if (!saving) onCancel();
  };

  return (
    <Modal
      open={target !== null}
      onClose={handleClose}
      closeOnBackdropClick={!saving}
      panelClassName={`${PB_DIALOG_PANEL} w-[min(520px,calc(100vw-2rem))]`}
      backdropClassName={PB_MODAL_BACKDROP}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-question-title"
        className="flex flex-col gap-4 px-6 pt-6 pb-6"
      >
        <div className="flex flex-col gap-1.5">
          <h2 id="reject-question-title" className="text-lg font-bold text-pb-ink">
            Reject this question?
          </h2>
          <p className="text-sm text-pb-muted">
            {author
              ? `${author.isYou ? 'You' : author.name} will see your reason and can fix the question, then send it for review again.`
              : 'This question came from the AI generator. Your reason stays with it, so whoever picks it up knows what to fix.'}
          </p>
        </div>

        {shown ? (
          <p className="line-clamp-3 rounded-2xl bg-pb-surface-3 px-4 py-3 text-sm font-semibold text-pb-ink">
            {shown.question}
          </p>
        ) : null}

        <label className="flex flex-col gap-1.5">
          <span className={PB_LABEL}>What needs fixing?</span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            onBlur={() => setTouched(true)}
            maxLength={REJECTION_REASON_MAX_LENGTH}
            rows={5}
            placeholder="E.g. Two options are both correct. Replace option C, or explain why B is better."
            aria-invalid={touched && tooShort}
            aria-describedby="reject-reason-help"
            className={`${PB_TEXTAREA} aria-[invalid=true]:border-pb-red-600`}
            autoFocus
          />
          <span id="reject-reason-help" className="flex justify-between gap-3 pl-3.5">
            {touched && tooShort ? (
              <span role="alert" className={`${PB_FIELD_ERROR} pl-0`}>
                Write at least {REJECTION_REASON_MIN_LENGTH} characters so the author knows what to
                change.
              </span>
            ) : (
              <span className="text-xs text-pb-muted">Be specific: say what to change.</span>
            )}
            <span className="shrink-0 text-xs text-pb-faint tabular-nums">
              {reason.length}/{REJECTION_REASON_MAX_LENGTH}
            </span>
          </span>
        </label>

        {error ? (
          <p role="alert" className="text-xs font-semibold text-pb-red-600">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.md} ${PB_BUTTON_VARIANT.secondary}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={saving}
            aria-busy={saving}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.md} ${PB_BUTTON_VARIANT.danger}`}
          >
            {saving ? <span className={PB_SPINNER} /> : null}
            {saving ? 'Rejecting…' : 'Reject question'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
