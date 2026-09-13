import type { AdminSecurityInfo } from '@topsprep/types';
import { useState } from 'react';
import { PASSWORD_REQUIREMENTS } from '../../constants/security.constant';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { EyeIcon } from '../icons/EyeIcon';
import { EyeOffIcon } from '../icons/EyeOffIcon';
import { LockIcon } from '../icons/LockIcon';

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
}: SecurityTabPanelProps): React.JSX.Element {
  const [visiblePassword, setVisiblePassword] = useState<'current' | 'new' | 'confirm' | null>(
    null,
  );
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
          <div className="flex flex-col gap-1.5">
            <label htmlFor="currentPassword" className="text-xs font-semibold text-[#4a5565]">
              Current Password
            </label>
            <div className="relative">
              <input
                id="currentPassword"
                type={visiblePassword === 'current' ? 'text' : 'password'}
                value={passwordForm.currentPassword}
                onChange={(event) => onPasswordFieldChange('currentPassword', event.target.value)}
                placeholder="••••••••"
                className={`${INPUT_CLASSES} pr-11`}
              />
              <button
                type="button"
                onClick={() =>
                  setVisiblePassword((current) => (current === 'current' ? null : 'current'))
                }
                aria-label={
                  visiblePassword === 'current' ? 'Hide current password' : 'Show current password'
                }
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
              >
                {visiblePassword === 'current' ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="newPassword" className="text-xs font-semibold text-[#4a5565]">
              New Password
            </label>
            <div className="relative">
              <input
                id="newPassword"
                type={visiblePassword === 'new' ? 'text' : 'password'}
                value={passwordForm.newPassword}
                onChange={(event) => onPasswordFieldChange('newPassword', event.target.value)}
                placeholder="••••••••"
                className={`${INPUT_CLASSES} pr-11`}
              />
              <button
                type="button"
                onClick={() => setVisiblePassword((current) => (current === 'new' ? null : 'new'))}
                aria-label={visiblePassword === 'new' ? 'Hide new password' : 'Show new password'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
              >
                {visiblePassword === 'new' ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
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
            <label htmlFor="confirmPassword" className="text-xs font-semibold text-[#4a5565]">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="confirmPassword"
                type={visiblePassword === 'confirm' ? 'text' : 'password'}
                value={passwordForm.confirmPassword}
                onChange={(event) => onPasswordFieldChange('confirmPassword', event.target.value)}
                placeholder="••••••••"
                className={`${INPUT_CLASSES} pr-11`}
              />
              <button
                type="button"
                onClick={() =>
                  setVisiblePassword((current) => (current === 'confirm' ? null : 'confirm'))
                }
                aria-label={
                  visiblePassword === 'confirm' ? 'Hide confirm password' : 'Show confirm password'
                }
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
              >
                {visiblePassword === 'confirm' ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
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
          <button
            type="button"
            onClick={onToggleTwoFactor}
            className="shrink-0 rounded-lg border border-[#f5b731] px-3 py-1.5 text-xs font-medium text-[#f5b731] hover:bg-[#fef9eb]"
          >
            {security.twoFactorEnabled ? 'Disable' : 'Enable'}
          </button>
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
                    className="shrink-0 text-xs text-[#fb2c36] hover:underline"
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
