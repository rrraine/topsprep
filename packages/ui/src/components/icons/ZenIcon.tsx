import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Zen Mode mode-card icon (a leaf) — prototype `ICON_PATHS.zen` (`Pebble
 * v4.dc.html`). */
export function ZenIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path
        d="M24 38c-9-3-14-9-14-16 6 0 11 3 14 8 3-5 8-8 14-8 0 7-5 13-14 16z"
        className="fill-pb-green-200"
      />
      <path d="M24 30c-3-5-3-11 0-17 3 6 3 12 0 17z" />
    </RoughNavIcon>
  );
}
