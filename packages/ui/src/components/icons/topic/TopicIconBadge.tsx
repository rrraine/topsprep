import { getDomainIcon } from './domain-icon-map';
import { getTopicIcon } from './topic-icon-map';

export interface TopicIconBadgeProps {
  /** Subtopic/topic name, matched against `topic-icon-map.ts`'s keyword table. */
  name: string;
  /** Parent Domain's code (`M1`–`M4`) — used as the icon fallback when nothing matches. */
  domainCode: string;
  className?: string;
}

/**
 * @description Resolves and renders a subtopic/topic's concept icon. Kept as its own component
 * (rather than inlining `getTopicIcon` at each call site) so the dynamic icon lookup lives in a
 * package without the `react-hooks/static-components` rule — callers in `apps/student` just
 * render this, never hold the resolved icon component in a local variable themselves.
 */
export function TopicIconBadge({
  name,
  domainCode,
  className,
}: TopicIconBadgeProps): React.JSX.Element {
  const Icon = getTopicIcon(name, getDomainIcon(domainCode));
  return <Icon className={className} />;
}
