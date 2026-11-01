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
import type { ResetPasswordScreenStatus } from '../auth/ResetPasswordScreen';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { PbButton } from './PbButton';
import { PbPasswordField } from './PbPasswordField';
import { PebbleAuthShell } from './PebbleAuthScreen';

export interface PebbleResetPasswordScreenProps {
  /** Picks the brand panel's `-dark` illustration. */
  dark?: boolean;
  status: ResetPasswordScreenStatus;
  /** User-facing failure message for the form (weak password, rate limit, network), or `null`. */
  errorMessage?: string | null;
  isSubmitting?: boolean;
  onSubmit: (newPassword: string) => void;
  onSignIn: () => void;
  onRequestNewLink: () => void;
}

const HEADING_CLASS =
  'text-center text-[34px] leading-[1.2] font-bold tracking-[-0.02em] text-pb-ink';
const SUBHEADING_CLASS =
  'mx-auto mt-3 mb-6 max-w-[300px] text-center text-[13px] leading-relaxed text-pb-muted';

/**
 * @description Pebble screen behind the emailed `/reset-password?token=...` link, in the same
 * layout as log in / register (`PebbleAuthShell`): new + confirm password with the live
 * `PASSWORD_REQUIREMENTS` hints, then a "please log in" note on success, or a "request a new
 * link" note for an invalid, used, expired or missing token. Never signs the user in. Purely
 * presentational — the host app owns the token and the API call.
 * @param props - Screen status, request state and callbacks.
 */
export function PebbleResetPasswordScreen({
  dark = false,
  status,
  errorMessage,
  isSubmitting = false,
  onSubmit,
  onSignIn,
  onRequestNewLink,
}: PebbleResetPasswordScreenProps): React.JSX.Element {
  return (
    <PebbleAuthShell dark={dark}>
      {status === 'form' ? (
        <PebbleResetPasswordForm
          errorMessage={errorMessage}
          isSubmitting={isSubmitting}
          onSubmit={onSubmit}
        />
      ) : null}

      {status === 'success' ? (
        <>
          <h1 className={HEADING_CLASS}>Password updated</h1>
          <p className={SUBHEADING_CLASS}>You can log in with your new password now.</p>
          <p
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-pb-green-200 bg-pb-green-50 px-4 py-3 text-[13px] leading-relaxed text-pb-ink"
          >
            <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-pb-green-700" />
            <span>
              {RESET_PASSWORD_SUCCESS_MESSAGE} You&apos;ve been signed out on every device.
            </span>
          </p>
          <PbButton type="button" variant="primary" size="lg" fullWidth onClick={onSignIn}>
            Log in
          </PbButton>
        </>
      ) : null}

      {status === 'invalid-link' ? (
        <>
          <h1 className={HEADING_CLASS}>Link not valid</h1>
          <p role="alert" className={SUBHEADING_CLASS}>
            {RESET_PASSWORD_FAILURE_MESSAGES['invalid-link']} Reset links work once and expire after
            a short time.
          </p>
          <PbButton type="button" variant="primary" size="lg" fullWidth onClick={onRequestNewLink}>
            Request a new link
          </PbButton>
          <p className="mt-8 text-center text-[13px] text-pb-ink">
            <button
              type="button"
              onClick={onSignIn}
              className="font-semibold text-pb-green-700 underline underline-offset-[3px]"
            >
              Back to log in
            </button>
          </p>
        </>
      ) : null}
    </PebbleAuthShell>
  );
}

/**
 * @description The new-password form. Checks the password rules and the confirm field locally
 * before calling `onSubmit`, so the common mistakes never cost a rate-limited request.
 */
function PebbleResetPasswordForm({
  errorMessage,
  isSubmitting,
  onSubmit,
}: {
  errorMessage?: string | null;
  isSubmitting: boolean;
  onSubmit: (newPassword: string) => void;
}): React.JSX.Element {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  // One show/hide toggle for both fields, like the register form.
  const [passwordVisible, setPasswordVisible] = useState(false);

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

  const mismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;
  const shownError = formError ?? errorMessage;

  return (
    <>
      <h1 className={HEADING_CLASS}>Set a new password</h1>
      <p className={SUBHEADING_CLASS}>Choose a new password for your Pebble account.</p>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div>
          <PbPasswordField
            id="resetNewPassword"
            label="New password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="At least 8 characters"
            visible={passwordVisible}
            onVisibleChange={setPasswordVisible}
          />
          <ul
            className="mt-2 flex flex-wrap justify-end gap-x-3 gap-y-1 px-4"
            aria-label="Password requirements"
          >
            {PASSWORD_REQUIREMENTS.map((requirement) => {
              const isMet = requirement.test(newPassword);
              return (
                <li
                  key={requirement.id}
                  className={`flex items-center gap-1 text-[11px] ${
                    isMet ? 'text-pb-green-700' : 'text-pb-faint'
                  }`}
                >
                  <CheckCircleIcon className="size-3 shrink-0" />
                  {requirement.label}
                </li>
              );
            })}
          </ul>
        </div>

        <PbPasswordField
          id="resetConfirmPassword"
          label="Confirm new password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder="Repeat password"
          error={mismatch ? 'Passwords do not match.' : undefined}
          visible={passwordVisible}
          onVisibleChange={setPasswordVisible}
        />

        {shownError ? (
          <p role="alert" className="text-center text-[12px] text-pb-red-600">
            {shownError}
          </p>
        ) : null}

        <PbButton type="submit" variant="primary" size="lg" fullWidth busy={isSubmitting}>
          {isSubmitting ? 'Updating…' : 'Update password'}
        </PbButton>
      </form>
    </>
  );
}
