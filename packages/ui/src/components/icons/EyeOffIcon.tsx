import type { IconProps } from './icon-props';

export function EyeOffIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 3l14 14M8.35 8.4a2.25 2.25 0 0 0 3.18 3.19"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.6 5.65C3.4 7.05 1.5 10 1.5 10s3 6 8.5 6c1.62 0 3-.53 4.15-1.28M15.9 14.05C17.63 12.6 18.5 10 18.5 10s-3-6-8.5-6c-.6 0-1.17.06-1.72.18"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
