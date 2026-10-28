export type UserManagementStatTone = 'gold' | 'indigo';

const TONE_CLASSES: Record<UserManagementStatTone, string> = {
  gold: 'text-pb-green-700',
  indigo: 'text-pb-ink',
};

export interface UserManagementStatCardProps {
  label: string;
  value: number;
  tone: UserManagementStatTone;
}

/**
 * @description A compact top-row stat card for the User Management page (e.g. "Total Users"): a
 * tone-colored headline number over a muted label, no icon. Purely presentational.
 * @param props - The label, value, and accent tone to render.
 */
export function UserManagementStatCard({
  label,
  value,
  tone,
}: UserManagementStatCardProps): React.JSX.Element {
  return (
    <div className="rounded-[22px] border border-pb-border bg-pb-surface px-[22px] py-4">
      <p
        className={`text-[26px] leading-none font-bold tracking-[-0.02em] tabular-nums ${TONE_CLASSES[tone]}`}
      >
        {value.toLocaleString()}
      </p>
      <p className="truncate pt-2 text-xs font-medium text-pb-muted">{label}</p>
    </div>
  );
}
