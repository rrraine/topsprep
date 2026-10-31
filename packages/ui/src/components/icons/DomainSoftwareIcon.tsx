import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description M1 Software Development icon — prototype `ICON_PATHS.sw` (`Pebble v4.dc.html`). */
export function DomainSoftwareIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <path d="M17 15l-9 9 9 9M31 15l9 9-9 9" />
      <path d="M27 11l-6 26" />
    </RoughNavIcon>
  );
}
