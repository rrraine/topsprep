import { useId } from 'react';

/**
 * Pebble product icons (48×48, rough-stroke, from the Pebble v4 design reference). The accent fill
 * reads `--pb-green-200` and the stroke reads `currentColor`, so the same markup works in both
 * themes. The reference rebuilds data-URI icons per theme; inline SVG doesn't need that.
 */
const ICON_PATHS = {
  home: (
    <>
      <path d="M8 23L24 9l16 14" />
      <path d="M13 19v20h22V19" fill="var(--pb-green-200)" />
      <path d="M21 39v-9h6v9" />
    </>
  ),
  lib: (
    <>
      <path d="M24 14c-4-3-9-4-14-3v25c5-1 10 0 14 3 4-3 9-4 14-3V11c-5-1-10 0-14 3z" />
      <path d="M24 14v25" />
      <path d="M15 19h4M15 25h4" stroke="#25D366" />
    </>
  ),
  users: (
    <>
      <circle cx="19" cy="17" r="7" fill="var(--pb-green-200)" />
      <path d="M6 39c1-7 6-11 13-11s12 4 13 11" />
      <path d="M31 11a6 6 0 010 12M35 28c4 1 7 5 7 11" />
    </>
  ),
  user: (
    <>
      <circle cx="24" cy="17" r="8" fill="var(--pb-green-200)" />
      <path d="M9 40c1-8 7-12 15-12s14 4 15 12" />
    </>
  ),
  gear: (
    <>
      <circle cx="24" cy="24" r="6" fill="var(--pb-green-200)" />
      <path d="M24 7v6M24 35v6M7 24h6M35 24h6M12 12l4 4M32 32l4 4M36 12l-4 4M16 32l-4 4" />
    </>
  ),
  sec: (
    <>
      <rect x="11" y="21" width="26" height="19" rx="4" fill="var(--pb-green-200)" />
      <path d="M17 21v-5a7 7 0 0114 0v5M24 28v5" />
    </>
  ),
  data: (
    <>
      <ellipse cx="24" cy="12" rx="12" ry="5" fill="var(--pb-green-200)" />
      <path d="M12 12v23c0 2.8 5.4 5 12 5s12-2.2 12-5V12M12 23.5c0 2.8 5.4 5 12 5s12-2.2 12-5" />
    </>
  ),
  progress: (
    <>
      <path d="M9 39h31" />
      <rect x="12" y="26" width="6" height="11" rx="1.5" />
      <rect x="21" y="18" width="6" height="19" rx="1.5" fill="var(--pb-green-200)" />
      <rect x="30" y="10" width="6" height="27" rx="1.5" />
    </>
  ),
  plan: (
    <>
      <rect x="9" y="12" width="30" height="27" rx="4" />
      <path d="M9 20h30M17 8v8M31 8v8" />
      <path d="M17 29l4 4 9-8" stroke="#25D366" />
    </>
  ),
} as const;

export type PebbleIconName = keyof typeof ICON_PATHS;

export interface PebbleIconProps {
  name: PebbleIconName;
  className?: string;
}

/**
 * @description One Pebble product icon. Decorative by default (`aria-hidden`); label the control
 * that holds it instead.
 * @param props - Which icon, and sizing classes (defaults to 20px).
 */
export function PebbleIcon({ name, className = 'size-5' }: PebbleIconProps): React.JSX.Element {
  const filterId = useId();
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={`shrink-0 ${className}`}>
      <filter id={filterId}>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
        <feDisplacementMap in="SourceGraphic" scale="1.8" />
      </filter>
      <g
        filter={`url(#${filterId})`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICON_PATHS[name]}
      </g>
    </svg>
  );
}
