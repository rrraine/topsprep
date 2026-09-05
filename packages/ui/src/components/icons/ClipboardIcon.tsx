import type { IconProps } from './icon-props';

export function ClipboardIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="5" y="4" width="10" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect
        x="7.5"
        y="2.5"
        width="5"
        height="3"
        rx="1"
        fill="white"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M7.5 9.5H12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7.5 12.5H12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
