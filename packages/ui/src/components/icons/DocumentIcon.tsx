import type { IconProps } from './icon-props';

export function DocumentIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="4.5" y="3" width="11" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M7 7.5H13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7 10.5H13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7 13.5H10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
