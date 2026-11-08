export interface ReadinessGaugeCardProps {
  percent: number;
  /** e.g. "Level 3 · Competent" — the goal-level pill. */
  levelLabel: string;
  description: string;
}

const RADIUS = 38;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * @description "Overall readiness" hero card (`screenshots/07-roadmap.jpg`, SCREEN_SPECS.md §S3):
 * a full-width green card with a circular percentage gauge ("50% ready"), a "Level 3 · Competent"
 * pill, an H3 "Overall readiness" heading, and a description. Entirely static/presentational —
 * all values are passed in as props, typically the fixed mock roadmap data.
 * @param props - Gauge percent, the level/readiness pill text, and the description.
 */
export function ReadinessGaugeCard({
  percent,
  levelLabel,
  description,
}: ReadinessGaugeCardProps): React.JSX.Element {
  const filled = (percent / 100) * CIRCUMFERENCE;

  return (
    <div className="flex flex-col gap-4 rounded-[28px] border border-pb-green-200 bg-pb-green-50 p-6 sm:flex-row sm:items-center">
      <div className="relative flex size-[96px] shrink-0 items-center justify-center">
        <svg viewBox="0 0 96 96" className="size-[96px] -rotate-90">
          <circle
            cx="48"
            cy="48"
            r={RADIUS}
            fill="none"
            stroke="var(--pb-surface)"
            strokeWidth="9"
          />
          <circle
            cx="48"
            cy="48"
            r={RADIUS}
            fill="none"
            stroke="var(--pb-green-700)"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${filled} ${CIRCUMFERENCE}`}
          />
        </svg>
        <span className="absolute flex flex-col items-center">
          <span className="text-[22px] font-bold text-pb-ink">{percent}%</span>
          <span className="text-[10px] font-semibold text-pb-green-700 uppercase">ready</span>
        </span>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="w-fit rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
          {levelLabel}
        </span>
        <p className="text-[17px] font-bold text-pb-ink">Overall readiness</p>
        <p className="text-[13px] leading-relaxed text-pb-muted">{description}</p>
      </div>
    </div>
  );
}
