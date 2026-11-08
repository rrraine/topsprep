'use client';

export interface PbChartPopupProps {
  label: string;
  /** e.g. "Oct 25" — shown directly under `label`. */
  date?: string;
  value: React.ReactNode;
  /** Change line, e.g. "↑ 3%" (pass `tone: 'up'`), "↓ 2%" (`'down'`), or "First attempt"
   * (`'neutral'`). Omit entirely when there's nothing to compare against. */
  change?: { text: string; tone: 'up' | 'down' | 'neutral' };
  /** e.g. "Click to view results". */
  hint?: string;
  /** Flips the panel to the chart's inner side near an edge (Standards: x < 30% or > 70%), so it
   * never clips off the chart. */
  flip?: 'left' | 'right';
  className?: string;
}

const CHANGE_TONE_CLASSES: Record<'up' | 'down' | 'neutral', string> = {
  up: 'text-pb-green-700',
  down: 'text-pb-red-700',
  neutral: 'text-pb-muted',
};

/**
 * @description Chart hover/focus pop-up (Standards §6.13) — Score trend points, the Level meter's
 * segments, and Study radar's comparison points all show this same panel: label → date → value
 * (with its change, inline beside it) → an optional hint, `pointer-events: none` so it never
 * steals the hover that's showing it. The caller positions it (absolute, anchored to the
 * point/segment that triggered it) and decides when it's visible — this is content-only.
 * @param props - Label/value/optional change+hint, and which edge to flip toward near a chart's
 * boundary.
 */
export function PbChartPopup({
  label,
  date,
  value,
  change,
  hint,
  flip,
  className = '',
}: PbChartPopupProps): React.JSX.Element {
  return (
    <div
      role="tooltip"
      className={`pointer-events-none w-max rounded-xl border border-pb-border-strong bg-pb-surface px-3 py-2.5 text-left whitespace-nowrap ${
        flip === 'left' ? 'origin-top-right' : flip === 'right' ? 'origin-top-left' : ''
      } ${className}`}
      style={{ boxShadow: '0 6px 18px rgba(var(--pb-shade), 0.08)' }}
    >
      <p className="text-[12px] font-bold text-pb-ink">{label}</p>
      {date ? <p className="text-[11px] text-pb-muted">{date}</p> : null}
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="text-[14px] font-bold text-pb-ink">{value}</span>
        {change ? (
          <span className={`text-[11px] font-bold ${CHANGE_TONE_CLASSES[change.tone]}`}>
            {change.text}
          </span>
        ) : null}
      </div>
      {hint ? <p className="mt-1 text-[10px] text-pb-muted">{hint}</p> : null}
    </div>
  );
}
