import type { IconProps } from './icon-props';

export function MoonIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16.5 12.3A6.5 6.5 0 018 4.2c0-.4.03-.8.09-1.2A7 7 0 1017.7 12.2a6.4 6.4 0 01-1.2.1z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
