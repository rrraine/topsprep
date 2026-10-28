import Image from 'next/image';

export interface PebbleLogoProps {
  /** Hides the wordmark, e.g. in the collapsed sidebar. */
  iconOnly?: boolean;
  /** `sm` for the shell (26×30, 18px), `md` for auth screens (30×34, 19px). */
  size?: 'sm' | 'md';
}

const SIZES = {
  sm: { width: 26, height: 30, text: 'text-lg' },
  md: { width: 30, height: 34, text: 'text-[19px]' },
} as const;

/**
 * @description The Pebble mark plus the "pebble" wordmark in Sour Gummy 900 (the only place that
 * font is used). The mark swaps to its off-white `-light` file in dark mode.
 * @param props - Size and whether to show the wordmark.
 */
export function PebbleLogo({ iconOnly = false, size = 'sm' }: PebbleLogoProps): React.JSX.Element {
  const { width, height, text } = SIZES[size];
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image
        src="/brand/pebble-icon.svg"
        alt="Pebble"
        width={width}
        height={height}
        unoptimized
        priority
        className="shrink-0 dark:hidden"
      />
      <Image
        src="/brand/pebble-icon-light.svg"
        alt="Pebble"
        width={width}
        height={height}
        unoptimized
        priority
        className="hidden shrink-0 dark:block"
      />
      {iconOnly ? null : (
        <span className={`font-brand font-black tracking-[-0.02em] text-pb-ink ${text}`}>
          pebble
        </span>
      )}
    </span>
  );
}
