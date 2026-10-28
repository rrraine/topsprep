import type { ReactNode } from 'react';

export interface UserProfileActionCardProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction?: () => void;
  icon?: ReactNode;
  /** `danger` matches the Suspend Account button (red); `default` matches Export Report (bordered). */
  variant?: 'default' | 'danger';
}

const VARIANT_CLASSES: Record<NonNullable<UserProfileActionCardProps['variant']>, string> = {
  default: 'border-pb-ink bg-pb-surface text-pb-ink hover:bg-pb-surface-3',
  danger: 'border-pb-red-600 bg-pb-surface text-pb-red-600 hover:bg-pb-red-50',
};

/**
 * @description Title + description + single action button row, used for both "Account Status"
 * (Suspend/Reactivate Account) and "Student Report" (Export Report) on the Single User Profile
 * page — same shape, different button styling and optional icon.
 * @param props - The card's copy, its action button's label/icon/variant, and the click handler.
 */
export function UserProfileActionCard({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  variant = 'default',
}: UserProfileActionCardProps): React.JSX.Element {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[22px] border border-pb-border bg-pb-surface px-5 py-5 sm:px-[26px] sm:py-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 className="text-[15px] font-bold text-pb-ink">{title}</h2>
        <p className="pt-1 text-xs leading-relaxed text-pb-muted">{description}</p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className={`pb-hit flex h-9 shrink-0 items-center gap-2 rounded-full border-[1.5px] px-4 text-xs font-semibold transition-[background-color,border-color] duration-200 ${VARIANT_CLASSES[variant]}`}
      >
        {icon}
        {actionLabel}
      </button>
    </div>
  );
}
