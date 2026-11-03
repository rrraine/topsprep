import type { AdminProfileAccount } from '@topsprep/types';

export interface ProfileHeaderCardProps {
  account: AdminProfileAccount;
  isEditing: boolean;
  onEditClick: () => void;
  onCancelClick: () => void;
  onSaveClick: () => void;
  isSaving?: boolean;
}

const ROLE_LABEL: Record<AdminProfileAccount['role'], string> = {
  ADMIN: 'Administrator',
  ADMIN_REVIEWER: 'Review Admin',
  STUDENT: 'Student',
};

/**
 * @description Profile page header: avatar initials, name/email/role/department summary, and the
 * single Edit Profile control shared by all three tabs. Toggling `isEditing` swaps that control
 * for a Cancel / Save Changes pair — the caller owns the actual edit state and draft values so
 * this component stays presentation-only. Falls back to placeholder copy when `account` fields
 * are empty (e.g. a profile record with no phone/department on file yet).
 * @param props - The account summary to display, edit state, and the header button callbacks.
 */
export function ProfileHeaderCard({
  account,
  isEditing,
  onEditClick,
  onCancelClick,
  onSaveClick,
  isSaving = false,
}: ProfileHeaderCardProps): React.JSX.Element {
  const displayName = account.fullName.trim() || 'Unnamed Administrator';
  const displayEmail = account.email.trim() || 'No email on file';

  return (
    <div className="flex w-full flex-col items-start gap-4 rounded-xl border border-[#f3f4f6] bg-white p-6 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#fef9eb] text-xl font-bold text-[#c9940a]">
          {account.avatarInitials || '—'}
        </span>
        <div className="flex min-w-0 flex-col items-start">
          <h1 className="truncate font-heading text-lg font-bold text-[#101828]">{displayName}</h1>
          <p className="truncate text-sm text-[#99a1af]">{displayEmail}</p>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <span className="shrink-0 rounded-full bg-[#fef9eb] px-2.5 py-0.5 text-xs font-semibold text-[#c9940a]">
              {ROLE_LABEL[account.role]}
            </span>
            {account.department.trim() ? (
              <span className="text-xs text-[#99a1af]">{account.department}</span>
            ) : null}
          </div>
        </div>
      </div>

      {isEditing ? (
        <div className="flex shrink-0 items-center gap-2 self-start">
          <button
            type="button"
            onClick={onCancelClick}
            disabled={isSaving}
            className="rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#4a5565] hover:bg-[#f9fafb] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSaveClick}
            disabled={isSaving}
            className="rounded-lg bg-[#f5b731] px-3 py-1.5 text-xs font-medium text-[#101828] hover:brightness-95 disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onEditClick}
          className="shrink-0 self-start rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#4a5565] hover:bg-[#f9fafb]"
        >
          Edit Profile
        </button>
      )}
    </div>
  );
}
