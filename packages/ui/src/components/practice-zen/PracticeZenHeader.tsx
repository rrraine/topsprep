'use client';

import { useState } from 'react';
import { ClockIcon } from '../icons/ClockIcon';
import { FlagIcon } from '../icons/FlagIcon';
import { GridIcon } from '../icons/GridIcon';
import { StarIcon } from '../icons/StarIcon';
import { XIcon } from '../icons/XIcon';
import { formatCountdown } from '../mock-exam/MockExamHeader';

export interface PracticeZenHeaderProps {
  readonly topicLabel: string;
  /** Shows the blue "New" badge next to the topic pill — a topic the student hasn't seen much. */
  readonly isNewTopic: boolean;
  readonly currentIndex: number;
  readonly totalQuestions: number;
  readonly flagged: boolean;
  readonly onToggleFlag: () => void;
  readonly onExit: () => void;
  /** Renders a session-nav trigger next to Exit — shown only below the desktop breakpoint, where
   *  `<PracticeZenSessionSidebar />` collapses into its own drawer. */
  readonly onOpenSessionNav?: () => void;
  readonly answeredCount: number;
  /** A TARGETED session's time limit (Practice setup's "Time limit" group), counting down the
   *  same way Mock Exam's own timer does (`formatCountdown`). Omitted/`null` for ZEN/STUDY_AREA
   *  and untimed TARGETED sessions, which render no timer chip at all — unchanged from before. */
  readonly remainingSeconds?: number | null;
  /** Standards §6.18's read-only question view — when set (e.g. "Read-only · Q3 of 12"), this
   *  replaces the progress bar/counter, countdown and session-nav trigger with just this static
   *  label, and hides Exit (the caller provides a floating "Back to results" button instead).
   *  Flag stays visible per the standard's own "Flag does nothing" (not "hidden") — pass a no-op
   *  `onToggleFlag` for it to genuinely do nothing. */
  readonly readOnlyLabel?: string;
}

/**
 * @description Shared Study Area/Zen Mode top bar (Figma 520:26 and equivalents on the other two
 * Short Answer frames — identical across attempt/feedback/notes states): topic pill + "New" badge,
 * overall progress bar + "n / total" counter, an optional countdown badge (Practice setup's Time
 * limit, TARGETED only), Flag toggle, Exit. No inline question-number grid here — that lives in
 * `<PracticeZenSessionSidebar />`.
 */
export function PracticeZenHeader({
  topicLabel,
  isNewTopic,
  currentIndex,
  totalQuestions,
  flagged,
  onToggleFlag,
  onExit,
  onOpenSessionNav,
  answeredCount,
  remainingSeconds = null,
  readOnlyLabel,
}: PracticeZenHeaderProps): React.JSX.Element {
  const [flagPulseKey, setFlagPulseKey] = useState(0);
  const percent = totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  function handleToggleFlag(): void {
    setFlagPulseKey((key) => key + 1);
    onToggleFlag();
  }

  return (
    <div className="flex w-full shrink-0 items-center gap-3 border-b border-pb-border bg-pb-surface/95 px-4 py-2.5 backdrop-blur-sm sm:px-6">
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="rounded-md bg-pb-green-150 px-2.5 py-1 text-xs font-semibold text-pb-green-700">
          {topicLabel}
        </span>
        {isNewTopic ? (
          <span className="flex shrink-0 items-center gap-1 rounded-md bg-pb-surface-3 px-2 py-1 text-[10px] font-semibold text-pb-muted">
            <StarIcon className="size-2.5" />
            New
          </span>
        ) : null}
      </div>

      {readOnlyLabel ? (
        <span className="flex-1 rounded-md bg-pb-surface-3 px-2.5 py-1 text-xs font-semibold text-pb-ink">
          {readOnlyLabel}
        </span>
      ) : (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-pb-surface-3">
              <div
                className="h-1.5 rounded-full bg-pb-green-700 transition-[width] duration-300 ease-out motion-reduce:transition-none"
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className="shrink-0 text-xs font-semibold text-pb-faint">
              {Math.min(currentIndex + 1, totalQuestions)} / {totalQuestions}
            </span>
          </div>

          {remainingSeconds !== null ? (
            <div
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                remainingSeconds <= 300
                  ? 'bg-pb-red-50 text-pb-red-700'
                  : 'bg-pb-surface-3 text-pb-muted'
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
              <GridIcon className="size-3" />
              {answeredCount} / {totalQuestions}
            </button>
          ) : null}
        </>
      )}

      <button
        type="button"
        onClick={handleToggleFlag}
        aria-pressed={flagged}
        className={`flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 active:scale-95 ${
          flagged ? 'bg-pb-red-50 text-pb-red-700' : 'text-pb-faint hover:bg-pb-surface-3'
        }`}
      >
        <FlagIcon
          key={flagPulseKey}
          className={`size-3 ${flagged ? 'motion-safe:animate-[flag-pulse_260ms_ease-out]' : ''}`}
        />
        {flagged ? 'Flagged' : 'Flag'}
      </button>

      {readOnlyLabel ? null : (
        <button
          type="button"
          onClick={onExit}
          className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-pb-faint transition-colors duration-150 hover:bg-pb-surface-3 active:scale-95"
        >
          <XIcon className="size-3" />
          Exit
        </button>
      )}
    </div>
  );
}
