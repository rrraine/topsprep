import type { IconProps } from './icon-props';

export function ParallelogramShapeIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 12"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5.5 1H19L14.5 11H1L5.5 1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
