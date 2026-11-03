import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Sidebar "Dashboard" icon — prototype `ICON_PATHS.home` (`Pebble v4.dc.html`). */
export function NavDashboardIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M8 23L24 9l16 14" />
      <path d="M13 19v20h22V19" className="fill-pb-icon-fill" />
      <path d="M21 39v-9h6v9" />
    </RoughNavIcon>
  );
}
