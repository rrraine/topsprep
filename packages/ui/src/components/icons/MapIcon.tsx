import type { IconProps } from './icon-props';

export function MapIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M7.2 4L3 5.5V16L7.2 14.5L12.8 16L17 14.5V4L12.8 5.5L7.2 4Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M7.2 4V14.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12.8 5.5V16" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
