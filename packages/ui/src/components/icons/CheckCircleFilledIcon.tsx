import type { IconProps } from './icon-props';

/** Filled version of `CheckCircleIcon`: same circle and check, the circle filled with the current
 * color and the check knocked out in the surface color. */
export function CheckCircleFilledIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="7.75" fill="currentColor" />
      <path
        d="M7.25 10.25l1.75 1.75 3.75-3.75"
        stroke="var(--pb-surface)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
