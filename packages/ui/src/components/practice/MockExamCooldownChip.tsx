import { useEffect, useState } from 'react';
import { PbBadge } from '../pebble/PbBadge';

export interface MockExamCooldownChipProps {
  /** ISO timestamp — `MockExamEligibility.cooldownEndsAt` when `availability === 'cooldown'`. */
  readonly cooldownEndsAt: string;
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * @description Live "available again in MM:SS" status pill for the post-submission Mock Exam
 * cooldown — ticks every second off `cooldownEndsAt` itself, so no extra network call is needed
 * just to update the display (the eligibility query's own poll is what eventually clears the
 * cooldown once the real deadline passes).
 */
export function MockExamCooldownChip({
  cooldownEndsAt,
}: MockExamCooldownChipProps): React.JSX.Element {
  const target = new Date(cooldownEndsAt).getTime();
  const [remainingMs, setRemainingMs] = useState(() => target - Date.now());

  useEffect(() => {
    setRemainingMs(target - Date.now());
    const id = setInterval(() => setRemainingMs(target - Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);

  return <PbBadge tone="green">Available in {formatRemaining(remainingMs)}</PbBadge>;
}
