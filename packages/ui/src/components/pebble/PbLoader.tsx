import type { CSSProperties } from 'react';

interface Stone {
  /** SVG path data, y-flipped by the `scale(1,-1)` transform on the `<path>`. */
  d: string;
  /** SVG viewBox the path was traced in. */
  vb: string;
  /** Natural width/height, and the scale factor that sizes the stone relative to the others. */
  w: number;
  h: number;
  k: number;
  /** Fill colour. */
  c: string;
  /** Resting rotation in degrees. */
  r: number;
}

// From docs/handoff/loader/PebbleLoader.jsx — the paths and per-stone sizing are design artwork,
// so keep them verbatim rather than tidying.
const STONES: readonly Stone[] = [
  {
    d: 'M2975 4511 c-76 -20 -119 -60 -131 -121 -15 -72 121 -140 280 -140 90 0 143 12 176 38 18 15 20 21 11 45 -15 38 -84 110 -142 147 -52 34 -134 47 -194 31z',
    vb: '2844 -4518 472 268',
    w: 472,
    h: 268,
    k: 4.112,
    c: '#353535',
    r: -12,
  },
  {
    d: 'M2775 4139 c-121 -24 -266 -125 -306 -212 -25 -55 -24 -93 4 -142 45 -79 157 -112 344 -102 132 7 213 27 318 78 116 56 175 118 175 183 0 64 -89 134 -225 176 -81 25 -234 34 -310 19z',
    vb: '2451 -4146 859 465',
    w: 859,
    h: 465,
    k: 2.26,
    c: '#6B8F72',
    r: 8,
  },
  {
    d: 'M3080 3585 c-290 -50 -600 -182 -699 -298 -59 -68 -66 -113 -26 -167 91 -124 474 -224 905 -237 181 -6 186 -5 248 20 96 38 167 85 253 165 87 82 129 152 129 216 -1 129 -130 234 -359 292 -78 20 -117 24 -235 23 -77 -1 -175 -7 -216 -14z',
    vb: '2330 -3599 1560 719',
    w: 1560,
    h: 719,
    k: 1.244,
    c: '#A9C4AD',
    r: -6,
  },
  {
    d: 'M3020 2711 c-393 -86 -693 -219 -833 -370 -74 -80 -98 -135 -98 -222 0 -62 4 -79 42 -157 26 -51 60 -103 85 -128 89 -86 280 -152 554 -193 653 -96 1099 -8 1228 244 30 60 41 186 23 262 -33 132 -147 292 -277 392 -80 60 -243 143 -329 166 -94 26 -292 29 -395 6z',
    vb: '2089 -2726 1941 1122',
    w: 1941,
    h: 1122,
    k: 1,
    c: '#C5D8C5',
    r: 14,
  },
];

export interface PbLoaderProps {
  /** Multiplier on the default size (~43px per stone at `1`). */
  size?: number;
  /** Seconds-based CSS time, e.g. `'0.15s'` — the delay between stones; the pulse is 7 steps long. */
  step?: string;
  className?: string;
}

/**
 * @description Pebble's loading indicator (docs/handoff/loader): four stones that pulse in
 * sequence. Styles live in `theme.css` (`.pebble-loader`). Announces itself to screen readers as a
 * "Loading" status; the animation slows under `prefers-reduced-motion`. Use `PbPageLoader` for the
 * common centered full-page case.
 * @param props - Size multiplier, optional pulse speed, and an extra class.
 */
export function PbLoader({ size = 1, step, className = '' }: PbLoaderProps): React.JSX.Element {
  const style = {
    '--pb-loader-unit': `${0.022 * size}px`,
    ...(step ? { '--pb-loader-step': step } : {}),
  } as CSSProperties;

  return (
    <div className={`pebble-loader ${className}`} role="status" aria-label="Loading" style={style}>
      {STONES.map((stone, index) => (
        <svg
          key={stone.vb}
          className="pebble-loader__stone"
          viewBox={stone.vb}
          aria-hidden="true"
          style={
            {
              '--i': index,
              '--w': stone.w,
              '--h': stone.h,
              '--k': stone.k,
              '--c': stone.c,
              '--r': `${stone.r}deg`,
            } as CSSProperties
          }
        >
          <path transform="scale(1,-1)" d={stone.d} />
        </svg>
      ))}
    </div>
  );
}
