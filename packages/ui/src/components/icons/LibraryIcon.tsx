import type { IconProps } from './icon-props';

export function LibraryIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 4.5c1.6-.8 3.6-.8 5 0v11c-1.4-.8-3.4-.8-5 0v-11zM15 4.5c-1.6-.8-3.6-.8-5 0v11c1.4-.8 3.4-.8 5 0v-11z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
