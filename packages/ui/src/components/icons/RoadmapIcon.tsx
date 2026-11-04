'use client';

import { useId } from 'react';
import type { IconProps } from './icon-props';

/** Hand-drawn "calendar with a checkmark" icon — matches `Pebble v4.dc.html`'s `ICON_PATHS.plan`
 * (login brand panel's Personalized Roadmap card). The checkmark stroke uses the prototype's
 * literal `#25D366` — a one-off sketch accent that isn't in the `--pb-*` token scale (it also
 * appears once elsewhere, on the onboarding "Common goal" chip), kept verbatim rather than
 * approximated with a token. See `DiagnosticIcon` for the shared rough-filter approach. */
export function RoadmapIcon({ className }: IconProps): React.JSX.Element {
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
        <rect x="9" y="12" width="30" height="27" rx="4" />
        <path d="M9 20h30M17 8v8M31 8v8" />
        <path d="M17 29l4 4 9-8" stroke="#25D366" />
      </g>
    </svg>
  );
}
