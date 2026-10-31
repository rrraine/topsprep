import type { IconProps } from './icon-props';

export function BriefcaseIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="6.5"
        width="15"
        height="10"
        rx="1.75"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M7 6.5V5.25C7 4.42 7.67 3.75 8.5 3.75H11.5C12.33 3.75 13 4.42 13 5.25V6.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M2.5 11.25H17.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
