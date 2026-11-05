'use client';

import { useId } from 'react';
import type { IconProps } from './icon-props';

/** Hand-drawn "pencil" icon — matches `Pebble v4.dc.html`'s `ICON_PATHS.practice` (login brand
 * panel's Adaptive Review card). See `DiagnosticIcon` for the shared rough-filter approach. */
export function AdaptiveReviewIcon({ className }: IconProps): React.JSX.Element {
  const filterId = useId();

  return (
    <svg
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <filter id={filterId}>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
        <feDisplacementMap in="SourceGraphic" scale="1.8" />
      </filter>
      <g
        filter={`url(#${filterId})`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 36l2.5-9.5L32 9l7 7-17.5 17.5z" fill="var(--pb-green-200)" />
        <path d="M28 13l7 7M12 36l9.5-2.5" />
      </g>
    </svg>
  );
}
