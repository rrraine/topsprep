export type PbStatusTone =
  | 'neutral' // Not started
  | 'weak' // below weakThreshold / Wrong
  | 'building' // weakThreshold–74%
  | 'strong' // 75%+ / Correct
  | 'green'
  | 'red';

export interface PbBadgeProps {
  tone?: PbStatusTone;
  /** `chip` = 11px/600, padding 4px 10px. `micro` = 10px/600–700, padding 2px 8px (Standards §6.4). */
  size?: 'chip' | 'micro';
  children: React.ReactNode;
  className?: string;
}

/** Status → {bg, text} token classes (Standards §2.3 status mapping, light+dark via --pb-* tokens). */
const TONE_CLASSES: Record<PbStatusTone, string> = {
  neutral: 'bg-pb-surface-3 text-pb-muted',
  weak: 'bg-pb-red-50 text-pb-red-700',
  building: 'bg-pb-green-50 text-pb-green-700',
  strong: 'bg-pb-green-100 text-pb-green-700',
  green: 'bg-pb-green-100 text-pb-green-700',
  red: 'bg-pb-red-50 text-pb-red-700',
};

/**
 * @description Non-interactive status/count pill (Standards §2.3, §6.4). Always a background +
 * text token pair from the status mapping — never color alone (Standards §9 pairs state with a
 * label, not color).
 * @param props - `tone` selects the color pair, `size` selects chip vs. micro sizing.
 */
export function PbBadge({
  tone = 'neutral',
  size = 'chip',
  children,
  className = '',
}: PbBadgeProps): React.JSX.Element {
  const sizeClasses =
    size === 'chip'
      ? 'px-[10px] py-1 text-[11px] font-semibold'
      : 'px-2 py-0.5 text-[10px] font-bold';
  return (
    <span
      className={`inline-flex items-center rounded-full ${sizeClasses} ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Mastery scale (Standards §2.3 + the Library's weakThreshold note, default 55%). */
export function masteryTone(pct: number | null, weakThreshold = 55): PbStatusTone {
  if (pct === null) return 'neutral';
  if (pct < weakThreshold) return 'weak';
  if (pct < 75) return 'building';
  return 'strong';
}
