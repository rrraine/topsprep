import { Icon } from '@iconify/react';
import './lucide-registry';
import { resolveTopicIconName, type TopicIconNameContext } from './topic-icon-map';

export interface TopicIconProps extends TopicIconNameContext {
  className?: string;
  /** Pixel size for both width and height — same value on desktop and mobile so the badge never
   *  needs a breakpoint-specific variant. Defaults to 20, matching the other inline icons rendered
   *  alongside topic/subtopic rows. */
  size?: number;
}

/**
 * @description Renders a topic/subtopic's icon, resolved automatically from its name (and, when
 * available, its parent Subsection/Section names) via `resolveTopicIconName`. Kept as its own
 * component — rather than resolving the icon name at each call site — so every caller renders the
 * same sized, identically styled icon regardless of platform.
 */
export function TopicIcon({
  topicName,
  subsectionName,
  sectionName,
  className,
  size = 20,
}: TopicIconProps): React.JSX.Element {
  const iconName = resolveTopicIconName({ topicName, subsectionName, sectionName });
  return (
    <Icon
      icon={`lucide:${iconName}`}
      className={className}
      width={size}
      height={size}
      aria-hidden="true"
    />
  );
}
