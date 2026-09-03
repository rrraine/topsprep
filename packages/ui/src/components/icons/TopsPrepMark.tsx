import type { IconProps } from './icon-props';

/**
 * Official "TP" brand mark, on-dark variant (from the TopsPrep brand kit) — fixed brand colours,
 * not `currentColor`, for use on the gold-to-navy gradient brand panel.
 */
export function TopsPrepMark({ className }: IconProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M14 18 H34 V26 H14 Z" fill="#F2B93F" />
      <path d="M20 26 H28 V48 H20 Z" fill="#F1EFEA" />
      <path d="M34 18 h6 a11 11 0 0 1 0 22 h-6 v8 h-6 V18 Z" fill="#F1EFEA" />
      <circle cx="40" cy="29" r="4.5" fill="#2C3444" />
    </svg>
  );
}
