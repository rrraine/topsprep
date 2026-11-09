import type { IconProps } from '../icon-props';
import { DomainBusinessIcon } from '../DomainBusinessIcon';
import { DomainDataIcon } from '../DomainDataIcon';
import { DomainSecurityIcon } from '../DomainSecurityIcon';
import { DomainSoftwareIcon } from '../DomainSoftwareIcon';

/** M1–M4 domain icon, keyed by `Domain.code` — the fallback `getTopicIcon` uses when a
 *  subtopic/topic name doesn't match any entry in `topic-icon-map.ts`. */
export const DOMAIN_ICON: Record<string, React.ComponentType<IconProps>> = {
  M1: DomainSoftwareIcon,
  M2: DomainDataIcon,
  M3: DomainSecurityIcon,
  M4: DomainBusinessIcon,
};

/** `DOMAIN_ICON[code]`, defaulting to the M1 icon for an unrecognized code instead of `undefined`. */
export function getDomainIcon(code: string): React.ComponentType<IconProps> {
  return DOMAIN_ICON[code] ?? DomainSoftwareIcon;
}
