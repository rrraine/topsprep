import type { IconProps } from './icon-props';

export function GridIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1.2" fill="currentColor" />
      <rect x="11" y="3.5" width="5.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.5" />
      <rect x="3.5" y="11" width="5.5" height="5.5" rx="1.2" fill="currentColor" opacity="0.5" />
      <rect x="11" y="11" width="5.5" height="5.5" rx="1.2" fill="currentColor" />
    </svg>
  );
}
