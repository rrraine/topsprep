import type { DashboardActivityIcon, DashboardActivityItem } from '@topsprep/types';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { DocumentIcon } from '../icons/DocumentIcon';
import { FlagIcon } from '../icons/FlagIcon';
import { UserPlusIcon } from '../icons/UserPlusIcon';

const ICONS: Record<DashboardActivityIcon, React.ComponentType<{ className?: string }>> = {
  assessment: CheckCircleIcon,
  content: DocumentIcon,
  user: UserPlusIcon,
  review: FlagIcon,
};

const BADGE_CLASSES: Record<DashboardActivityIcon, { badge: string; icon: string }> = {
  assessment: { badge: 'bg-[#fef9eb]', icon: 'text-[#f5b731]' },
  content: { badge: 'bg-[#eef2ff]', icon: 'text-[#6366f1]' },
  user: { badge: 'bg-[#fef9eb]', icon: 'text-[#f5b731]' },
  review: { badge: 'bg-[#fffbeb]', icon: 'text-[#f59e0b]' },
};

export interface DashboardRecentActivityProps {
  items: DashboardActivityItem[];
}

/**
 * @description "Recent Activity" feed: one row per event with a tone-colored icon badge, a
 * title/subtitle pair, and a relative timestamp. Purely presentational.
 * @param props - The activity items to render, in display order (most recent first).
 */
export function DashboardRecentActivity({
  items,
}: DashboardRecentActivityProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const tone = BADGE_CLASSES[item.icon];
        return (
          <div key={item.id} className="flex items-start gap-2.5">
            <div
              className={`flex size-7 shrink-0 items-center justify-center rounded-full ${tone.badge}`}
            >
              <Icon className={`size-[13px] ${tone.icon}`} />
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="truncate text-xs font-medium text-[#1e2939]">{item.title}</p>
              <p className="truncate text-[11px] text-[#99a1af]">{item.subtitle}</p>
            </div>
            <p className="shrink-0 pt-0.5 text-[10px] text-[#99a1af]">{item.timestamp}</p>
          </div>
        );
      })}
    </div>
  );
}
