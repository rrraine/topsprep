'use client';

import { useId } from 'react';
import type { IconProps } from './icon-props';

/** Hand-drawn "magnifying glass with a checkmark" icon — matches `Pebble v4.dc.html`'s
 * `ICON_PATHS.diag` (login brand panel's Diagnostic Assessment card), including its rough-sketch
 * turbulence filter. The filter id is scoped with `useId()` since SVG filter ids must be unique
 * per document and more than one of these can render on a page. */
export function DiagnosticIcon({ className }: IconProps): React.JSX.Element {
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
        <circle cx="21" cy="21" r="12" fill="var(--pb-green-200)" />
        <path d="M30 30l9 9" />
        <path d="M16 21l4 4 7-8" />
      </g>
    </svg>
  );
}
