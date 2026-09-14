import type { IconProps } from './icon-props';

export function RectangleShapeIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 20 12"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="18" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
