import type { IconProps } from './icon-props';

export function ShieldIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M10 3L16 5.2V9.5C16 13.3 13.4 15.9 10 17C6.6 15.9 4 13.3 4 9.5V5.2L10 3Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M7.6 9.8L9.2 11.4L12.6 8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
