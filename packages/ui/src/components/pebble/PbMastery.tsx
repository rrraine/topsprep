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
  /** Default matches the Library section row's 320px cap (Standards §6.16). Pass `null` to let
   * the bar fill its container instead (e.g. the Knowledge Map's detail row). */
  maxWidthPx?: number | null;
  /**
   * Overrides the fill color that `pct` would otherwise pick via `masteryFillVar`. The Knowledge
   * Map colors by a discrete `MasteryStatus` instead of the raw percentage (its "not started"
   * status can have `pct === 0`, which `masteryFillVar` would otherwise read as "weak" and color
   * red) — pass that status's color here rather than re-deriving a bar from scratch.
   */
  colorOverride?: string;
  /** Position (0–100) of a reference tick mark, e.g. the student's own target (design rule #1:
   * progress is only ever drawn against the student's own history, never a peer). */
  targetPct?: number;
  /** Stagger the fill-in transition when several bars animate in together. */
  delayMs?: number;
  /** Track/fill height. Standards §6.12/§6.16 call for 4px (`h-1`, the default); the Knowledge
   * Map's bars are taller (`h-1.5`). */
  heightClassName?: string;
  className?: string;
}

/**
 * @description Thin mastery bar (Standards §6.16): 4px tall, `surface-3` track, a fill colored by
 * `masteryFillVar` (or `colorOverride`), growing in from 0 on first paint. Not-practiced sections
 * render a flat `border-strong` bar — the caller shows the "—" label alongside it. Optionally
 * draws a single target tick mark (Knowledge Map's student-target line).
 */
export function PbMasteryBar({
  pct,
  maxWidthPx = 320,
  colorOverride,
  targetPct,
  delayMs = 0,
  heightClassName = 'h-1',
  className = '',
}: PbMasteryBarProps): React.JSX.Element {
  const ready = useAfterFirstPaint();
  const width = pct !== null && ready ? `${Math.max(0, Math.min(100, pct))}%` : '100%';

  return (
    <div
      className={`relative w-full rounded-full bg-pb-surface-3 ${heightClassName} ${className}`}
      style={maxWidthPx !== null ? { maxWidth: maxWidthPx } : undefined}
      role="img"
      aria-label={pct === null ? 'Not practiced' : `${pct}% mastery`}
    >
      <div
        className="h-full rounded-full transition-[width] duration-[400ms] ease-out motion-reduce:transition-none"
        style={{
          width,
          background: colorOverride ?? masteryFillVar(pct),
          transitionDelay: delayMs ? `${delayMs}ms` : undefined,
        }}
      />
      {targetPct !== undefined ? (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 h-2 w-px bg-pb-ink/40"
          style={{ left: `${targetPct}%` }}
        />
      ) : null}
    </div>
  );
}
