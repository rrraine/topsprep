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
  gold: { badge: 'bg-pb-green-50', icon: 'text-pb-green-700', delta: 'text-pb-green-700' },
  indigo: { badge: 'bg-pb-surface-3', icon: 'text-pb-ink', delta: 'text-pb-ink' },
  amber: { badge: 'bg-pb-surface-3', icon: 'text-pb-ink', delta: 'text-pb-ink' },
  red: { badge: 'bg-pb-red-50', icon: 'text-pb-red-600', delta: 'text-pb-red-600' },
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
    <div className="flex w-full min-w-0 items-start gap-3 rounded-[22px] border border-pb-border bg-pb-surface px-[22px] py-5">
      <div
        className={`flex size-11 shrink-0 items-center justify-center rounded-[14px] ${tone.badge}`}
      >
        <Icon className={`size-[18px] ${tone.icon}`} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate text-xs font-medium text-pb-muted">{card.label}</p>
        <p className="truncate pt-1 text-[30px] leading-none font-bold tracking-[-0.02em] text-pb-ink tabular-nums">
          {card.value.toLocaleString()}
        </p>
        <p
          className={`truncate pt-2 text-[11px] font-semibold ${isEmpty ? 'text-pb-muted' : tone.delta}`}
        >
          {card.deltaLabel}
        </p>
      </div>
    </div>
  );
}
