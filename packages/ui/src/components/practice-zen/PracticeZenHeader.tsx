'use client';

import { useState } from 'react';
import { FlagIcon } from '../icons/FlagIcon';
import { GridIcon } from '../icons/GridIcon';
import { StarIcon } from '../icons/StarIcon';
import { XIcon } from '../icons/XIcon';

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
}

/**
 * @description Shared Study Area/Zen Mode top bar (Figma 520:26 and equivalents on the other two
 * Short Answer frames — identical across attempt/feedback/notes states): topic pill + "New" badge,
 * overall progress bar + "n / total" counter, Flag toggle, Exit. No timer and no inline
 * question-number grid here — those live in `<PracticeZenSessionSidebar />` (Mock Exam is the only
 * mode with a timer).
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
}: PracticeZenHeaderProps): React.JSX.Element {
  const [flagPulseKey, setFlagPulseKey] = useState(0);
  const percent = totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  function handleToggleFlag(): void {
    setFlagPulseKey((key) => key + 1);
    onToggleFlag();
  }

  return (
    <div className="flex w-full shrink-0 items-center gap-3 border-b border-[#f3f4f6] bg-white/95 px-4 py-2.5 backdrop-blur-sm sm:px-6">
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="rounded-md bg-[#fff1c9] px-2.5 py-1 text-xs font-semibold text-navy">
          {topicLabel}
        </span>
        {isNewTopic ? (
          <span className="flex shrink-0 items-center gap-1 rounded-md bg-[#eff6ff] px-2 py-1 text-[10px] font-semibold text-[#155dfc]">
            <StarIcon className="size-2.5" />
            New
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#f3f4f6]">
          <div
            className="h-1.5 rounded-full bg-gold transition-[width] duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="shrink-0 text-xs font-semibold text-[#99a1af]">
          {Math.min(currentIndex + 1, totalQuestions)} / {totalQuestions}
        </span>
      </div>

      {onOpenSessionNav ? (
        <button
          type="button"
          onClick={onOpenSessionNav}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#f3f4f6] px-2.5 py-1.5 text-xs font-semibold text-[#4a5565] transition-colors duration-150 hover:bg-[#e5e7eb] active:scale-95 lg:hidden"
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
          flagged ? 'bg-[#fee2e2] text-[#c0392b]' : 'text-[#99a1af] hover:bg-[#f3f4f6]'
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
        className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#99a1af] transition-colors duration-150 hover:bg-[#f3f4f6] active:scale-95"
      >
        <XIcon className="size-3" />
        Exit
      </button>
    </div>
  );
}
