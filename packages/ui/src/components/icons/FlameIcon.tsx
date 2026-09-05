import type { IconProps } from './icon-props';

export function FlameIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M10 2.5C10 2.5 6 6 6 10.2C6 12.9 7.8 15 10.3 15C12.8 15 14.5 13 14.5 10.8C14.5 9.3 13.7 8.3 13.7 8.3C13.7 8.3 13.9 10 12.5 10.8C13 9.5 12.7 7.8 11.5 6.5C11.7 8 10.9 8.7 10.4 9.2C9.7 6.8 10 4.5 10 2.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
