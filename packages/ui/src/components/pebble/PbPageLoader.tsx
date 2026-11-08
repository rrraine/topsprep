import { PbLoader } from './PbLoader';

export interface PbPageLoaderProps {
  /** Short line under the stones, e.g. "Loading your results…". Omit for the stones alone. */
  label?: string;
  /** Fills the viewport (`min-h-screen` on the base surface) instead of the space it's given.
   *  Use for a page with no top bar of its own; leave off inside an existing page shell. */
  fullScreen?: boolean;
  className?: string;
}

/**
 * @description The Pebble loader centered in its container, with an optional caption — the
 * standard "this whole page is waiting on its data" state. Layout-shaped waits (a dashboard of
 * cards, a table) should keep using `PbSkeleton`/`DashboardSkeleton` instead, since those hold the
 * page's shape; this is for screens with nothing meaningful to outline yet.
 * @param props - Optional caption, whether to fill the viewport, and an extra class.
 */
export function PbPageLoader({
  label,
  fullScreen = false,
  className = '',
}: PbPageLoaderProps): React.JSX.Element {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-4 ${
        fullScreen ? 'min-h-screen w-full bg-pb-surface' : 'flex-1 py-24'
      } ${className}`}
    >
      <PbLoader />
      {label ? (
        <p className="text-[13px] text-pb-muted" aria-live="polite">
          {label}
        </p>
      ) : null}
    </div>
  );
}
