import type { IconProps } from './icon-props';

/**
 * @description The Pebble leaf/swirl mark, as live SVG paths painted with `currentColor` — not a
 * static asset — so it reads the surrounding text color and flips correctly between light and
 * dark mode without needing a separate `-dark` file (Standards §2.5's "icons are rebuilt per
 * theme" rule exists for *raster/data-URI* icons; this one is inline markup, so `currentColor`
 * already does the job). Source paths: `docs/.../design_handoff_library_practice/assets/
 * pebble-icon.svg`.
 */
export function PebbleMarkIcon({ className, style }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="190 150 270 310" className={className} style={style} aria-hidden="true">
      <g
        transform="translate(0.000000,612.000000) scale(0.100000,-0.100000)"
        fill="currentColor"
        stroke="none"
      >
        <path d="M2975 4511 c-76 -20 -119 -60 -131 -121 -15 -72 121 -140 280 -140 90 0 143 12 176 38 18 15 20 21 11 45 -15 38 -84 110 -142 147 -52 34 -134 47 -194 31z" />
        <path d="M2775 4139 c-121 -24 -266 -125 -306 -212 -25 -55 -24 -93 4 -142 45 -79 157 -112 344 -102 132 7 213 27 318 78 116 56 175 118 175 183 0 64 -89 134 -225 176 -81 25 -234 34 -310 19z" />
        <path d="M3080 3585 c-290 -50 -600 -182 -699 -298 -59 -68 -66 -113 -26 -167 91 -124 474 -224 905 -237 181 -6 186 -5 248 20 96 38 167 85 253 165 87 82 129 152 129 216 -1 129 -130 234 -359 292 -78 20 -117 24 -235 23 -77 -1 -175 -7 -216 -14z" />
        <path d="M3020 2711 c-393 -86 -693 -219 -833 -370 -74 -80 -98 -135 -98 -222 0 -62 4 -79 42 -157 26 -51 60 -103 85 -128 89 -86 280 -152 554 -193 653 -96 1099 -8 1228 244 30 60 41 186 23 262 -33 132 -147 292 -277 392 -80 60 -243 143 -329 166 -94 26 -292 29 -395 6z" />
      </g>
    </svg>
  );
}
