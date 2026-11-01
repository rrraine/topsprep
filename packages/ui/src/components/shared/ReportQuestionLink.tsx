'use client';

import { useState } from 'react';
import { PbButton } from '../pebble/PbButton';
import { PbDialog } from '../pebble/PbDialog';

export type QuestionReportReason = 'wrong-answer' | 'unclear' | 'typo' | 'other';

export interface QuestionReport {
  reason: QuestionReportReason;
  /** What the student wrote; may be empty. */
  details: string;
}

/** Called when the student sends a report. The host adds which question it was. Rejecting shows
 * an error in the dialog. */
export type OnReportQuestion = (report: QuestionReport) => Promise<void>;

export const QUESTION_REPORT_REASONS: ReadonlyArray<{ id: QuestionReportReason; label: string }> = [
  { id: 'wrong-answer', label: 'Wrong answer key' },
  { id: 'unclear', label: 'Unclear question' },
  { id: 'typo', label: 'Typo or formatting' },
  { id: 'other', label: 'Something else' },
];

/** Leaves room in the backend's 2,000-character description for the question details the host
 * adds in front. */
export const QUESTION_REPORT_DETAILS_MAX = 1500;

export interface ReportQuestionLinkProps {
  onReport: OnReportQuestion;
  className?: string;
}

/**
 * @description The underlined "Report this question" link shown under a question's answers. It
 * opens a dialog where the student picks a reason and can add details. Once a report is sent, the
 * link reads "Reported — thanks" for that question. Mount it with the question's id as `key` so
 * that state starts fresh on each question.
 * @param props - The send callback and optional extra classes.
 */
export function ReportQuestionLink({
  onReport,
  className = '',
}: ReportQuestionLinkProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<QuestionReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function close(): void {
    if (sending) return;
    setOpen(false);
    setError(null);
  }

  async function handleSend(): Promise<void> {
    if (!reason || sending) return;
    setSending(true);
    setError(null);
    try {
      await onReport({ reason, details: details.trim() });
      setSent(true);
      setOpen(false);
    } catch {
      setError("Couldn't send your report. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={`flex justify-start ${className}`}>
      {sent ? (
        <span className="text-[12px] text-pb-muted" role="status">
          Reported — thanks
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-[12px] font-medium text-pb-muted underline underline-offset-[3px] transition-colors duration-200 hover:text-pb-ink"
        >
          Report this question
        </button>
      )}

      <PbDialog
        open={open}
        onClose={close}
        title="Report this question"
        description="Tell us what's wrong. An admin will review it."
        footer={
          <>
            <PbButton type="button" variant="secondary" size="md" onClick={close}>
              Cancel
            </PbButton>
            <PbButton
              type="button"
              variant="primary"
              size="md"
              busy={sending}
              disabled={!reason}
              onClick={() => void handleSend()}
            >
              Send report
            </PbButton>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div role="radiogroup" aria-label="What's wrong?" className="flex flex-wrap gap-2">
            {QUESTION_REPORT_REASONS.map((option) => {
              const chosen = reason === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  onClick={() => setReason(option.id)}
                  className={`h-9 rounded-full border px-3.5 text-[12px] font-semibold transition-colors duration-200 ${
                    chosen
                      ? 'border-pb-ink bg-pb-ink text-pb-surface'
                      : 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="report-question-details"
              className="text-[12px] font-semibold text-pb-ink"
            >
              Details <span className="font-normal text-pb-muted">(optional)</span>
            </label>
            <textarea
              id="report-question-details"
              value={details}
              maxLength={QUESTION_REPORT_DETAILS_MAX}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="e.g. Option B is also correct because…"
              className="min-h-[96px] resize-y rounded-[14px] border border-pb-border bg-pb-surface px-4 py-3 text-[13px] leading-relaxed text-pb-ink outline-none placeholder:text-pb-faint focus:border-pb-ink"
            />
          </div>

          {error ? (
            <p role="alert" className="text-[12px] text-pb-red-600">
              {error}
            </p>
          ) : null}
        </div>
      </PbDialog>
    </div>
  );
}
