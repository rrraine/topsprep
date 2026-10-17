'use client';

import { useState } from 'react';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_REQUIREMENTS,
  meetsPasswordRequirements,
} from '../../constants/security.constant';
import {
  RESET_PASSWORD_FAILURE_MESSAGES,
  RESET_PASSWORD_SUCCESS_MESSAGE,
} from '../../lib/password-reset';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { PasswordField } from '../PasswordField';
import { AuthPageLayout, AuthPlainCard, type AuthBrandProps } from './AuthPageLayout';

/** Which body the reset screen shows: the form, the "please log in" note, or a dead-link note. */
export type ResetPasswordScreenStatus = 'form' | 'success' | 'invalid-link';

export interface ResetPasswordScreenProps extends AuthBrandProps {
  status: ResetPasswordScreenStatus;
  /** User-facing failure message for the form (weak password, rate limit, network), or `null`. */
  errorMessage?: string | null;
  /** True while the host app's request is in flight — disables the submit button. */
  isSubmitting?: boolean;
  onSubmit: (newPassword: string) => void;
  onSignIn: () => void;
  onRequestNewLink: () => void;
}

const LABEL_CLASS = 'text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase';
const INPUT_CLASS =
  'h-[42px] w-full rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy';
const TOGGLE_CLASS =
  'absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#99a1af] hover:text-[#4a5565]';

/**
 * @description Screen behind the emailed `/reset-password?token=...` link: new + confirm
 * password fields with live rule hints (the same `PASSWORD_REQUIREMENTS` as sign-up), then a
 * "please log in" note on success, or a "request a new link" note for an invalid, used, expired,
 * or missing token. Never signs the user in. Purely presentational — the host app owns the token
 * and the API call.
 * @param props - Brand copy overrides, screen status, request state, and callbacks.
 */
export function ResetPasswordScreen({
  status,
  errorMessage,
  isSubmitting = false,
  onSubmit,
  onSignIn,
  onRequestNewLink,
  ...brand
}: ResetPasswordScreenProps): React.JSX.Element {
  return (
    <AuthPageLayout {...brand}>
      <AuthPlainCard>
        {status === 'form' ? (
          <ResetPasswordForm
            errorMessage={errorMessage}
            isSubmitting={isSubmitting}
            onSubmit={onSubmit}
          />
        ) : null}

        {status === 'success' ? (
          <>
            <h2 className="font-heading text-xl font-bold text-[#101828]">Password updated</h2>
            <p
              role="status"
              className="mt-4 flex items-start gap-2 rounded-lg bg-[#f0fdf4] p-3 text-sm text-[#166534]"
            >
              <CheckCircleIcon className="mt-0.5 size-4 shrink-0" />
              <span>
                {RESET_PASSWORD_SUCCESS_MESSAGE} You&apos;ve been signed out on every device.
              </span>
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="mt-6 h-10 rounded-lg bg-gold text-sm font-semibold text-white hover:bg-gold/90"
            >
              Sign in
            </button>
          </>
        ) : null}

        {status === 'invalid-link' ? (
          <>
            <h2 className="font-heading text-xl font-bold text-[#101828]">Link not valid</h2>
            <p role="alert" className="pt-2 text-sm text-[#4a5565]">
              {RESET_PASSWORD_FAILURE_MESSAGES['invalid-link']} Reset links work once and expire
              after a short time.
            </p>
            <button
              type="button"
              onClick={onRequestNewLink}
              className="mt-6 h-10 rounded-lg bg-gold text-sm font-semibold text-white hover:bg-gold/90"
            >
              Request a new link
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className="pt-4 text-center text-xs font-medium text-navy hover:underline"
            >
              Back to sign in
            </button>
          </>
        ) : null}
      </AuthPlainCard>
    </AuthPageLayout>
  );
}

interface ResetPasswordFormProps {
  errorMessage?: string | null;
  isSubmitting: boolean;
  onSubmit: (newPassword: string) => void;
}

/**
 * @description The new-password form itself. Checks the password rule and the confirm field
 * locally before calling `onSubmit`, so the common mistakes never cost a rate-limited request.
 */
function ResetPasswordForm({
  errorMessage,
  isSubmitting,
  onSubmit,
}: ResetPasswordFormProps): React.JSX.Element {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    if (!meetsPasswordRequirements(newPassword)) {
      setFormError('Password does not meet all requirements.');
      return;
    }
    if (newPassword.length > PASSWORD_MAX_LENGTH) {
      setFormError(RESET_PASSWORD_FAILURE_MESSAGES['weak-new-password']);
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }
    setFormError(null);
    onSubmit(newPassword);
  }

  const shownError = formError ?? errorMessage;

  return (
    <>
      <div className="flex flex-col">
        <h2 className="font-heading text-xl font-bold text-[#101828]">Set a new password</h2>
        <p className="pt-1 text-sm text-[#99a1af]">
          Choose a new password for your TOPSPREP account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col pt-6">
        <div className="flex flex-col">
          <PasswordField
            id="resetNewPassword"
            required
            label="New password"
            value={newPassword}
            onChange={setNewPassword}
            placeholder="••••••••"
            labelClassName={LABEL_CLASS}
            inputClassName={INPUT_CLASS}
            toggleClassName={TOGGLE_CLASS}
          />
          <ul
            className="grid grid-cols-1 gap-1 pt-2 sm:grid-cols-2"
            aria-label="Password requirements"
          >
            {PASSWORD_REQUIREMENTS.map((requirement) => {
              const isMet = requirement.test(newPassword);
              return (
                <li
                  key={requirement.id}
                  className={`flex items-center gap-1.5 text-[11px] ${isMet ? 'text-[#16a34a]' : 'text-[#99a1af]'}`}
                >
                  <CheckCircleIcon className="size-3.5 shrink-0" />
                  {requirement.label}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-col py-4">
          <PasswordField
            id="resetConfirmPassword"
            required
            label="Confirm new password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="••••••••"
            labelClassName={LABEL_CLASS}
            inputClassName={INPUT_CLASS}
            toggleClassName={TOGGLE_CLASS}
          />
          {confirmPassword.length > 0 && confirmPassword !== newPassword ? (
            <p className="pt-1.5 text-[11px] text-[#ef4444]">Passwords do not match.</p>
          ) : null}
        </div>

        {shownError ? (
          <p role="alert" className="pb-2 text-xs text-[#ef4444]">
            {shownError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 h-10 rounded-lg bg-gold text-sm font-semibold text-white hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </>
  );
}
