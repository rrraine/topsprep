export interface ScoreRingProps {
  points: number;
  maxPoints: number;
  size?: number;
}

/**
 * @description The Results hero's score ring (Standards §6.18): a 112px circle with a conic
 * `green-500` fill for got/max auto-scored points, an 86px inner disc showing "60/75" + "points".
 * Always `green-500` regardless of the ratio — unlike `PbMasteryRing`'s weak/building/strong
 * color banding, this isn't a mastery indicator.
 */
export function ScoreRing({ points, maxPoints, size = 112 }: ScoreRingProps): React.JSX.Element {
  const fraction = maxPoints > 0 ? Math.max(0, Math.min(1, points / maxPoints)) : 0;
  const innerSize = Math.round(size * (86 / 112));

  return (
    <div
      className="relative shrink-0 rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(var(--pb-green-500) ${fraction * 360}deg, var(--pb-surface-3) 0deg)`,
      }}
      role="img"
      aria-label={`${points} of ${maxPoints} points`}
    >
      <div
        className="absolute flex flex-col items-center justify-center rounded-full bg-pb-surface"
        style={{
          width: innerSize,
          height: innerSize,
          top: (size - innerSize) / 2,
          left: (size - innerSize) / 2,
        }}
      >
        <span className="text-[20px] font-bold text-pb-ink">
          {points}/{maxPoints}
        </span>
        <span className="text-[11px] font-semibold text-pb-muted">points</span>
      </div>
    </div>
  );
}
