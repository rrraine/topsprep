import type { IconProps } from './icon-props';

export function UsersIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="7.25" cy="7" r="2.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M3 16c0-2.347 1.903-4.25 4.25-4.25S11.5 13.653 11.5 16"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M12.75 5.25c1.243 0 2.25 1.007 2.25 2.25s-1.007 2.25-2.25 2.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M13.25 11.9c1.884.402 3.25 2.024 3.25 4.1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
