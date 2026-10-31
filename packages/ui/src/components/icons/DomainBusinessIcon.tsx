import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description M4 IT Business icon — prototype `ICON_PATHS.biz` (`Pebble v4.dc.html`). */
export function DomainBusinessIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <rect x="8" y="15" width="32" height="23" rx="4" />
      <path d="M18 15v-4h12v4M8 25h32" />
      <rect x="21" y="22" width="6" height="6" rx="1.5" className="fill-pb-green-200" />
    </RoughNavIcon>
  );
}
