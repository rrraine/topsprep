import { useId } from 'react';
import type { IconProps } from './icon-props';

/**
 * @description Shared wrapper for the Pebble sidebar nav icons (Standards §7: "48×48 inline SVG.
 * Stroke #353535 with an accent fill of #CDE8D2, rendered with the rough-stroke filter"). Path
 * geometry is copied verbatim from the prototype's `ICON_PATHS` (`Pebble v4.dc.html`); only the
 * color handling differs — the prototype swaps hex literals per theme in JS, this reads
 * `--pb-ink`/`--pb-green-200` tokens instead so it flips with `data-theme` for free. Each instance
 * gets its own `feTurbulence`/`feDisplacementMap` filter id (`useId`) so multiple nav icons on the
 * same page don't collide on one `<filter id="r">`.
 */
export function RoughNavIcon({
  className,
  children,
}: IconProps & { children: React.ReactNode }): React.JSX.Element {
  const filterId = `pb-rough-${useId()}`;
  return (
    <svg
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <filter id={filterId}>
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} />
        <feDisplacementMap in="SourceGraphic" scale={1.8} />
      </filter>
      <g
        filter={`url(#${filterId})`}
        fill="none"
        className="stroke-pb-ink"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </g>
    </svg>
  );
}
