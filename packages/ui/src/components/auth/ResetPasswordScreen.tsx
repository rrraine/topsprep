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
import { PebbleResetPasswordScreen } from '../pebble/PebbleResetPasswordScreen';
import { PasswordField } from '../PasswordField';
import { AUTH_BRAND_TOKENS, type AuthBrand } from './auth-brand';
import { AuthPageLayout, AuthPlainCard, type AuthBrandProps } from './AuthPageLayout';

/** Which body the reset screen shows: the form, the "please log in" note, or a dead-link note. */
export type ResetPasswordScreenStatus = 'form' | 'success' | 'invalid-link';

export interface ResetPasswordScreenProps extends AuthBrandProps {
  /** `'pebble'` only — picks the brand panel's dark illustration. */
  dark?: boolean;
  status: ResetPasswordScreenStatus;
  /** User-facing failure message for the form (weak password, rate limit, network), or `null`. */
  errorMessage?: string | null;
  /** True while the host app's request is in flight — disables the submit button. */
  isSubmitting?: boolean;
  onSubmit: (newPassword: string) => void;
  onSignIn: () => void;
  onRequestNewLink: () => void;
}

/**
 * @description Screen behind the emailed `/reset-password?token=...` link: new + confirm
 * password fields with live rule hints (the same `PASSWORD_REQUIREMENTS` as sign-up), then a
 * "please log in" note on success, or a "request a new link" note for an invalid, used, expired,
 * or missing token. Never signs the user in. Purely presentational — the host app owns the token
 * and the API call.
 * @param props - Brand copy overrides, screen status, request state, and callbacks.
 */
export function ResetPasswordScreen({
  dark = false,
  status,
  errorMessage,
  isSubmitting = false,
  onSubmit,
  onSignIn,
  onRequestNewLink,
  ...brand
}: ResetPasswordScreenProps): React.JSX.Element {
  const resolvedBrand = brand.brand ?? 'topsprep';
  const tokens = AUTH_BRAND_TOKENS[resolvedBrand];

  // The student app's Pebble design — same layout as its log in / register screen.
  if (resolvedBrand === 'pebble') {
    return (
      <PebbleResetPasswordScreen
        dark={dark}
        status={status}
        errorMessage={errorMessage}
        isSubmitting={isSubmitting}
        onSubmit={onSubmit}
        onSignIn={onSignIn}
        onRequestNewLink={onRequestNewLink}
      />
    );
  }

  return (
    <AuthPageLayout {...brand}>
      <AuthPlainCard brand={resolvedBrand}>
        {status === 'form' ? (
          <ResetPasswordForm
            brand={resolvedBrand}
            errorMessage={errorMessage}
            isSubmitting={isSubmitting}
            onSubmit={onSubmit}
          />
        ) : null}

        {status === 'success' ? (
          <>
            <h2 className={tokens.heading}>Password updated</h2>
            <p
              role="status"
              className={`mt-4 flex items-start gap-2 rounded-lg p-3 text-sm ${tokens.successNote}`}
            >
              <CheckCircleIcon className="mt-0.5 size-4 shrink-0" />
              <span>
                {RESET_PASSWORD_SUCCESS_MESSAGE} You&apos;ve been signed out on every device.
              </span>
            </p>
            <button type="button" onClick={onSignIn} className={`mt-6 ${tokens.primaryButton}`}>
              Sign in
            </button>
          </>
        ) : null}

        {status === 'invalid-link' ? (
          <>
            <h2 className={tokens.heading}>Link not valid</h2>
            <p role="alert" className={`pt-2 text-sm ${tokens.bodyText}`}>
              {RESET_PASSWORD_FAILURE_MESSAGES['invalid-link']} Reset links work once and expire
              after a short time.
            </p>
            <button
              type="button"
              onClick={onRequestNewLink}
              className={`mt-6 ${tokens.primaryButton}`}
            >
              Request a new link
            </button>
            <button
              type="button"
              onClick={onSignIn}
              className={`pt-4 text-center text-xs ${tokens.link}`}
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
  brand: AuthBrand;
  errorMessage?: string | null;
  isSubmitting: boolean;
  onSubmit: (newPassword: string) => void;
}

/**
 * @description The new-password form itself. Checks the password rule and the confirm field
 * locally before calling `onSubmit`, so the common mistakes never cost a rate-limited request.
 */
function ResetPasswordForm({
  brand,
  errorMessage,
  isSubmitting,
  onSubmit,
}: ResetPasswordFormProps): React.JSX.Element {
  const tokens = AUTH_BRAND_TOKENS[brand];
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
        <h2 className={tokens.heading}>Set a new password</h2>
        <p className={tokens.subheading}>Choose a new password for your TOPSPREP account.</p>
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
            labelClassName={tokens.label}
            inputClassName={`w-full ${tokens.input}`}
            toggleClassName={tokens.toggle}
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
                  className={`flex items-center gap-1.5 text-[11px] ${isMet ? tokens.requirementMetText : tokens.mutedText}`}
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
            labelClassName={tokens.label}
            inputClassName={`w-full ${tokens.input}`}
            toggleClassName={tokens.toggle}
          />
          {confirmPassword.length > 0 && confirmPassword !== newPassword ? (
            <p className={`pt-1.5 text-[11px] ${tokens.errorText}`}>Passwords do not match.</p>
          ) : null}
        </div>

        {shownError ? (
          <p role="alert" className={`pb-2 text-xs ${tokens.errorText}`}>
            {shownError}
          </p>
        ) : null}

        <button type="submit" disabled={isSubmitting} className={`mt-2 ${tokens.primaryButton}`}>
          {isSubmitting ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </>
  );
}
