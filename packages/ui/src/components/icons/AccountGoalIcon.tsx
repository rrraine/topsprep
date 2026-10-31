import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Account "Study Goal" tab/menu icon — prototype `ICON_PATHS.goal` (`Pebble
 * v4.dc.html`). */
export function AccountGoalIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="24" cy="24" r="15" />
      <circle cx="24" cy="24" r="9" className="fill-pb-green-200" />
      <circle cx="24" cy="24" r="3" className="fill-pb-ink" />
    </RoughNavIcon>
  );
}
