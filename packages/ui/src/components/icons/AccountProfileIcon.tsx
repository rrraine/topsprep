import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Account "Profile" tab/menu icon — prototype `ICON_PATHS.user` (`Pebble
 * v4.dc.html`). */
export function AccountProfileIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <circle cx="24" cy="17" r="8" className="fill-pb-green-200" />
      <path d="M9 40c1-8 7-12 15-12s14 4 15 12" />
    </RoughNavIcon>
  );
}
