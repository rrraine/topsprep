'use client';

import { TOPCIT_LEVEL_SCORE_FLOORS, topcitLevelForScore } from '@topsprep/types';
import { useState } from 'react';
import { PbChartPopup } from './PbChartPopup';

const MAX_SCORE = 1000;
/** [min, max] per level, 1-indexed by array position (index 0 = Level 1). */
const LEVEL_RANGES: Array<[number, number]> = TOPCIT_LEVEL_SCORE_FLOORS.map((floor, index) => {
  const nextFloor = TOPCIT_LEVEL_SCORE_FLOORS[index + 1];
  return [floor, nextFloor !== undefined ? nextFloor - 1 : MAX_SCORE];
});

export interface PbLevelMeterProps {
  /** The student's current score (0–1000) — drives the fill and the "You're here" marker. */
  score: number;
  /** The likely-score band (Standards: a `green-700` fill at 35% opacity), e.g. a Mock Exam's
   * estimated range. Omit to skip the band entirely. */
  rangeLow?: number;
  rangeHigh?: number;
  className?: string;
}

/**
 * @description Level meter (Standards §6.14): a 0–1000 bar split into five 200-pt TOPCIT levels
 * (`TOPCIT_LEVEL_SCORE_FLOORS`/`topcitLevelForScore`, the same source the Mock Exam report
 * projects a level from), `green-50` dividers, a `green-500` fill up to the current score, an
 * optional likely-range band, and a single "You're here · Level N" marker above the bar. Each
 * level segment is focusable and shows a pop-up (`PbChartPopup`) with its point range and status
 * ("Reached" / "You're here · N pts into this level" / "N pts to go").
 * @param props - The current score and an optional likely-range band.
 */
export function PbLevelMeter({
  score,
  rangeLow,
  rangeHigh,
  className = '',
}: PbLevelMeterProps): React.JSX.Element {
  const [hoveredLevel, setHoveredLevel] = useState<number | null>(null);
  const currentLevel = topcitLevelForScore(score);
  const markerLeftPct = Math.max(0, Math.min(100, (score / MAX_SCORE) * 100));

  return (
    <div className={`relative pt-7 ${className}`}>
      <div
        aria-hidden="true"
        className="absolute flex -translate-x-1/2 items-center gap-1 rounded-full bg-pb-ink px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-pb-surface"
        style={{ left: `${markerLeftPct}%`, top: 0 }}
      >
        You&apos;re here · Level {currentLevel}
        <span className="absolute top-full left-1/2 h-0 w-0 -translate-x-1/2 border-x-4 border-t-4 border-x-transparent border-t-pb-ink" />
      </div>

      <div
        role="group"
        aria-label="TOPCIT level progress"
        className="relative flex h-3 w-full gap-0.5 overflow-hidden rounded-full"
      >
        {rangeLow !== undefined && rangeHigh !== undefined ? (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 z-[1] bg-pb-green-700 opacity-35"
            style={{
              left: `${(rangeLow / MAX_SCORE) * 100}%`,
              width: `${((rangeHigh - rangeLow) / MAX_SCORE) * 100}%`,
            }}
          />
        ) : null}

        {LEVEL_RANGES.map(([min, max], index) => {
          const level = index + 1;
          const bandWidthPct = ((max - min + 1) / MAX_SCORE) * 100;
          const filledWithinBand = Math.max(0, Math.min(max - min + 1, score - min + 1));
          const filledPctWithinBand = (filledWithinBand / (max - min + 1)) * 100;

          const status =
            score > max
              ? 'Reached'
              : score >= min
                ? `You're here · ${score - min} pts into this level`
                : `${min - score} pts to go`;

          return (
            <button
              key={level}
              type="button"
              aria-label={`Level ${level}, ${min}–${max} pts, ${status}`}
              onMouseEnter={() => setHoveredLevel(level)}
              onMouseLeave={() => setHoveredLevel((prev) => (prev === level ? null : prev))}
              onFocus={() => setHoveredLevel(level)}
              onBlur={() => setHoveredLevel((prev) => (prev === level ? null : prev))}
              className="relative h-full bg-pb-green-50"
              style={{ width: `${bandWidthPct}%` }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-pb-green-500"
                style={{ width: `${filledPctWithinBand}%` }}
              />
              {hoveredLevel === level ? (
                <div className="absolute bottom-[calc(100%+8px)] left-1/2 z-10 -translate-x-1/2">
                  <PbChartPopup
                    label={`Level ${level}`}
                    value={`${min}–${max} pts`}
                    change={{ text: status, tone: 'neutral' }}
                  />
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
