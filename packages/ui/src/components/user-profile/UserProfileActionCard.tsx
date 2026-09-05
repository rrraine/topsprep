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
  default: 'border border-[#e5e7eb] text-[#364153] hover:bg-[#f9fafb]',
  danger: 'bg-[#fef2f2] text-[#ef4444] hover:brightness-95',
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
    <div className="flex flex-col items-start gap-3 rounded-xl border border-[#f3f4f6] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-heading text-sm font-semibold text-[#101828]">{title}</p>
        <p className="pt-0.5 text-xs text-[#99a1af]">{description}</p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${VARIANT_CLASSES[variant]}`}
      >
        {icon}
        {actionLabel}
      </button>
    </div>
  );
}
