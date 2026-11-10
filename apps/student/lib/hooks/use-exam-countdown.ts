'use client';

import type { StudentDashboardCountdown } from '@topsprep/types';
import { useEffect, useState } from 'react';

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const TICK_INTERVAL_MS = 60_000;

function toTotalMinutes(snapshot: StudentDashboardCountdown): number {
  return snapshot.days * MINUTES_PER_DAY + snapshot.hours * MINUTES_PER_HOUR + snapshot.minutes;
}

/**
 * @description Ticks the TOPCIT Countdown card down locally between dashboard refetches, so
 * `hours`/`minutes` don't go visibly stale the instant the backend snapshot lands. Counts elapsed
 * whole minutes since the snapshot arrived (via a plain `setInterval`, not by re-reading the
 * clock during render — see the React purity rule this used to violate) rather than decrementing
 * `snapshot`'s fields directly, so a backgrounded tab that throttles the interval still lands on
 * the right total once ticks resume, just later. `elapsedMinutes` resets to 0 whenever `snapshot`
 * changes (a fresh fetch) using the render-time "adjust state" pattern, not an Effect, so the
 * reset can't itself trigger an extra commit.
 */
export function useExamCountdown(snapshot: StudentDashboardCountdown): StudentDashboardCountdown {
  const [prevSnapshot, setPrevSnapshot] = useState(snapshot);
  const [elapsedMinutes, setElapsedMinutes] = useState(0);

  if (snapshot !== prevSnapshot) {
    setPrevSnapshot(snapshot);
    setElapsedMinutes(0);
  }

  useEffect(() => {
    if (!snapshot.examDateLabel) return undefined;

    const interval = setInterval(() => {
      setElapsedMinutes((previous) => previous + 1);
    }, TICK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [snapshot]);

  const remainingMinutes = Math.max(0, toTotalMinutes(snapshot) - elapsedMinutes);

  return {
    days: Math.floor(remainingMinutes / MINUTES_PER_DAY),
    hours: Math.floor((remainingMinutes % MINUTES_PER_DAY) / MINUTES_PER_HOUR),
    minutes: remainingMinutes % MINUTES_PER_HOUR,
    examDateLabel: snapshot.examDateLabel,
    goalLevelLabel: snapshot.goalLevelLabel,
    examHasPassed: snapshot.examHasPassed,
  };
}
