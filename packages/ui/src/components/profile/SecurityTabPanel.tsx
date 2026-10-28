import type { AdminSecurityInfo } from '@topsprep/types';
import { PASSWORD_REQUIREMENTS } from '../../constants/security.constant';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { LockIcon } from '../icons/LockIcon';
import { PasswordField } from '../PasswordField';

export interface SecurityPasswordFormState {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface SecurityTabPanelProps {
  security: AdminSecurityInfo;
  passwordForm: SecurityPasswordFormState;
  onPasswordFieldChange: (field: keyof SecurityPasswordFormState, value: string) => void;
  onSubmitPasswordChange: () => void;
  /** Inline feedback shown under the Update Password button after a submit attempt. */
  passwordNotice?: { type: 'success' | 'error'; message: string } | null;
  isSubmittingPassword?: boolean;
  onToggleTwoFactor: () => void;
  onRevokeSession: (sessionId: string) => void;
  /** `false` disables the 2FA Enable/Disable button with a "Coming soon" note — for a host whose
   *  backend can't store 2FA yet. Defaults to `true`. */
  twoFactorAvailable?: boolean;
  /** `false` disables per-session Revoke the same way. Defaults to `true`. */
  sessionRevokeAvailable?: boolean;
}

const INPUT_CLASSES =
  'h-[38px] w-full rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#101828] outline-none focus:border-navy';

/**
 * @description Security tab: Change Password form with a live requirements checklist and a
 * confirm-match check (both update as the user types, per the "inline validation" requirement),
 * a Two-Factor Authentication status card, and an Active Sessions list with per-session revoke.
 * The Update Password button stays disabled until every requirement passes and the confirmation
 * matches, so the inline checklist is the only feedback needed before submit. Falls back to an
 * empty-state message when `security.activeSessions` has no entries yet.
 * @param props - Security data, the password form's draft + change handlers, and the 2FA/session
 * action callbacks.
 */
export function SecurityTabPanel({
  security,
  passwordForm,
  onPasswordFieldChange,
  onSubmitPasswordChange,
  passwordNotice = null,
  isSubmittingPassword = false,
  onToggleTwoFactor,
  onRevokeSession,
  twoFactorAvailable = true,
  sessionRevokeAvailable = true,
}: SecurityTabPanelProps): React.JSX.Element {
  const unmetRequirements = PASSWORD_REQUIREMENTS.filter(
    (requirement) => !requirement.test(passwordForm.newPassword),
  );
  const hasTypedNewPassword = passwordForm.newPassword.length > 0;
  const confirmMismatch =
    passwordForm.confirmPassword.length > 0 &&
    passwordForm.confirmPassword !== passwordForm.newPassword;
  const canSubmit =
    passwordForm.currentPassword.length > 0 &&
    unmetRequirements.length === 0 &&
    !confirmMismatch &&
    passwordForm.confirmPassword.length > 0;

  return (
    <div className="flex flex-col gap-5 p-5 sm:p-6">
      <div className="flex flex-col gap-4">
        <p className="font-heading text-sm font-semibold text-[#101828]">Change Password</p>

        <div className="flex max-w-md flex-col gap-3">
          <PasswordField
            id="currentPassword"
            label="Current Password"
            value={passwordForm.currentPassword}
            onChange={(value) => onPasswordFieldChange('currentPassword', value)}
            placeholder="••••••••"
            inputClassName={INPUT_CLASSES}
          />

          <div className="flex flex-col gap-1.5">
            <PasswordField
              id="newPassword"
              label="New Password"
              value={passwordForm.newPassword}
              onChange={(value) => onPasswordFieldChange('newPassword', value)}
              placeholder="••••••••"
              inputClassName={INPUT_CLASSES}
            />
            {hasTypedNewPassword ? (
              <ul className="grid grid-cols-1 gap-1 pt-1 sm:grid-cols-2">
                {PASSWORD_REQUIREMENTS.map((requirement) => {
                  const isMet = requirement.test(passwordForm.newPassword);
                  return (
                    <li
                      key={requirement.id}
                      className={`flex items-center gap-1.5 text-[11px] ${
                        isMet ? 'text-[#16a34a]' : 'text-[#99a1af]'
                      }`}
                    >
                      <CheckCircleIcon className="size-3.5 shrink-0" />
                      {requirement.label}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <PasswordField
              id="confirmPassword"
              label="Confirm New Password"
              value={passwordForm.confirmPassword}
              onChange={(value) => onPasswordFieldChange('confirmPassword', value)}
              placeholder="••••••••"
              inputClassName={INPUT_CLASSES}
            />
            {confirmMismatch ? (
              <p className="text-[11px] text-[#ef4444]">Passwords do not match.</p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onSubmitPasswordChange}
            disabled={!canSubmit || isSubmittingPassword}
            className="mt-1 h-8 w-fit rounded-lg bg-[#f5b731] px-3 text-xs font-medium text-[#101828] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmittingPassword ? 'Updating…' : 'Update Password'}
          </button>

          {passwordNotice ? (
            <p
              className={`text-xs ${passwordNotice.type === 'success' ? 'text-[#16a34a]' : 'text-[#ef4444]'}`}
            >
              {passwordNotice.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-[#f3f4f6] pt-5">
        <div>
          <p className="font-heading text-sm font-semibold text-[#101828]">
            Two-Factor Authentication
          </p>
          <p className="pt-1 text-xs text-[#99a1af]">
            Add an extra layer of security to your account.
          </p>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 rounded-xl bg-[#f9fafb] p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#e5e7eb] bg-white">
              <LockIcon className="size-3.5 text-[#4a5565]" />
            </span>
            <div>
              <p className="text-xs font-medium text-[#1e2939]">Authenticator App</p>
              <p className="text-[11px] text-[#99a1af]">
                {security.twoFactorEnabled ? 'Enabled' : 'Not configured'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
            <button
              type="button"
              onClick={onToggleTwoFactor}
              disabled={!twoFactorAvailable}
              className="rounded-lg border border-[#f5b731] px-3 py-1.5 text-xs font-medium text-[#f5b731] hover:bg-[#fef9eb] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
            >
              {security.twoFactorEnabled ? 'Disable' : 'Enable'}
            </button>
            {twoFactorAvailable ? null : (
              <span className="text-[10px] text-[#99a1af]">Coming soon</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-[#f3f4f6] pt-5">
        <p className="font-heading text-sm font-semibold text-[#101828]">Active Sessions</p>

        {security.activeSessions.length === 0 ? (
          <p className="py-2 text-xs text-[#99a1af]">No active sessions on record.</p>
        ) : (
          <ul>
            {security.activeSessions.map((session) => (
              <li
                key={session.id}
                className="flex flex-col items-start justify-between gap-2 border-b border-[#f9fafb] py-3 last:border-b-0 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#1e2939]">
                    {session.device}
                    {session.isCurrent ? (
                      <span className="rounded-full bg-[#fef9eb] px-2 py-0.5 text-[10px] font-semibold text-[#c9940a]">
                        Current
                      </span>
                    ) : null}
                  </p>
                  <p className="pt-0.5 text-[11px] text-[#99a1af]">
                    {session.location} · {session.lastActiveLabel}
                  </p>
                </div>
                {session.isCurrent ? null : (
                  <button
                    type="button"
                    onClick={() => onRevokeSession(session.id)}
                    disabled={!sessionRevokeAvailable}
                    title={sessionRevokeAvailable ? undefined : 'Coming soon'}
                    className="shrink-0 text-xs text-[#fb2c36] hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:no-underline"
                  >
                    Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
