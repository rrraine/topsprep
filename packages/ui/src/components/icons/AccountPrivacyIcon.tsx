import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Account "Privacy" tab/menu icon — prototype `ICON_PATHS.sec` (`Pebble
 * v4.dc.html`). */
export function AccountPrivacyIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="11" y="21" width="26" height="19" rx="4" className="fill-pb-icon-fill" />
      <path d="M17 21v-5a7 7 0 0114 0v5M24 28v5" />
    </RoughNavIcon>
  );
}
