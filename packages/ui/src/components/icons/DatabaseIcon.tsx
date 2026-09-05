import type { IconProps } from './icon-props';

export function DatabaseIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="10" cy="5" rx="6" ry="2.2" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M4 5V15C4 16.2 6.7 17.2 10 17.2C13.3 17.2 16 16.2 16 15V5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M4 10C4 11.2 6.7 12.2 10 12.2C13.3 12.2 16 11.2 16 10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
