import { MASTERY_BAND_META, MASTERY_BAND_ORDER } from '../../constants/dashboard.constant';
import type { MasteryShares } from './mastery-view.util';

export interface MasteryBandBarProps {
  /** `null` draws the dashed "not enough data" track instead. */
  shares: MasteryShares | null;
  /** Read out instead of the shares, e.g. the topic or module name. */
  label: string;
  size?: 'md' | 'sm';
}

/**
 * @description A stacked Weak / Building / Strong bar. It's an image to screen readers, with the
 * three percents in its label, so the split is never conveyed by color alone.
 * @param props - The shares (or `null`), what the bar describes, and its height.
 */
export function MasteryBandBar({
  shares,
  label,
  size = 'md',
}: MasteryBandBarProps): React.JSX.Element {
  const height = size === 'md' ? 'h-3' : 'h-2';

  if (!shares) {
    return (
      <div
        role="img"
        aria-label={`${label}: not enough data yet`}
        className={`${height} w-full rounded-full border border-dashed border-pb-border-strong`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`${label}: ${shares.weak}% weak, ${shares.building}% building, ${shares.strong}% strong`}
      className={`${height} flex w-full gap-0.5 overflow-hidden rounded-full bg-pb-surface-3`}
    >
      {MASTERY_BAND_ORDER.map((band) =>
        shares[band] > 0 ? (
          <span
            key={band}
            className={`h-full first:rounded-l-full last:rounded-r-full ${MASTERY_BAND_META[band].fill}`}
            style={{ width: `${shares[band]}%` }}
          />
        ) : null,
      )}
    </div>
  );
}

/** Legend for the bars, with the cut-offs, so the colors are always explained in words. */
export function MasteryBandLegend(): React.JSX.Element {
  const ranges = { weak: 'under 55%', building: '55–74%', strong: '75%+' } as const;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-pb-muted">
      {MASTERY_BAND_ORDER.map((band) => (
        <li key={band} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`size-2.5 rounded-full ${MASTERY_BAND_META[band].fill}`}
          />
          <span>
            <span className="font-semibold text-pb-ink">{MASTERY_BAND_META[band].label}</span>{' '}
            {ranges[band]}
          </span>
        </li>
      ))}
    </ul>
  );
}
