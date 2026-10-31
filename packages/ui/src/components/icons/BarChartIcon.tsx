import type { IconProps } from './icon-props';

/** Ascending bar chart — the Progress nav item (Standards app-shell §G, screenshots 08/18). */
export function BarChartIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="3.5" y="11" width="3.4" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8.3" y="7" width="3.4" height="10" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="13.1" y="3" width="3.4" height="14" rx="1" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
