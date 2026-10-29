import { PebbleMarkIcon } from '../icons/PebbleMarkIcon';

export interface PbBrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * @description The rounded-square ink tile holding the Pebble mark (sidebar header, auth panel).
 * Painted with tokens (`bg-pb-ink` / `text-pb-surface`), so it flips correctly in dark mode
 * without a separate asset.
 */
export function PbBrandMark({ size = 32, className = '' }: PbBrandMarkProps): React.JSX.Element {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-[18%] bg-pb-ink text-pb-surface ${className}`}
      style={{ width: size, height: size }}
    >
      <PebbleMarkIcon className="h-[62%] w-[52%]" />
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
