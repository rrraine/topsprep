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
  /** The student's current score (0–1000) — drives the fill and the "You're here" marker. `null`
   *  draws the same five level partitions with no fill, marker, or dot — for a student with no
   *  attempt yet, so the shape is familiar without implying a score of 0. */
  score: number | null;
  /** The likely-score band (Standards: a `green-700` fill at 35% opacity), e.g. a Mock Exam's
   * estimated range. Omit to skip the band entirely. */
  rangeLow?: number;
  rangeHigh?: number;
  /** The student's targeted TOPCIT competency level (1–5), e.g. `User.goalCompetencyLevel`.
   *  Draws a "Your goal" tick at that level's floor score. Omit/`null` to skip it (no goal set
   *  yet). */
  goalLevel?: number | null;
  /** A separate, unofficial rough level from practice mastery alone (never Mock Exam evidence) —
   *  drawn as a fainter `pb-green-200` fill inside each level segment, under the real `score`
   *  fill. Omit to skip it entirely. Always present even when `score` is `null`. */
  practiceProgressScore?: number;
  /** Drop the "· Level N" suffix from the "You're here" marker, leaving just "You're here". */
  hideMarkerLevel?: boolean;
  className?: string;
}

interface LevelLayout {
  level: number;
  min: number;
  max: number;
  leftPct: number;
  widthPct: number;
  filledPctWithinBand: number;
  practiceFilledPctWithinBand: number;
  status: string;
  statusTone: 'up' | 'neutral';
}

/**
 * @description Level meter (Standards §6.14): a 0–1000 bar split into five 200-pt TOPCIT levels
 * (`TOPCIT_LEVEL_SCORE_FLOORS`/`topcitLevelForScore`, the same source the Mock Exam report
 * projects a level from). The track reuses `pb-surface-3` — the same light-gray token the
 * Progress page's "By domain" mastery bars use for their own unfilled track — not the shared
 * `pb-track-row` (whose light value is literally the same hex as the `bg-pb-green-50` card this
 * meter always sits inside, so the unfilled track disappeared into the card) and not a generic
 * green, which the dark-mode sage re-scoping (pebble.css §10) would hijack into a loud pale-sage
 * track. The fill is the dedicated `pb-meter-fill` token, solid and prominent against that gray. A
 * `surface-3` background up to the current score (filled with `meter-fill`), an optional
 * likely-range band (`track-done` at low opacity), a "You're here · Level N" marker above the bar
 * (plus a white dot on the bar itself at
 * the exact score), an optional "Your goal" tick at the student's targeted level's floor score,
 * and an optional `practiceProgressScore` fill (`pb-green-200`, fainter than `meter-fill`, drawn
 * first so the real score's fill paints over it) — a separate, unofficial rough level from
 * practice mastery alone, never Mock Exam evidence; see `CLOSED_DECISIONS.md`. Each level segment
 * is focusable and shows a pop-up (`PbChartPopup`) with
 * its point range and status ("Reached" / "You're here · N pts into this level" / "N pts to go",
 * the first two in green). The pop-up is rendered as a sibling positioned outside the bar's own
 * `overflow-hidden` track (needed for its pill-shaped rounded corners) — nested inside it, the
 * pop-up's content still existed in the DOM on hover but was invisibly clipped away.
 * @param props - The current score, an optional likely-range band, and an optional goal level.
 */
export function PbLevelMeter({
  score,
  rangeLow,
  rangeHigh,
  goalLevel,
  practiceProgressScore,
  hideMarkerLevel = false,
  className = '',
}: PbLevelMeterProps): React.JSX.Element {
  const [hoveredLevel, setHoveredLevel] = useState<number | null>(null);
  const hasScore = score !== null;
  const currentLevel = hasScore ? topcitLevelForScore(score) : null;
  const markerLeftPct = hasScore ? Math.max(0, Math.min(100, (score / MAX_SCORE) * 100)) : 0;
  const practiceLeftPct =
    practiceProgressScore !== undefined
      ? Math.max(0, Math.min(100, (practiceProgressScore / MAX_SCORE) * 100))
      : null;
  const goalFloor = goalLevel != null ? TOPCIT_LEVEL_SCORE_FLOORS[goalLevel - 1] : undefined;
  const goalLeftPct =
    goalFloor !== undefined ? Math.max(0, Math.min(100, (goalFloor / MAX_SCORE) * 100)) : null;

  let cumulativeLeftPct = 0;
  const levels: LevelLayout[] = LEVEL_RANGES.map(([min, max], index) => {
    const level = index + 1;
    const widthPct = ((max - min + 1) / MAX_SCORE) * 100;
    const leftPct = cumulativeLeftPct;
    cumulativeLeftPct += widthPct;

    const filledWithinBand = hasScore ? Math.max(0, Math.min(max - min + 1, score - min + 1)) : 0;
    const filledPctWithinBand = (filledWithinBand / (max - min + 1)) * 100;
    const practiceFilledWithinBand =
      practiceProgressScore !== undefined
        ? Math.max(0, Math.min(max - min + 1, practiceProgressScore - min + 1))
        : 0;
    const practiceFilledPctWithinBand = (practiceFilledWithinBand / (max - min + 1)) * 100;

    // "Reached" and "You're here" are both good news (green, like the trend chart's "up" tone) —
    // only a future level still to go stays neutral. With no score yet, every level is simply
    // "not attempted" — no fabricated distance.
    const reached = hasScore && score > max;
    const here = hasScore && !reached && score >= min;
    const status = !hasScore
      ? 'Not attempted yet'
      : reached
        ? 'Reached'
        : here
          ? `You're here · ${score - min} pts into this level`
          : `${min - score} pts to go`;

    return {
      level,
      min,
      max,
      leftPct,
      widthPct,
      filledPctWithinBand,
      practiceFilledPctWithinBand,
      status,
      statusTone: reached || here ? 'up' : 'neutral',
    };
  });
  const hovered = hoveredLevel !== null ? levels[hoveredLevel - 1] : undefined;

  return (
    <div className={`relative pt-7 ${className}`}>
      {hasScore ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute flex -translate-x-1/2 items-center gap-1 rounded-full bg-pb-ink px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-pb-surface"
          style={{ left: `${markerLeftPct}%`, top: 0 }}
        >
          You&apos;re here{hideMarkerLevel ? '' : ` · Level ${currentLevel}`}
          <span className="absolute top-full left-1/2 h-0 w-0 -translate-x-1/2 border-x-4 border-t-4 border-x-transparent border-t-pb-ink" />
        </div>
      ) : null}

      {goalLeftPct !== null ? (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-[2] -translate-x-1/2 text-[9px] font-bold whitespace-nowrap text-pb-ink"
            style={{ left: `${goalLeftPct}%`, top: '2px' }}
          >
            Your goal
          </span>
          {/* Positioned independently of the label above (not stacked under it in a flex column)
              so it brackets the bar symmetrically — 4px above its top, 4px below its bottom —
              instead of drifting with the label's own text height. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute z-[2] w-0.5 -translate-x-1/2 rounded-full bg-pb-goal-marker"
            style={{ left: `${goalLeftPct}%`, top: '24px', height: '20px' }}
          />
        </>
      ) : null}

      <div
        role="group"
        aria-label="TOPCIT level progress"
        className="relative flex h-3 w-full gap-0.5 overflow-hidden rounded-full"
      >
        {rangeLow !== undefined && rangeHigh !== undefined ? (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 z-[1] bg-pb-track-done opacity-35"
            style={{
              left: `${(rangeLow / MAX_SCORE) * 100}%`,
              width: `${((rangeHigh - rangeLow) / MAX_SCORE) * 100}%`,
            }}
          />
        ) : null}

        {levels.map(
          ({
            level,
            min,
            max,
            widthPct,
            filledPctWithinBand,
            practiceFilledPctWithinBand,
            status,
          }) => (
            <button
              key={level}
              type="button"
              aria-label={`Level ${level}, ${min}–${max} pts, ${status}`}
              onMouseEnter={() => setHoveredLevel(level)}
              onMouseLeave={() => setHoveredLevel((prev) => (prev === level ? null : prev))}
              onFocus={() => setHoveredLevel(level)}
              onBlur={() => setHoveredLevel((prev) => (prev === level ? null : prev))}
              className="relative h-full rounded-full border border-pb-ink bg-pb-surface-3"
              style={{ width: `${widthPct}%` }}
            >
              {practiceFilledPctWithinBand > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-pb-green-200"
                  style={{ width: `${practiceFilledPctWithinBand}%` }}
                />
              ) : null}
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-pb-meter-fill"
                style={{ width: `${filledPctWithinBand}%` }}
              />
            </button>
          ),
        )}
      </div>

      {/* Rendered outside the track above (not as a child of it): the track's own
          `overflow-hidden` — needed for its pill-shaped ends — would otherwise invisibly clip
          anything popping up out of it, pop-up included. */}
      {hovered ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 -translate-x-1/2"
          style={{ left: `${hovered.leftPct + hovered.widthPct / 2}%`, top: '28px' }}
        >
          <div className="absolute bottom-2 left-1/2 z-20 -translate-x-1/2">
            <PbChartPopup
              label={`Level ${hovered.level}`}
              value={`${hovered.min}–${hovered.max} pts`}
              change={{ text: hovered.status, tone: hovered.statusTone }}
            />
          </div>
        </div>
      ) : null}

      {hasScore ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pb-ink bg-pb-surface"
          style={{ left: `${markerLeftPct}%`, top: '34px' }}
        />
      ) : null}

      {practiceLeftPct !== null ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute flex -translate-x-1/2 items-center gap-1 rounded-full bg-pb-green-700 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-pb-surface"
          style={{ left: `${practiceLeftPct}%`, top: 0 }}
        >
          Your rough score
          <span className="absolute top-full left-1/2 h-0 w-0 -translate-x-1/2 border-x-4 border-t-4 border-x-transparent border-t-pb-green-700" />
        </div>
      ) : null}

      {practiceLeftPct !== null ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pb-green-700 bg-pb-surface"
          style={{ left: `${practiceLeftPct}%`, top: '34px' }}
        />
      ) : null}

      <div className="relative mt-1.5 flex w-full gap-0.5">
        {levels.map(({ level, widthPct }) => (
          <span
            key={level}
            aria-hidden="true"
            className="text-center text-[10px] font-semibold text-pb-faint"
            style={{ width: `${widthPct}%` }}
          >
            Level {level}
          </span>
        ))}
      </div>
    </div>
  );
}
