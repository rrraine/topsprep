import type { DashboardKpiCard, DashboardKpiIcon, DashboardKpiTone } from '@topsprep/types';
import { ClockIcon } from '../icons/ClockIcon';
import { DocumentIcon } from '../icons/DocumentIcon';
import { PulseIcon } from '../icons/PulseIcon';
import { UsersIcon } from '../icons/UsersIcon';

const ICONS: Record<DashboardKpiIcon, React.ComponentType<{ className?: string }>> = {
  users: UsersIcon,
  'active-users': PulseIcon,
  questions: DocumentIcon,
  review: ClockIcon,
};

const TONE_CLASSES: Record<DashboardKpiTone, { badge: string; icon: string; delta: string }> = {
  gold: { badge: 'bg-[#fef9eb]', icon: 'text-[#f5b731]', delta: 'text-[#f5b731]' },
  indigo: { badge: 'bg-[#eef2ff]', icon: 'text-[#6366f1]', delta: 'text-[#6366f1]' },
  amber: { badge: 'bg-[#fffbeb]', icon: 'text-[#f59e0b]', delta: 'text-[#f59e0b]' },
  red: { badge: 'bg-[#fef2f2]', icon: 'text-[#ef4444]', delta: 'text-[#ef4444]' },
};

export interface DashboardStatCardProps {
  card: DashboardKpiCard;
  /** True when `card` is a per-slot fallback (value 0, `deltaLabel` is an empty-data message). */
  isEmpty?: boolean;
}

/**
 * @description One top-row KPI card (e.g. "Total Users"): a tone-colored icon badge, a label, the
 * headline number, and a delta/context line underneath. When `isEmpty` is set, the delta line
 * renders in neutral gray instead of the metric's tone color, since it's a fallback message
 * ("No user data available yet.") rather than a real trend. Purely presentational.
 * @param props - The KPI card data to render and whether it's a fallback slot.
 */
export function DashboardStatCard({
  card,
  isEmpty = false,
}: DashboardStatCardProps): React.JSX.Element {
  const Icon = ICONS[card.icon];
  const tone = TONE_CLASSES[card.tone];

  return (
    <div className="flex w-full min-w-0 items-start gap-3 rounded-xl border-[0.6px] border-[#f3f4f6] bg-white p-4">
      <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tone.badge}`}>
        <Icon className={`size-[18px] ${tone.icon}`} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate text-xs text-[#99a1af]">{card.label}</p>
        <p className="font-heading truncate pt-0.5 text-2xl font-bold text-[#101828]">
          {card.value.toLocaleString()}
        </p>
        <p className={`truncate pt-1 text-[11px] ${isEmpty ? 'text-[#99a1af]' : tone.delta}`}>
          {card.deltaLabel}
        </p>
      </div>
    </div>
  );
}
