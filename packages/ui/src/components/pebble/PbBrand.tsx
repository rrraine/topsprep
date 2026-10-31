import { PebbleMarkIcon } from '../icons/PebbleMarkIcon';

export interface PbBrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * @description The Pebble mark (sidebar header, auth panel) — the bare mark at `assets/
 * pebble-icon.svg`'s own proportions (26:30), not boxed in a tile. The prototype renders it as a
 * plain `<img>` with no background; `PebbleMarkIcon` already reproduces that asset's paths as
 * live `currentColor` markup, so it paints in `--pb-ink` and flips with dark mode for free,
 * without needing the asset's separate `-dark` file.
 */
export function PbBrandMark({ size = 32, className = '' }: PbBrandMarkProps): React.JSX.Element {
  return (
    <PebbleMarkIcon
      className={`shrink-0 text-pb-ink ${className}`}
      style={{ width: size * (26 / 30), height: size }}
    />
  );
}

export interface PbWordmarkProps {
  className?: string;
}

/**
 * @description The "pebble" wordmark, Sour Gummy 900 only (Standards §3.1 — this is the one
 * place that font is allowed). Reads `--font-sour-gummy`, set on `<html>` by `next/font/local`
 * in `apps/student/app/layout.tsx`; falls back to the `--font-pb-wordmark` token's stack if that
 * variable isn't present (e.g. this component rendered outside the student app).
 */
export function PbWordmark({ className = '' }: PbWordmarkProps): React.JSX.Element {
  return (
    <span
      className={`text-pb-ink ${className}`}
      style={{
        fontFamily: 'var(--font-sour-gummy), var(--font-pb-wordmark)',
        fontWeight: 900,
      }}
    >
      pebble
    </span>
  );
}
