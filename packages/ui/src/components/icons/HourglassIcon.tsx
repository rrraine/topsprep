import type { IconProps } from './icon-props';

/**
 * @description The TOPCIT Countdown card's hourglass (`screenshots/08-dashboard.jpg`): an ink
 * frame/outline with the bottom bulb's sand filled in `--pb-green-500`.
 */
export function HourglassIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 48 64" className={className} aria-hidden="true">
      <path
        d="M10 4h28M10 60h28M12 4c0 14 20 20 20 28s-20 14-20 28M36 4c0 14-20 20-20 28s20 14 20 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M17 50c1-6 6-10 7-10s6 4 7 10c-2 2-12 2-14 0z" fill="var(--pb-green-500)" />
      <path d="M22 32c.6-1 1.4-1 2 0l2 3h-6l2-3z" fill="var(--pb-green-500)" />
    </svg>
  );
}
