export interface PbHourglassProps {
  /** Days remaining — drives how much sand has fallen (prototype: `rem = days / 90`, clamped). */
  days: number;
  className?: string;
}

const DECAY_WINDOW_DAYS = 90;
const GLASS_PATH =
  'M9.5 8C9.5 17 17.5 22 18.6 28C17.5 34 9.5 39 9.5 48H30.5C30.5 39 22.5 34 21.4 28C22.5 22 30.5 17 30.5 8Z';

/**
 * @description The TOPCIT countdown's hourglass (prototype's `hourglassEl()`): sand drains from
 * the top bulb into the bottom one as `days` counts down over a 90-day window, with a falling-sand
 * streak while there's sand left in both bulbs, and the whole glass tips over on a slow 9s cycle
 * (`pbGlassTip`/`pbSandFall` keyframes, `packages/ui/src/styles/pebble.css`). Pure presentation —
 * no internal state, so it re-renders correctly whenever `days` changes upstream.
 */
export function PbHourglass({ days, className = '' }: PbHourglassProps): React.JSX.Element {
  const rem = Math.max(0, Math.min(1, days / DECAY_WINDOW_DAYS));
  const topH = 17 * rem;
  const botH = 17 * (1 - rem);
  const clipId = 'pb-hourglass-clip';

  return (
    <svg
      viewBox="0 0 40 56"
      className={className}
      style={{ overflow: 'visible' }}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={GLASS_PATH} />
        </clipPath>
      </defs>
      <g
        className="motion-safe:[animation:pbGlassTip_9s_ease-in-out_infinite]"
        style={{ transformOrigin: '20px 28px' }}
      >
        <path d={GLASS_PATH} fill="var(--pb-surface)" />
        <g clipPath={`url(#${clipId})`}>
          <path
            d={`M0 ${28 - topH}Q20 ${28 - topH + Math.min(4, topH)} 40 ${28 - topH}V28H0Z`}
            fill="var(--pb-green-500)"
          />
          <path
            d={`M8 48V${48 - botH}Q20 ${48 - botH - 5} 32 ${48 - botH}V48Z`}
            fill="var(--pb-green-500)"
          />
        </g>
        {rem > 0 && rem < 1 ? (
          <line
            x1={20}
            y1={28.5}
            x2={20}
            y2={48 - botH - 2}
            stroke="var(--pb-green-500)"
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeDasharray="2 2.5"
            className="motion-safe:[animation:pbSandFall_0.9s_linear_infinite]"
          />
        ) : null}
        <path
          d="M12.5 11C12.8 15.5 15 18.6 17 21"
          fill="none"
          stroke="var(--pb-border-strong)"
          strokeWidth={1.2}
          strokeLinecap="round"
        />
        <path
          d="M12.5 45C12.8 41.5 14.5 38.8 16.4 37"
          fill="none"
          stroke="var(--pb-border-strong)"
          strokeWidth={1.2}
          strokeLinecap="round"
        />
        <path
          d={GLASS_PATH}
          fill="none"
          stroke="var(--pb-ink)"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <rect x={3} y={3.5} width={34} height={5} rx={2.5} fill="var(--pb-ink)" />
        <rect x={3} y={47.5} width={34} height={5} rx={2.5} fill="var(--pb-ink)" />
      </g>
    </svg>
  );
}
