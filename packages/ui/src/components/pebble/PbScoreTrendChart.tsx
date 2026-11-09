'use client';

import { useState } from 'react';
import { PbChartPopup } from './PbChartPopup';

export interface PbScoreTrendPoint {
  id: string;
  /** e.g. "Mock Exam #5" — the popup's label line. */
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
  /** Every TOPCIT level boundary that falls inside `[yMin, yMax]` — e.g.
   *  `[{ label: 'Level 3', at: 400 }, { label: 'Level 4', at: 600 }]`. Each draws a thin green
   *  partition line at that score, with its label, so every level the visible range crosses is
   *  marked (not just the student's current one). */
  levelBoundaries?: Array<{ label: string; at: number }>;
  /** Suppresses the per-point dots/value labels/popups — used for the empty state's flat
   *  resting-at-zero line, where `points` are placeholder endpoints rather than real attempts. */
  hidePoints?: boolean;
  className?: string;
}

/** Evenly spaced y-axis tick count (Standards §S13's Score trend: 4 ticks, e.g. 700/600/500/400)
 *  — `trendRange()` (apps/student/app/progress/page.tsx) always rounds `yMin`/`yMax` to a multiple
 *  of 100 with at least a 300-point span, so 4 ticks always land on whole hundreds. */
const Y_AXIS_TICK_COUNT = 4;

/**
 * @description Score trend chart (Standards §S13 "Analysis card › Score trend"): y-axis tick
 * labels with matching thin horizontal gridlines, x-axis date labels, a line across mock-total
 * points, a thin green partition + label at every TOPCIT level boundary the visible range
 * crosses, and a focusable dot per point that shows a `PbChartPopup` on hover/focus with the
 * session, date, value, change and a "Click to view results" hint — clicking a point opens its
 * results (S9). Hand-built in the same style as `PbLevelMeter` (absolute-positioned buttons over
 * a percentage-based track) rather than a charting library, so keyboard focus and the popup
 * behave exactly like the rest of the design system's charts.
 * @param props - The point series (oldest first), the y-axis range, and the level boundaries it crosses.
 */
export function PbScoreTrendChart({
  points,
  yMin,
  yMax,
  levelBoundaries,
  hidePoints = false,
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

  // A single real point gives an SVG `<polyline>` only one coordinate, which draws no visible
  // segment at all — so the line (and its fill) silently vanishes for anyone with exactly one
  // Mock Exam attempt. Draw the line/area across a synthetic flat 2-point duplicate of that one
  // value instead; the actual dot/label below still renders from `points` (length 1, centered).
  const linePoints = points.length === 1 ? [points[0]!, points[0]!] : points;
  function lineXPercent(index: number): number {
    return linePoints.length <= 1 ? 50 : (index / (linePoints.length - 1)) * 100;
  }

  const polylinePoints = linePoints
    .map((point, index) => `${lineXPercent(index)},${yPercent(point.value)}`)
    .join(' ');
  // Closes the line into a filled shape against the chart's bottom edge (`yMin`).
  const areaPoints =
    linePoints.length > 0
      ? `${lineXPercent(0)},100 ${polylinePoints} ${lineXPercent(linePoints.length - 1)},100`
      : '';

  // Top-to-bottom, matching the gridlines below one-for-one.
  const yTicks = Array.from({ length: Y_AXIS_TICK_COUNT }, (_, index) =>
    Math.round(yMax - (range * index) / (Y_AXIS_TICK_COUNT - 1)),
  );

  return (
    <div className={`w-full ${className}`}>
      <div className="grid grid-cols-[36px_minmax(0,1fr)] gap-10">
        {/* Right-aligned tick labels, evenly spaced to line up with the gridlines beside them. */}
        <div className="flex h-[220px] flex-col justify-between text-right text-[10px] text-pb-muted">
          {yTicks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>

        <div className="relative h-[220px]">
          {/* The actual plotting coordinate space every `left:%`/`top:%` below is relative to —
           *  stops short of the column's right edge so the last point gets the same breathing
           *  room the y-axis gives the first one (`gap-10` = 16px, matched by `right-4` here). */}
          <div className="absolute inset-y-0 inset-x-0 right-10 ">
            {/* Thin horizontal guide lines, one per tick (top and bottom edges included). */}
            <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
              {yTicks.map((tick) => (
                <div key={tick} className="h-[2px] bg-pb-border-strong" />
              ))}
            </div>

            {/* One thin green partition + label per level boundary the visible range crosses —
             *  every level the student's scores span, not just their current one. */}
            {(levelBoundaries ?? [])
              .filter((boundary) => boundary.at > yMin && boundary.at < yMax)
              .map((boundary) => {
                const isLevelTwo = boundary.label === 'Level 2';
                return (
                  <div
                    key={boundary.label}
                    className="absolute inset-x-0"
                    style={{ top: `${yPercent(boundary.at)}%` }}
                  >
                    <div
                      aria-hidden="true"
                      className={`h-[1px] ${isLevelTwo ? 'bg-pb-ink' : 'bg-pb-green-700'}`}
                    />
                    <span
                      aria-hidden="true"
                      className={`absolute left-1.5 text-[10px] font-semibold ${
                        isLevelTwo ? 'text-pb-ink' : 'text-pb-green-700'
                      }`}
                      style={{ transform: 'translateY(-130%)' }}
                    >
                      {boundary.label}
                    </span>
                  </div>
                );
              })}

            <svg
              className="absolute inset-0 size-full overflow-visible"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon points={areaPoints} fill="var(--pb-green-700)" fillOpacity={0.18} />
              <polyline
                points={polylinePoints}
                fill="none"
                stroke="var(--pb-green-700)"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {hoveredId !== null ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 border-l-[1.5px] border-dashed border-pb-border-strong"
                style={{
                  left: `${xPercent(points.findIndex((point) => point.id === hoveredId))}%`,
                }}
              />
            ) : null}

            {hidePoints
              ? null
              : points.map((point, index) => {
                  const left = xPercent(index);
                  const top = yPercent(point.value);
                  // The popup opens toward the left of its dot by default (indented left,
                  // Standards §6.13); only a dot near the chart's left edge flips it rightward
                  // so it never clips.
                  const flip = left < 30 ? 'right' : 'left';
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
                      onBlur={() =>
                        setHoveredId((current) => (current === point.id ? null : current))
                      }
                      onClick={point.onClick}
                      className={`absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pb-surface ${
                        point.isBest ? 'bg-pb-green-500' : 'bg-pb-ink'
                      }`}
                      style={{ left: `${left}%`, top: `${top}%` }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 bottom-[calc(100%+4px)] -translate-x-1/2 text-sm font-bold whitespace-nowrap text-pb-ink"
                      >
                        {point.value}
                      </span>
                      {point.isBest ? (
                        <span
                          aria-hidden="true"
                          className="absolute left-1/2 bottom-[calc(100%+28px)] -translate-x-1/2 rounded-full bg-pb-green-500 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-pb-cta-ink"
                        >
                          Best
                        </span>
                      ) : null}
                      {hoveredId === point.id ? (
                        <div
                          className={`absolute bottom-[calc(100%+8px)] z-10 ${
                            flip === 'right' ? 'left-0' : 'right-0'
                          }`}
                        >
                          <PbChartPopup
                            label={point.label}
                            date={point.dateLabel}
                            value={`${point.value} / 1000`}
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

        {/* X-axis date labels — the left cell is the empty 36px gutter above the y-axis column. */}
        <div aria-hidden="true" />
        <div className="relative h-[18px]">
          <div className="absolute inset-y-0 inset-x-0 right-4">
            {points.map((point, index) => (
              <span
                key={point.id}
                className="absolute -translate-x-1/2 text-[11px] whitespace-nowrap text-pb-muted"
                style={{ left: `${xPercent(index)}%` }}
              >
                {point.dateLabel}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
