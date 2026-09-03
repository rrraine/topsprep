import type { IconProps } from './icon-props';

export function TrashIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 6h12M8 6V4.5h4V6M6 6l.7 9.3A1 1 0 0 0 7.7 16.2h4.6a1 1 0 0 0 1-0.9L14 6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
