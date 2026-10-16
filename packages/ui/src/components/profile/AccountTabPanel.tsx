import type {
  AdminAccountDetails,
  AdminProfileAccount,
  UpdateAdminProfileRequest,
} from '@topsprep/types';

export interface AccountTabPanelProps {
  account: AdminProfileAccount;
  accountDetails: AdminAccountDetails;
  isEditing: boolean;
  draft: UpdateAdminProfileRequest;
  onDraftChange: (patch: Partial<UpdateAdminProfileRequest>) => void;
}

const ROLE_LABEL: Record<AdminProfileAccount['role'], string> = {
  ADMIN: 'Administrator',
  STUDENT: 'Student',
};

const FIELD_LABEL_CLASSES = 'text-xs font-semibold text-[#4a5565]';
const READ_ONLY_VALUE_CLASSES = 'rounded-lg bg-[#f9fafb] px-3 py-2 text-sm text-[#1e2939]';
const INPUT_CLASSES =
  'h-[38px] rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#101828] placeholder-[#99a1af] outline-none focus:border-navy';

/**
 * @description Account tab: First Name / Last Name / Email Address / Role / Phone Number in a
 * two-column grid, followed by a read-only Account Details row (Account Type, Member Since, Last
 * Login). Role is always read-only — a self-service profile edit is not how role changes happen,
 * per the server-verified-role rule in CLAUDE.md. In `isEditing` mode, the name/Email/Phone
 * fields render as inputs
 * bound to `draft`; every field falls back to an em dash (view) or placeholder copy (edit) when
 * empty, so a profile record with missing details never renders a blank box.
 * @param props - Committed account/account-details data, edit state, and the draft + its setter.
 */
export function AccountTabPanel({
  account,
  accountDetails,
  isEditing,
  draft,
  onDraftChange,
}: AccountTabPanelProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5 p-5 sm:p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="profileFirstName" className={FIELD_LABEL_CLASSES}>
            First Name
          </label>
          {isEditing ? (
            <input
              id="profileFirstName"
              type="text"
              value={draft.firstName}
              onChange={(event) => onDraftChange({ firstName: event.target.value })}
              placeholder="Not set"
              autoComplete="given-name"
              className={INPUT_CLASSES}
            />
          ) : (
            <p className={READ_ONLY_VALUE_CLASSES}>{account.firstName.trim() || '—'}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="profileLastName" className={FIELD_LABEL_CLASSES}>
            Last Name
          </label>
          {isEditing ? (
            <input
              id="profileLastName"
              type="text"
              value={draft.lastName}
              onChange={(event) => onDraftChange({ lastName: event.target.value })}
              placeholder="Not set"
              autoComplete="family-name"
              className={INPUT_CLASSES}
            />
          ) : (
            <p className={READ_ONLY_VALUE_CLASSES}>{account.lastName.trim() || '—'}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="profileEmail" className={FIELD_LABEL_CLASSES}>
            Email Address
          </label>
          {isEditing ? (
            <input
              id="profileEmail"
              type="email"
              value={draft.email}
              onChange={(event) => onDraftChange({ email: event.target.value })}
              placeholder="Not set"
              className={INPUT_CLASSES}
            />
          ) : (
            <p className={READ_ONLY_VALUE_CLASSES}>{account.email.trim() || '—'}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>Role</span>
          <p className={READ_ONLY_VALUE_CLASSES}>{ROLE_LABEL[account.role]}</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="profilePhone" className={FIELD_LABEL_CLASSES}>
            Phone Number
          </label>
          {isEditing ? (
            <input
              id="profilePhone"
              type="tel"
              value={draft.phoneNumber}
              onChange={(event) => onDraftChange({ phoneNumber: event.target.value })}
              placeholder="Not set"
              className={INPUT_CLASSES}
            />
          ) : (
            <p className={READ_ONLY_VALUE_CLASSES}>{account.phoneNumber.trim() || '—'}</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-[#f3f4f6] pt-4">
        <p className={FIELD_LABEL_CLASSES}>Account Details</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-[#f9fafb] p-3">
            <p className="text-[10px] text-[#99a1af]">Account Type</p>
            <p className="pt-0.5 text-sm font-medium text-[#364153]">
              {accountDetails.accountType.trim() || '—'}
            </p>
          </div>
          <div className="rounded-lg bg-[#f9fafb] p-3">
            <p className="text-[10px] text-[#99a1af]">Member Since</p>
            <p className="pt-0.5 text-sm font-medium text-[#364153]">
              {accountDetails.memberSince.trim() || '—'}
            </p>
          </div>
          <div className="rounded-lg bg-[#f9fafb] p-3">
            <p className="text-[10px] text-[#99a1af]">Last Login</p>
            <p className="pt-0.5 text-sm font-medium text-[#364153]">
              {accountDetails.lastLogin.trim() || '—'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
