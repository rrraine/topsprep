import { RoughNavIcon } from './RoughNavIcon';
import type { IconProps } from './icon-props';

/** @description M2 Data Management icon — prototype `ICON_PATHS.data` (`Pebble v4.dc.html`). */
export function DomainDataIcon({ className }: IconProps): React.JSX.Element {
  return (
    <RoughNavIcon className={className}>
      <ellipse cx="24" cy="12" rx="12" ry="5" className="fill-pb-green-200" />
      <path d="M12 12v23c0 2.8 5.4 5 12 5s12-2.2 12-5V12M12 23.5c0 2.8 5.4 5 12 5s12-2.2 12-5" />
    </RoughNavIcon>
  );
}
