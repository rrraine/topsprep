'use client';

import { useState } from 'react';
import { PbChartPopup } from './PbChartPopup';

export interface PbScoreTrendPoint {
  id: string;
  /** e.g. "Mock Session #5" — the popup's label line. */
  label: string;
  /** e.g. "Oct 25" — shown in the popup under the label. */
  dateLabel: string;
  value: number;
  /** Change vs. the previous point, or `null` for the first attempt. */
  changeFromPrevious: number | null;
  /** Exactly one point in a series should set this (Standards §S13 "Best" tag). */
  isBest?: boolean;
  onClick?: () => void;
}

export interface PbScoreTrendChartProps {
  /** Oldest first — the chart always reads left-to-right as time passing. */
  points: PbScoreTrendPoint[];
  yMin: number;
  yMax: number;
  /** The current level's band, e.g. `{ label: 'Level 4', low: 600, high: 799 }`. */
  levelBand?: { label: string; low: number; high: number };
  className?: string;
}

/**
 * @description Score trend chart (Standards §S13 "Analysis card › Score trend"): a line across
 * mock-total points, a translucent band for the student's current level, and a focusable dot per
 * point that shows a `PbChartPopup` on hover/focus with the session, date, value, change and a
 * "Click to view results" hint — clicking a point opens its results (S9). Hand-built in the same
 * style as `PbLevelMeter` (absolute-positioned buttons over a percentage-based track) rather than
 * a charting library, so keyboard focus and the popup behave exactly like the rest of the design
 * system's charts.
 * @param props - The point series (oldest first), the y-axis range, and an optional level band.
 */
export function PbScoreTrendChart({
  points,
  yMin,
  yMax,
  levelBand,
  className = '',
}: PbScoreTrendChartProps): React.JSX.Element {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const range = yMax - yMin;

  function yPercent(value: number): number {
    const clamped = Math.max(yMin, Math.min(yMax, value));
    return 100 - ((clamped - yMin) / range) * 100;
  }

  function xPercent(index: number): number {
    return points.length <= 1 ? 50 : (index / (points.length - 1)) * 100;
  }

  const polylinePoints = points
    .map((point, index) => `${xPercent(index)},${yPercent(point.value)}`)
    .join(' ');

  return (
    <div className={`relative h-[220px] w-full ${className}`}>
      {/* Plot area inset from the edges, so a point at the top or bottom of the range (a score of
          0, say) keeps its whole dot, line and "Best" tag in view instead of being clipped. */}
      <div className="absolute inset-x-3 top-7 bottom-3">
        {levelBand ? (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bg-pb-green-700 opacity-10"
            style={{
              top: `${yPercent(Math.min(levelBand.high, yMax))}%`,
              bottom: `${100 - yPercent(Math.max(levelBand.low, yMin))}%`,
            }}
          />
        ) : null}
        {levelBand ? (
          <span
            aria-hidden="true"
            className="absolute left-1 text-[10px] font-semibold text-pb-green-700"
            style={{ top: `${yPercent(Math.min(levelBand.high, yMax))}%` }}
          >
            {levelBand.label}
          </span>
        ) : null}

        <svg
          className="absolute inset-0 size-full overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points={polylinePoints}
            fill="none"
            stroke="var(--pb-green-700)"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {points.map((point, index) => {
          const left = xPercent(index);
          const top = yPercent(point.value);
          const flip = left < 30 ? 'right' : left > 70 ? 'left' : undefined;
          return (
            <button
              key={point.id}
              type="button"
              aria-label={`${point.label}, ${point.dateLabel}, ${point.value} points`}
              onMouseEnter={() => setHoveredId(point.id)}
              onMouseLeave={() =>
                setHoveredId((current) => (current === point.id ? null : current))
              }
              onFocus={() => setHoveredId(point.id)}
              onBlur={() => setHoveredId((current) => (current === point.id ? null : current))}
              onClick={point.onClick}
              className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pb-surface bg-pb-green-700"
              style={{ left: `${left}%`, top: `${top}%` }}
            >
              {point.isBest ? (
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 bottom-[calc(100%+4px)] -translate-x-1/2 rounded-full bg-pb-ink px-1.5 py-0.5 text-[9px] font-bold whitespace-nowrap text-pb-surface"
                >
                  Best
                </span>
              ) : null}
              {hoveredId === point.id ? (
                <div
                  className={`absolute bottom-[calc(100%+8px)] z-10 ${
                    flip === 'right'
                      ? 'left-0'
                      : flip === 'left'
                        ? 'right-0'
                        : 'left-1/2 -translate-x-1/2'
                  }`}
                >
                  <PbChartPopup
                    label={point.label}
                    value={`${point.value} pts`}
                    change={
                      point.changeFromPrevious === null
                        ? { text: 'First attempt', tone: 'neutral' }
                        : {
                            text: `${point.changeFromPrevious >= 0 ? '↑' : '↓'} ${Math.abs(point.changeFromPrevious)} vs previous`,
                            tone: point.changeFromPrevious >= 0 ? 'up' : 'down',
                          }
                    }
                    hint={point.onClick ? 'Click to view results' : undefined}
                    flip={flip}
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
