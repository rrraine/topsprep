import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Sidebar "Progress" icon — prototype `ICON_PATHS.progress` (`Pebble v4.dc.html`). */
export function NavProgressIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M9 39h31" />
      <rect x="12" y="26" width="6" height="11" rx="1.5" />
      <rect x="21" y="18" width="6" height="19" rx="1.5" className="fill-pb-icon-fill" />
      <rect x="30" y="10" width="6" height="27" rx="1.5" />
    </RoughNavIcon>
  );
}
