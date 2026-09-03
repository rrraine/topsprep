import type { IconProps } from './icon-props';

export function FlagIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 17V4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path
        d="M5 4.5c1.5-1 3.5-1 5 0s3.5 1 5 0v6c-1.5 1-3.5 1-5 0s-3.5-1-5 0v-6z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
