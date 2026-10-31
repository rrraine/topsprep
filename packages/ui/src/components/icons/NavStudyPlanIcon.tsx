import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Sidebar "Study plan" icon — prototype `ICON_PATHS.plan` (`Pebble v4.dc.html`). */
export function NavStudyPlanIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="9" y="12" width="30" height="27" rx="4" />
      <path d="M9 20h30M17 8v8M31 8v8" />
      <path d="M17 29l4 4 9-8" className="stroke-pb-green-accent" />
    </RoughNavIcon>
  );
}
