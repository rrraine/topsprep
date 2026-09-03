export type UserManagementStatTone = 'gold' | 'indigo';

const TONE_CLASSES: Record<UserManagementStatTone, string> = {
  gold: 'text-[#f5b731]',
  indigo: 'text-[#6366f1]',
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
    <div className="rounded-xl border-[0.6px] border-[#f3f4f6] bg-white px-4 py-3">
      <p className={`font-heading text-lg font-bold ${TONE_CLASSES[tone]}`}>
        {value.toLocaleString()}
      </p>
      <p className="truncate pt-1 text-[11px] text-[#99a1af]">{label}</p>
    </div>
  );
}
