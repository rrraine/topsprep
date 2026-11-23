import type { IconProps } from './icon-props';

/** Diagram boxes joined to a code chevron — the Practical Playground mode glyph. */
export function PlaygroundIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="14" y="3" width="7" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 6h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M8 15l-3 3 3 3M16 15l3 3-3 3M13.5 14.5l-3 7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
