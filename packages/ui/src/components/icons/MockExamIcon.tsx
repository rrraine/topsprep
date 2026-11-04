import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Mock Exam mode-card icon (a stopwatch) — prototype `ICON_PATHS.mock` (`Pebble
 * v4.dc.html`). */
export function MockExamIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="24" cy="27" r="13" className="fill-pb-green-200" />
      <path d="M24 27l5-5M20 8h8M24 8v6M35 15l3-3" />
    </RoughNavIcon>
  );
}
