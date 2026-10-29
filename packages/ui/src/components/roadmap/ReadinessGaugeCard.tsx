export interface ReadinessGaugeCardProps {
  label?: string;
  percent: number;
  readinessLabel: string;
  description: string;
  progressLabel: string;
  progressCurrent: number;
  progressTarget: number;
}

const RADIUS = 34;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * @description "Overall readiness" card: a circular percentage gauge (SVG stroke-dasharray ring)
 * with the percent centered inside, a short qualitative label and description below, and a
 * "progress to next level" bar underneath. Entirely static/presentational — all values are
 * passed in as props, typically the fixed mock roadmap data.
 * @param props - Gauge percent, readiness copy, and progress-to-level values.
 */
export function ReadinessGaugeCard({
  label = 'Overall Readiness',
  percent,
  readinessLabel,
  description,
  progressLabel,
  progressCurrent,
  progressTarget,
}: ReadinessGaugeCardProps): React.JSX.Element {
  const filled = (percent / 100) * CIRCUMFERENCE;
  const progressPercent = Math.min(100, (progressCurrent / progressTarget) * 100);

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-pb-border bg-pb-surface p-5">
      <p className="text-xs font-semibold tracking-[0.3px] text-pb-faint uppercase">{label}</p>

      <div className="flex items-center gap-4">
        <div className="relative flex size-20 shrink-0 items-center justify-center">
          <svg viewBox="0 0 80 80" className="size-20 -rotate-90">
            <circle
              cx="40"
              cy="40"
              r={RADIUS}
              fill="none"
              stroke="var(--pb-surface-3)"
              strokeWidth="8"
            />
            <circle
              cx="40"
              cy="40"
              r={RADIUS}
              fill="none"
              stroke="var(--pb-green-700)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${filled} ${CIRCUMFERENCE}`}
            />
          </svg>
          <span className="absolute text-lg font-bold text-pb-ink">{percent}%</span>
        </div>

        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-bold text-pb-green-700">{readinessLabel}</p>
          <p className="text-xs leading-relaxed text-pb-muted">{description}</p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-pb-muted">{progressLabel}</span>
          <span className="font-semibold text-pb-ink">
            {progressCurrent} / {progressTarget}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-pb-surface-3">
          <div
            className="h-full rounded-full bg-pb-green-700 transition-[width] duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}
