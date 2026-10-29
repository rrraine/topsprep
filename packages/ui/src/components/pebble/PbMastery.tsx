'use client';

import { useAfterFirstPaint } from '../progress/mastery-style';

/**
 * Mastery scale fill color (docs/UI Design Standards.md's "Design tokens" mastery-scale note —
 * distinct from the §2.3 status-chip bg/text pairs in `PbBadge`). Used for ring/bar *fills*:
 * below `weakThreshold` → red-300, threshold–74% → green-300, 75%+ → green-500,
 * not practiced (`pct === null`) → border-strong.
 */
export function masteryFillVar(pct: number | null, weakThreshold = 55): string {
  if (pct === null) return 'var(--pb-border-strong)';
  if (pct < weakThreshold) return 'var(--pb-red-300)';
  if (pct < 75) return 'var(--pb-green-300)';
  return 'var(--pb-green-500)';
}

export interface PbMasteryRingProps {
  /** `null` = not practiced yet. */
  pct: number | null;
  /** Outer diameter in px. The domain tab ring (Standards §6.16) uses 18. */
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * @description Small mastery ring (Standards §6.16 domain tabs): a `surface-3` track with a
 * colored arc for the percentage, animating its `stroke-dasharray` in over 0.4s on first paint
 * (skipped under `prefers-reduced-motion` via the global rule in pebble.css).
 * @param props - `pct` (0–100 or null), `size`, and `strokeWidth`.
 */
export function PbMasteryRing({
  pct,
  size = 18,
  strokeWidth = 3,
  className = '',
}: PbMasteryRingProps): React.JSX.Element {
  const ready = useAfterFirstPaint();
  const radius = size / 2 - strokeWidth / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = ready && pct !== null ? Math.max(0, Math.min(100, pct)) / 100 : 0;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={pct === null ? 'Not practiced' : `${pct}% mastery`}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--pb-surface-3)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={masteryFillVar(pct)}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - fraction)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="transition-[stroke-dashoffset] duration-[400ms] ease-out motion-reduce:transition-none"
      />
    </svg>
  );
}

export interface PbMasteryBarProps {
  pct: number | null;
  /** Default matches the Library section row's 320px cap (Standards §6.16). */
  maxWidthPx?: number;
  className?: string;
}

/**
 * @description Thin mastery bar (Standards §6.16): 4px tall, `surface-3` track, a fill colored by
 * `masteryFillVar`. Not-practiced sections render a flat `border-strong` bar — the caller shows
 * the "—" label alongside it.
 */
export function PbMasteryBar({
  pct,
  maxWidthPx = 320,
  className = '',
}: PbMasteryBarProps): React.JSX.Element {
  const ready = useAfterFirstPaint();
  const width = pct !== null && ready ? `${Math.max(0, Math.min(100, pct))}%` : '100%';

  return (
    <div
      className={`h-1 w-full rounded-full bg-pb-surface-3 ${className}`}
      style={{ maxWidth: maxWidthPx }}
      role="img"
      aria-label={pct === null ? 'Not practiced' : `${pct}% mastery`}
    >
      <div
        className="h-full rounded-full transition-[width] duration-[400ms] ease-out motion-reduce:transition-none"
        style={{ width, background: masteryFillVar(pct) }}
      />
    </div>
  );
}
