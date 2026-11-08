import type { StudyProfileRadar } from '@topsprep/types';
import { useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts';

type Comparison = 'baseline' | 'lastWeek';

// Recharts/SVG props need literal color strings, not Tailwind classes — these read the same
// --pb-* tokens everything else uses, so the radar still flips with dark mode.
const CURRENT_COLOR = 'var(--pb-green-700)';
const COMPARE_COLOR = 'var(--pb-muted)';
const TARGET_COLOR = 'var(--pb-green-300)';

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

function DeltaChip({ delta }: { delta: number | null }): React.JSX.Element {
  if (delta === null) {
    return <span className="text-xs text-pb-faint">—</span>;
  }
  const tone =
    delta > 0
      ? 'bg-pb-green-50 text-pb-green-700'
      : delta < 0
        ? 'bg-pb-red-50 text-pb-red-700'
        : 'bg-pb-surface-3 text-pb-muted';
  return (
    <span
      className={`inline-flex min-w-12 justify-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums transition-colors duration-300 ${tone}`}
    >
      {delta > 0 ? `+${delta}` : delta}
    </span>
  );
}

export interface StudyProfileRadarCardProps {
  readonly radar: StudyProfileRadar;
  /** Shown in the empty state — e.g. route to the diagnostic or Zen Mode. */
  readonly onStartPractice?: () => void;
}

/**
 * @description The Study Profile Radar (SRS UC-4.3): the student's current mastery per TOPCIT
 * subject laid over their own earlier profile — the diagnostic baseline or last week, switchable —
 * and their goal ring. Never anyone else's profile (design rule #1). Switching the comparison
 * morphs the outline in place (Recharts interpolates from the previous points), and the table
 * below carries the same numbers with the change per subject, so nothing depends on reading the
 * chart alone.
 */
export function StudyProfileRadarCard({
  radar,
  onStartPractice,
}: StudyProfileRadarCardProps): React.JSX.Element {
  const [comparison, setComparison] = useState<Comparison>('baseline');
  const hasData = radar.hasData;

  const comparisonLabel =
    comparison === 'baseline'
      ? `${radar.baselineLabel}${
          radar.baselineCapturedAt
            ? ` · ${DATE_FORMATTER.format(new Date(radar.baselineCapturedAt))}`
            : ''
        }`
      : `Last week · ${DATE_FORMATTER.format(new Date(radar.lastWeekCapturedAt))}`;

  const rows = radar.axes.map((axis) => {
    const compare = comparison === 'baseline' ? axis.baseline : axis.lastWeek;
    return {
      ...axis,
      compare,
      delta: axis.current !== null && compare !== null ? axis.current - compare : null,
    };
  });
  const chartData = rows.map((row) => ({
    subject: row.code,
    current: row.current ?? 0,
    compare: row.compare ?? 0,
    target: radar.targetPercent,
  }));
  const hasComparison = rows.some((row) => row.compare !== null);

  return (
    <div className="rounded-2xl bg-pb-surface p-4 sm:p-6 motion-safe:animate-[progress-fade-up_300ms_ease-out_both]">
      {hasData ? (
        <div className="flex flex-wrap items-start justify-end gap-3">
          <div
            role="radiogroup"
            aria-label="Compare with"
            className="relative grid grid-cols-2 rounded-full border border-pb-border bg-pb-surface-2 p-1 text-xs font-semibold"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-pb-ink motion-safe:transition-transform motion-safe:duration-300"
              style={{
                transform: comparison === 'lastWeek' ? 'translateX(100%)' : 'translateX(0)',
                transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)',
              }}
            />
            {(['baseline', 'lastWeek'] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={comparison === option}
                onClick={() => setComparison(option)}
                className={`relative z-10 rounded-full px-3 py-1.5 transition-colors duration-300 ${
                  comparison === option ? 'text-pb-surface' : 'text-pb-muted hover:text-pb-ink'
                }`}
              >
                {option === 'baseline' ? 'Baseline' : 'Last week'}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center">
        <div>
          <h2 className="text-center text-[11px] font-bold tracking-wide text-pb-ink uppercase">
            {hasData ? (
              <>
                <span className="rounded bg-pb-green-100 px-1.5 text-pb-green-700">You now</span>{' '}
                vs. {comparison === 'baseline' ? 'when you started' : 'last week'}
              </>
            ) : (
              <span className="text-pb-faint">Your profile fills in as you practice</span>
            )}
          </h2>
          <div
            className="mt-1 h-[340px] w-full sm:h-[420px]"
            role="img"
            aria-label={`Radar chart of your mastery per subject: ${rows
              .map((row) => `${row.code} ${row.current ?? 0}%`)
              .join(', ')}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={chartData} outerRadius="72%">
                <PolarGrid stroke="var(--pb-border)" />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fill: 'var(--pb-ink)', fontSize: 12, fontWeight: 700 }}
                  axisLine={false}
                />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} tickCount={5} />
                <Radar
                  dataKey="target"
                  stroke={TARGET_COLOR}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  fill="none"
                  isAnimationActive={false}
                />
                <Radar
                  dataKey="compare"
                  stroke={COMPARE_COLOR}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  fill={COMPARE_COLOR}
                  fillOpacity={hasComparison ? 0.06 : 0}
                  strokeOpacity={hasComparison ? 1 : 0}
                  isAnimationActive
                  animationDuration={700}
                  animationEasing="ease-out"
                />
                <Radar
                  dataKey="current"
                  stroke={CURRENT_COLOR}
                  strokeWidth={2.5}
                  fill={CURRENT_COLOR}
                  fillOpacity={0.28}
                  dot={{ r: 3, fill: CURRENT_COLOR, strokeWidth: 0 }}
                  isAnimationActive
                  animationBegin={150}
                  animationDuration={900}
                  animationEasing="ease-out"
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {hasData ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-pb-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: CURRENT_COLOR }} />
                Now
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-0 w-4 border-t-2 border-dashed"
                  style={{ borderColor: COMPARE_COLOR }}
                />
                {comparisonLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-0 w-4 border-t-2 border-dashed"
                  style={{ borderColor: TARGET_COLOR }}
                />
                Your goal ({radar.targetPercent}%)
              </span>
            </div>

            <table className="w-full text-sm">
              <thead className="text-[10px] tracking-[0.12em] text-pb-faint uppercase">
                <tr>
                  <th className="py-2 text-left font-bold">Subject</th>
                  <th className="py-2 pl-3 text-right font-bold">Now</th>
                  <th className="hidden py-2 pl-3 text-right font-bold sm:table-cell">
                    {comparison === 'baseline' ? 'Start' : 'Week ago'}
                  </th>
                  <th className="py-2 pl-3 text-right font-bold">Change</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.code} className="border-t border-pb-border">
                    <td className="py-2.5 pr-2">
                      <span className="font-bold text-pb-ink">{row.code}</span>{' '}
                      <span className="text-pb-muted">{row.label}</span>
                    </td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-pb-ink tabular-nums">
                      {row.current === null ? '—' : `${row.current}%`}
                    </td>
                    <td className="hidden py-2.5 pl-3 text-right text-pb-muted tabular-nums sm:table-cell">
                      {row.compare === null ? '—' : `${row.compare}%`}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <DeltaChip delta={row.delta} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!hasComparison ? (
              <p className="text-xs text-pb-faint">
                {comparison === 'baseline'
                  ? 'No earlier profile to compare with yet.'
                  : 'No progress recorded before last week yet — check back after a few sessions.'}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-pb-border-strong px-6 py-8 text-center">
            <p className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
              Your profile appears after you practice
            </p>
            <p className="mt-1 max-w-sm text-[12px] text-pb-muted">
              Answer a few questions — the diagnostic, a Study Area, or Zen Mode — and your subject
              profile shows up here, compared against where you started.
            </p>
            {onStartPractice ? (
              <button
                type="button"
                onClick={onStartPractice}
                className="mt-3 h-10 rounded-full bg-pb-green-700 px-5 text-sm font-semibold text-pb-surface hover:bg-pb-green-800"
              >
                Start practicing
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
