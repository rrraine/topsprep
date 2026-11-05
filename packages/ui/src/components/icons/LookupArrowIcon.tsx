import type { IconProps } from './icon-props';

/** @description Dashboard card header's "open in Progress" arrow — prototype's lookup button
 *  (`Pebble v4.dc.html`): `<path d="M7 17L17 7M8 7h9v9">`. */
export function LookupArrowIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M7 17L17 7M8 7h9v9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
