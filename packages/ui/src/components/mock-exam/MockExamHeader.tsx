'use client';

import { useState } from 'react';
import { ClockIcon } from '../icons/ClockIcon';
import { FlagIcon } from '../icons/FlagIcon';
import { XIcon } from '../icons/XIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { GridIcon } from '../icons/GridIcon';

/** Formats a whole-second countdown as `mm:ss`, clamped at 0 — never renders negative time. */
export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Header bar: progress + counter, countdown timer, Flag, Exit
// ---------------------------------------------------------------------------

export interface MockExamHeaderProps {
  readonly currentIndex: number;
  readonly totalQuestions: number;
  readonly remainingSeconds: number;
  readonly flagged: boolean;
  readonly onToggleFlag: () => void;
  readonly onExit: () => void;
  /** Renders a "Questions" trigger next to Exit — shown only below the desktop breakpoint, where
   *  `<MockExamSidebar />` collapses into its own drawer and needs a way back in. */
  readonly onOpenQuestionNav?: () => void;
  readonly answeredCount: number;
}

/**
 * @description Mock Exam's persistent top bar (Figma 520:3495 and equivalents on the other three
 * type frames — identical across all of them): overall progress bar + "n / total" counter, a
 * countdown timer badge, Flag toggle, and Exit. `remainingSeconds` is owned by the caller (the
 * shell doesn't run its own interval) so pausing/resuming the countdown is the caller's call.
 * @param props - Position/total, remaining time, flag state, and the Flag/Exit/question-nav
 * handlers.
 */
export function MockExamHeader({
  currentIndex,
  totalQuestions,
  remainingSeconds,
  flagged,
  onToggleFlag,
  onExit,
  onOpenQuestionNav,
  answeredCount,
}: MockExamHeaderProps): React.JSX.Element {
  const [flagPulseKey, setFlagPulseKey] = useState(0);
  const percent = totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;
  const lowTime = remainingSeconds <= 300;

  function handleToggleFlag(): void {
    setFlagPulseKey((key) => key + 1);
    onToggleFlag();
  }

  return (
    <div className="flex w-full shrink-0 items-center gap-3 border-b border-pb-border bg-pb-surface/95 px-4 py-2.5 backdrop-blur-sm sm:px-6">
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

      <div
        className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
          lowTime ? 'bg-pb-red-50 text-pb-red-700' : 'bg-pb-surface-3 text-pb-muted'
        }`}
      >
        <ClockIcon className="size-3" />
        <span className="tabular-nums">{formatCountdown(remainingSeconds)}</span>
      </div>

      {onOpenQuestionNav ? (
        <button
          type="button"
          onClick={onOpenQuestionNav}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-pb-surface-3 px-2.5 py-1.5 text-xs font-semibold text-pb-muted transition-colors duration-150 hover:bg-pb-border-strong active:scale-95 lg:hidden"
        >
          <GridIcon className="size-3" />
          {answeredCount} / {totalQuestions}
        </button>
      ) : null}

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

      <button
        type="button"
        onClick={onExit}
        className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-pb-faint transition-colors duration-150 hover:bg-pb-surface-3 active:scale-95"
      >
        <XIcon className="size-3" />
        Exit
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dismissible "Mock Exam mode" banner
// ---------------------------------------------------------------------------

export interface MockExamBannerProps {
  readonly dismissed: boolean;
  readonly onDismiss: () => void;
}

/**
 * @description The one-line "Mock Exam mode" notice (Figma 520:4061 and equivalents) reinforcing
 * that no feedback shows mid-attempt. Dismiss state is owned by the caller so it can persist for
 * the rest of the attempt rather than resetting on every question switch.
 */
export function MockExamBanner({
  dismissed,
  onDismiss,
}: MockExamBannerProps): React.JSX.Element | null {
  if (dismissed) return null;

  return (
    <div className="flex w-full shrink-0 items-center justify-between gap-3 bg-pb-green-50 px-3 py-2">
      <div className="flex items-center gap-2.5">
        <InfoIcon className="size-3 shrink-0 text-pb-green-700" />
        <p className="text-xs font-medium text-pb-green-700">
          Mock Exam mode — feedback and explanations are revealed after you submit.
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="shrink-0 rounded p-0.5 text-pb-green-700 transition-colors duration-150 hover:bg-pb-green-100 active:scale-95"
      >
        <XIcon className="size-3" />
      </button>
    </div>
  );
}
