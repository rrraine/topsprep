import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Sidebar "Review" icon — prototype `ICON_PATHS.practice` (`Pebble v4.dc.html`). */
export function NavReviewIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M12 36l2.5-9.5L32 9l7 7-17.5 17.5z" className="fill-pb-green-200" />
      <path d="M28 13l7 7M12 36l9.5-2.5" />
    </RoughNavIcon>
  );
}
