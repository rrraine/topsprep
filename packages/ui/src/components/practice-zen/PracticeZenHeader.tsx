'use client';

import { ClockIcon } from '../icons/ClockIcon';
import { PebbleMarkIcon } from '../icons/PebbleMarkIcon';
import { XIcon } from '../icons/XIcon';
import { formatCountdown } from '../mock-exam/MockExamHeader';

/** One dot's state in the top bar's per-question progress strip
 * (`screenshots/14-zen-question.jpg`/`40-readonly-question.jpg`). `'ungraded'` covers both
 * self-assessed types (Descriptive/Performance) and a response grading didn't produce a
 * right/wrong verdict for — shown as a neutral tone rather than green/red. `'viewed'` is a
 * question the student has opened at least once but hasn't answered yet — distinct from
 * `'unanswered'`, which has never been opened. */
export type QuestionDotStatus = 'unanswered' | 'viewed' | 'correct' | 'wrong' | 'ungraded';

const DOT_STATUS_CLASS: Record<QuestionDotStatus, string> = {
  unanswered: 'bg-pb-border-strong',
  viewed: 'bg-pb-disabled',
  correct: 'bg-pb-track-done',
  // Standards §S7 specs a striped fill for "wrong" — approximated here with a solid tone; a true
  // diagonal-stripe fill is a finer-grained follow-up, not core to this pass.
  wrong: 'bg-pb-red-300',
  ungraded: 'bg-pb-amber-700',
};

export interface PracticeZenHeaderProps {
  /** e.g. "Zen Mode", "Study Area", "Diagnostic assessment". */
  readonly modeLabel: string;
  readonly currentIndex: number;
  /** One entry per question, in question order — drives the progress-dot strip. */
  readonly questionStatuses: readonly QuestionDotStatus[];
  readonly onExit: () => void;
  /** Renders a session-nav trigger next to Exit — shown only below the desktop breakpoint, where
   *  `<PracticeZenSessionSidebar />` collapses into its own drawer. */
  readonly onOpenSessionNav?: () => void;
  readonly answeredCount: number;
  /** A TARGETED session's time limit (Practice setup's "Time limit" group), counting down the
   *  same way Mock Exam's own timer does (`formatCountdown`). Omitted/`null` for ZEN and untimed
   *  TARGETED sessions, which render no timer chip at all — unchanged from before. */
  readonly remainingSeconds?: number | null;
  /** Standards §6.18's read-only question view — when set (e.g. "Read-only · Q3 of 12"), this
   *  shows as a chip next to the mode label and hides Exit (the caller provides a floating "Back
   *  to results" button instead). The dot strip still renders, showing each question's final
   *  status rather than live progress. */
  readonly readOnlyLabel?: string;
}

/**
 * @description Shared Study Area/Zen Mode/Diagnostic top bar (`screenshots/14-zen-question.jpg`,
 * `40-readonly-question.jpg`): bare brand mark + mode label (+ a "Read-only · Qn of N" chip in
 * that mode), a discrete per-question dot strip with the current question widened into a pill,
 * and Exit. No topic pill here anymore — that copy moved into `<QuestionHeaderCard>`, which sits
 * below this bar instead. No inline question-number grid here either — that's
 * `<PracticeZenSessionSidebar />`.
 */
export function PracticeZenHeader({
  modeLabel,
  currentIndex,
  questionStatuses,
  onExit,
  onOpenSessionNav,
  answeredCount,
  remainingSeconds = null,
  readOnlyLabel,
}: PracticeZenHeaderProps): React.JSX.Element {
  const totalQuestions = questionStatuses.length;

  return (
    <div className="flex w-full shrink-0 items-center gap-3 border-b border-pb-border bg-pb-surface/95 px-4 py-2.5 backdrop-blur-sm sm:px-6">
      <div className="flex shrink-0 items-center gap-2">
        <PebbleMarkIcon className="size-[18px] text-pb-ink" />
        <p className="text-[14px] font-bold whitespace-nowrap text-pb-ink">{modeLabel}</p>
        {readOnlyLabel ? (
          <span className="rounded-full bg-pb-surface-3 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-pb-muted">
            {readOnlyLabel}
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 items-center justify-center gap-2.5">
        <div className="flex items-center gap-1">
          {questionStatuses.map((status, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                index === currentIndex ? 'w-4 bg-pb-ink' : `w-1.5 ${DOT_STATUS_CLASS[status]}`
              }`}
            />
          ))}
        </div>
        <span className="shrink-0 text-xs font-semibold text-pb-faint tabular-nums">
          {Math.min(currentIndex + 1, totalQuestions)} / {totalQuestions}
        </span>
      </div>

      {remainingSeconds !== null ? (
        <div
          className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
            remainingSeconds <= 300
              ? 'border-transparent bg-pb-red-50 text-pb-red-700'
              : 'border-pb-border bg-pb-surface text-pb-ink'
          }`}
        >
          <ClockIcon className="size-3" />
          <span className="tabular-nums">{formatCountdown(remainingSeconds)}</span>
        </div>
      ) : null}

      {onOpenSessionNav ? (
        <button
          type="button"
          onClick={onOpenSessionNav}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-pb-surface-3 px-2.5 py-1.5 text-xs font-semibold text-pb-muted transition-colors duration-150 hover:bg-pb-border-strong active:scale-95 lg:hidden"
        >
          {answeredCount} / {totalQuestions}
        </button>
      ) : null}

      {readOnlyLabel ? null : (
        <button
          type="button"
          onClick={onExit}
          aria-label="Exit"
          title="Exit"
          className="flex shrink-0 items-center justify-center rounded-full p-1.5 text-pb-faint transition-colors duration-150 hover:bg-pb-surface-3 active:scale-95"
        >
          <XIcon className="size-4" />
        </button>
      )}
    </div>
  );
}
