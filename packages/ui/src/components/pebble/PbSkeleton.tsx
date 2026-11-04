export interface PbSkeletonProps {
  /** Defaults to `100%` so it fills its parent's width unless overridden. */
  width?: number | string;
  height?: number;
  radius?: number;
  className?: string;
}

/**
 * @description Pebble's loading placeholder (Standards §5 doesn't yet cover this — see
 * `docs/design_handoff_pebble_full/README.md` "Open items": loading states aren't designed, so
 * this follows the same pulsing-block pattern as the rest of the web, but on `--pb-*` tokens
 * instead of a hard-coded grey. Compose several of these inside a card to stand in for its live
 * content (a heading-width bar, a couple of body-width bars, …) while a request is in flight.
 * @param props - Size, corner radius, and layout sizing for the placeholder block.
 */
export function PbSkeleton({
  width = '100%',
  height = 16,
  radius = 8,
  className = '',
}: PbSkeletonProps): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      style={{ width, height, borderRadius: radius }}
      className={`animate-pulse bg-pb-surface-3 ${className}`}
    />
  );
}
