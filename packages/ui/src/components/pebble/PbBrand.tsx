import { PebbleMarkIcon } from '../icons/PebbleMarkIcon';

export interface PbBrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * @description The Pebble cairn mark (sidebar header, auth panel) — a bare `currentColor` glyph,
 * no background tile (screenshots 08/30/etc. show the mark sitting directly on the surface, in
 * `--pb-ink`, not inside a filled square). Painted via a token text color so it flips correctly in
 * dark mode without a separate asset.
 */
export function PbBrandMark({ size = 32, className = '' }: PbBrandMarkProps): React.JSX.Element {
  return (
    <span
      className={`flex shrink-0 items-center justify-center text-pb-ink ${className}`}
      style={{ width: size * 0.87, height: size }}
    >
      <PebbleMarkIcon className="size-full" />
    </span>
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
