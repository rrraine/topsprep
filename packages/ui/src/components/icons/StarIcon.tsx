import type { IconProps } from './icon-props';

export function StarIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M10 2.5L12.3 7.4L17.5 8.2L13.75 11.9L14.6 17.2L10 14.6L5.4 17.2L6.25 11.9L2.5 8.2L7.7 7.4L10 2.5Z" />
    </svg>
  );
}
