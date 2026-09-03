import type { IconProps } from './icon-props';

export function ColumnsIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="4" width="14" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8.5 4v12M13 4v12" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
