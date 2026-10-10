import type { IconProps } from './icon-props';

/** A small node graph — the Progress (Knowledge Map) nav item. */
export function NodesIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="2.4" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="4" cy="4.5" r="1.8" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="16" cy="4.5" r="1.8" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="4" cy="15.5" r="1.8" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="16" cy="15.5" r="1.8" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8.2 8.4L5.3 5.8M11.8 8.4L14.7 5.8M8.2 11.6L5.3 14.2M11.8 11.6L14.7 14.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
