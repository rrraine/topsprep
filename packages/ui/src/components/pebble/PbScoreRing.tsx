export interface PbScoreRingProps {
  /** How full the ring is, 0–1 (clamped). */
  fraction: number;
  /** The big center text, e.g. "48/60" or "72%". */
  value: string;
  /** The small line under it, e.g. "points" or "score". */
  caption: string;
  /** Read by screen readers instead of the two center lines, e.g. "48 of 60 points". */
  ariaLabel: string;
  /** Outer diameter in px; the inner disc scales with it. */
  size?: number;
}

/**
 * @description The score ring every assessment result screen uses (Standards §6.18): a circle
 * with a conic `green-500` fill for the score and a `surface-3` track, and an inner disc showing
 * the value and a caption. Always `green-500` whatever the score — unlike `PbMasteryRing`'s
 * weak/building/strong colors, this is a score, not a mastery indicator.
 * @param props - Fill fraction, center text, accessible label, and size.
 */
export function PbScoreRing({
  fraction,
  value,
  caption,
  ariaLabel,
  size = 144,
}: PbScoreRingProps): React.JSX.Element {
  const clamped = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0;
  const innerSize = Math.round(size * (86 / 112));

  return (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(var(--pb-green-500) ${clamped * 360}deg, var(--pb-surface-3) 0deg)`,
      }}
      role="img"
      aria-label={ariaLabel}
    >
      <div
        className="flex flex-col items-center justify-center rounded-full bg-pb-surface"
        style={{ width: innerSize, height: innerSize }}
      >
        <span className="text-[20px] font-bold text-pb-ink tabular-nums">{value}</span>
        <span className="text-[11px] font-semibold text-pb-muted">{caption}</span>
      </div>
    </div>
  );
}
