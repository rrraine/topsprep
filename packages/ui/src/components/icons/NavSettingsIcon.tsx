import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Sidebar "Settings" icon — prototype `ICON_PATHS.gear` (`Pebble v4.dc.html`). */
export function NavSettingsIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="24" cy="24" r="6" className="fill-pb-green-200" />
      <path d="M24 7v6M24 35v6M7 24h6M35 24h6M12 12l4 4M32 32l4 4M36 12l-4 4M16 32l-4 4" />
    </RoughNavIcon>
  );
}
