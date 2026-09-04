import type { IconProps } from './icon-props';

export function LightbulbIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M7 15H13M7.8 17H12.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M10 3C7.24 3 5 5.24 5 8C5 9.86 6.02 11.48 7.5 12.34C7.8 12.52 8 12.86 8 13.22V13.5H12V13.22C12 12.86 12.2 12.52 12.5 12.34C13.98 11.48 15 9.86 15 8C15 5.24 12.76 3 10 3Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
