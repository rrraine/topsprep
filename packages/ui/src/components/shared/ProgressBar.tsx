export interface ProgressBarProps {
  /** `determinate` requires `value`; `indeterminate` ignores it and shows a looping sweep. */
  readonly variant: 'determinate' | 'indeterminate';
  /** 0–100. Required (and clamped into range) when `variant` is `determinate`. */
  readonly value?: number;
  /** Fill color. Defaults to `--color-gold`. */
  readonly accent?: string;
  /** Track (unfilled background) color. Defaults to a light translucent black, tuned for light
   *  hosts like `AiExplanationPanel`'s panel — pass a light translucent white on a dark host such
   *  as `FullPageOwlLoader`'s navy background. Applied via inline `style`, not a class, so it
   *  reliably wins over nothing else needs to fight it in `className`. */
  readonly trackColor?: string;
  /** Merged onto the outer track element — for layout (width, flex-basis), not background color;
   *  use `trackColor` for that. */
  readonly className?: string;
  /** Pauses the `indeterminate` sweep exactly where it is (via `animation-play-state`) instead of
   *  resetting or hiding it — for a load that failed mid-flight, where "it visibly stalled" reads
   *  better than "it started over" or "it vanished". No effect on `determinate` (which already
   *  freezes naturally — pair this with just not advancing `value` further). */
  readonly frozen?: boolean;
  readonly 'aria-label'?: string;
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

/**
 * @description The app's standard loading progress bar — determinate when real completion is
 * trackable, indeterminate (a looping sweep) otherwise. Paired with `OwlLoaderV2` in
 * `FullPageOwlLoader` and `OwlActionOverlay`, but usable standalone. Reduced-motion fallback for
 * `indeterminate` is a full-width track at lower opacity rather than a static partial fill — a
 * fixed partial width risks reading as real progress to a sighted visitor who disabled motion but
 * isn't using a screen reader, which a full-width "busy" look avoids.
 * @param props - `determinate`/`indeterminate`, the fill value when determinate, and styling.
 */
export function ProgressBar({
  variant,
  value = 0,
  accent,
  trackColor,
  className = '',
  frozen = false,
  'aria-label': ariaLabel,
}: ProgressBarProps): React.JSX.Element {
  const fillColor = accent ?? 'var(--color-gold)';
  const isDeterminate = variant === 'determinate';
  const clamped = clampPercent(value);

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={isDeterminate ? clamped : undefined}
      aria-valuetext={isDeterminate ? undefined : 'Loading'}
      aria-label={ariaLabel}
      className={`relative h-1.5 w-full overflow-hidden rounded-full ${className}`}
      style={{ backgroundColor: trackColor ?? 'rgba(0, 0, 0, 0.1)' }}
    >
      {isDeterminate ? (
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-out"
          style={{ width: `${clamped}%`, backgroundColor: fillColor }}
        />
      ) : (
        <div
          className="absolute inset-y-0 left-0 h-full w-2/5 rounded-full opacity-70 motion-safe:animate-[progressbar-indeterminate-slide_1300ms_ease-in-out_infinite] motion-reduce:w-full motion-reduce:opacity-30"
          style={{ backgroundColor: fillColor, animationPlayState: frozen ? 'paused' : undefined }}
        />
      )}
    </div>
  );
}
