'use client';

import { CheckIcon } from '../icons/CheckIcon';
import { FlameIcon } from '../icons/FlameIcon';

export interface PbStreakMarkProps {
  days: number;
  className?: string;
}

/**
 * @description Streak mark (Standards §6.15): a fire icon sized to the number's height, sitting
 * left of it. Used for streaks only, and only shown when `days > 0` — render nothing yourself
 * when the streak is 0 rather than showing the icon next to "0".
 * @param props - The current streak length in days.
 */
export function PbStreakMark({
  days,
  className = '',
}: PbStreakMarkProps): React.JSX.Element | null {
  if (days <= 0) return null;
  return (
    <span className={`inline-flex items-baseline gap-1.5 ${className}`}>
      <FlameIcon className="size-[0.85em] shrink-0 self-center text-pb-green-accent" />
      <span className="font-bold text-pb-ink">{days}</span>
      <span className="text-[0.55em] font-semibold text-pb-muted">day streak</span>
    </span>
  );
}

export interface PbDoneCheckProps {
  className?: string;
}

/**
 * @description Done check (Standards §6.15): a 22px `green-500` circle with a surface-colored
 * check, shown once all of today's lessons are finished (e.g. next to "3 / 3 lessons done
 * today"). Purely decorative — the caller decides when today's plan is actually complete.
 */
export function PbDoneCheck({ className = '' }: PbDoneCheckProps): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={`flex size-[22px] shrink-0 items-center justify-center rounded-full bg-pb-green-500 text-pb-surface ${className}`}
    >
      <CheckIcon className="size-3" />
    </span>
  );
}
