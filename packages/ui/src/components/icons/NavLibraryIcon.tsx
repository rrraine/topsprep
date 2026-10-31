import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description Sidebar "Library" icon — prototype `ICON_PATHS.lib` (`Pebble v4.dc.html`). */
export function NavLibraryIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M24 14c-4-3-9-4-14-3v25c5-1 10 0 14 3 4-3 9-4 14-3V11c-5-1-10 0-14 3z" />
      <path d="M24 14v25" />
      <path d="M15 19h4M15 25h4" className="stroke-pb-green-accent" />
    </RoughNavIcon>
  );
}
