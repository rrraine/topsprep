import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Account "Settings" tab/menu icon — prototype `ICON_PATHS.gear` (`Pebble
 * v4.dc.html`). Named distinctly from the plain small `GearIcon` (a different, simpler glyph used
 * elsewhere), since this is the rough-stroke 48x48 nav/account family. */
export function AccountSettingsIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="24" cy="24" r="6" className="fill-pb-icon-fill" />
      <path d="M24 7v6M24 35v6M7 24h6M35 24h6M12 12l4 4M32 32l4 4M36 12l-4 4M16 32l-4 4" />
    </RoughNavIcon>
  );
}
