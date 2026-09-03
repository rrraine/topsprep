import type { IconProps } from './icon-props';

export function UserPlusIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="8" cy="7" r="3" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M2.5 16.5C2.5 13.7 5 11.5 8 11.5C11 11.5 13.5 13.7 13.5 16.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M16 6.5V11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M13.75 8.75H18.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
