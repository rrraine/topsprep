'use client';

import {
  CheckCircleIcon,
  PASSWORD_MAX_LENGTH,
  PASSWORD_REQUIREMENTS,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_FIELD_ERROR,
  PB_LABEL,
  PB_SPINNER,
  meetsPasswordRequirements,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  RESET_PASSWORD_FAILURE_MESSAGES,
  RESET_PASSWORD_SUCCESS_MESSAGE,
  classifyResetPasswordFailure,
} from '@topsprep/ui/password-reset';
import { clearSessionCookie } from '@topsprep/ui/session';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AdminAuthLayout } from '../_components/auth/AdminAuthLayout';
import { AuthStatusNote } from '../_components/auth/AuthStatusNote';
import { PasswordInput } from '../_components/auth/PasswordInput';
import {
  FORGOT_PASSWORD_PATH,
  RESET_PASSWORD_PATH,
  SIGN_IN_PATH,
} from '../constants/auth-routes.constant';
import { AuthApiError, resetPassword } from '../../lib/auth-api';

type ResetStatus = 'form' | 'success' | 'invalid-link';

const PRIMARY_BUTTON = `${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.lg} ${PB_BUTTON_VARIANT.primary} w-full font-semibold`;
const SECONDARY_BUTTON = `${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.lg} ${PB_BUTTON_VARIANT.secondary} w-full font-semibold`;
const TITLE_CLASS =
  'text-center text-[32px] leading-tight font-bold tracking-[-0.02em] sm:text-[38px]';
const SUBTITLE_CLASS =
  'mx-auto mt-4 mb-9 max-w-[320px] text-center text-[13px] leading-relaxed text-pb-muted text-pretty';

/**
 * @description Landing page for the emailed `/reset-password?token=...` link (UC-1.3). Wrapped in
 * `Suspense`, required by Next.js since `useSearchParams` opts the page out of static rendering
 * unless a boundary is present.
 */
export default function ResetPasswordPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <ResetPasswordContent />
    </Suspense>
  );
}

/**
 * @description Reads the token once, then strips it from the address bar so it doesn't linger in
 * history, screenshots, or a copied URL. The token only ever lives in component state: never
 * logged, never written to localStorage/sessionStorage. A missing token shows the invalid-link
 * state without calling the API. On success the user is told to log in (no session is issued),
 * and any leftover local session is cleared, since the backend just revoked it anyway.
 */
function ResetPasswordContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Lazy initial state: captured on the first render, before the effect below clears the URL
  // (which also empties `searchParams` on the next render).
  const [token] = useState(() => searchParams.get('token'));
  const [status, setStatus] = useState<ResetStatus>(token ? 'form' : 'invalid-link');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (window.location.search !== '') {
      window.history.replaceState(null, '', RESET_PASSWORD_PATH);
    }
  }, []);

  function handleSubmit(newPassword: string): void {
    // Double-submit guard (docs/TO-RESOLVE.md #35), and the token is single-use, so a second
    // concurrent call would always fail and misreport a real success as a dead link.
    if (!token || isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    resetPassword({ token, newPassword })
      .then(() => {
        clearAccessToken();
        clearSessionCookie();
        setStatus('success');
      })
      .catch((error: unknown) => {
        // Deliberately not logged: keep anything tied to the token out of the console.
        const kind =
          error instanceof AuthApiError
            ? classifyResetPasswordFailure(error.status, error.message)
            : classifyResetPasswordFailure(null, '');
        if (kind === 'invalid-link') {
          setStatus('invalid-link');
          return;
        }
        setErrorMessage(RESET_PASSWORD_FAILURE_MESSAGES[kind]);
      })
      .finally(() => setIsSubmitting(false));
  }

  return (
    <AdminAuthLayout>
      {status === 'form' ? (
        <ResetPasswordForm
          errorMessage={errorMessage}
          isSubmitting={isSubmitting}
          onSubmit={handleSubmit}
        />
      ) : null}

      {status === 'success' ? (
        <>
          <h1 className={TITLE_CLASS}>Password updated</h1>
          <p className={SUBTITLE_CLASS}>You can sign in with your new password now.</p>
          <AuthStatusNote>
            {RESET_PASSWORD_SUCCESS_MESSAGE} You&apos;ve been signed out on every device.
          </AuthStatusNote>
          <button
            type="button"
            onClick={() => router.push(SIGN_IN_PATH)}
            className={`${PRIMARY_BUTTON} mt-6`}
          >
            Sign in
          </button>
        </>
      ) : null}

      {status === 'invalid-link' ? (
        <>
          <h1 className={TITLE_CLASS}>Link not valid</h1>
          <p role="alert" className={SUBTITLE_CLASS}>
            {RESET_PASSWORD_FAILURE_MESSAGES['invalid-link']} Reset links work once and expire after
            a short time.
          </p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => router.push(FORGOT_PASSWORD_PATH)}
              className={PRIMARY_BUTTON}
            >
              Request a new link
            </button>
            <button
              type="button"
              onClick={() => router.push(SIGN_IN_PATH)}
              className={SECONDARY_BUTTON}
            >
              Back to sign in
            </button>
          </div>
        </>
      ) : null}
    </AdminAuthLayout>
  );
}

interface ResetPasswordFormProps {
  errorMessage: string | null;
  isSubmitting: boolean;
  onSubmit: (newPassword: string) => void;
}

/**
 * @description The new-password form. Checks the password rules and the confirm field locally
 * before calling `onSubmit`, so the common mistakes never cost a rate-limited request.
 */
function ResetPasswordForm({
  errorMessage,
  isSubmitting,
  onSubmit,
}: ResetPasswordFormProps): React.JSX.Element {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const mismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;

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
      <h1 className={TITLE_CLASS}>Set a new password</h1>
      <p className={SUBTITLE_CLASS}>Choose a new password for your Pebble account.</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="resetNewPassword" className={PB_LABEL}>
            New password
          </label>
          <PasswordInput
            id="resetNewPassword"
            required
            value={newPassword}
            onChange={setNewPassword}
            placeholder="At least 8 characters"
            autoComplete="new-password"
          />
          <ul
            className="grid grid-cols-1 gap-2 pt-2 pl-3.5 sm:grid-cols-2"
            aria-label="Password requirements"
          >
            {PASSWORD_REQUIREMENTS.map((requirement) => {
              const isMet = requirement.test(newPassword);
              return (
                <li
                  key={requirement.id}
                  className={`flex items-center gap-2 text-xs font-medium ${isMet ? 'text-pb-ink' : 'text-pb-muted'}`}
                >
                  <CheckCircleIcon
                    className={`size-4 shrink-0 ${isMet ? 'text-pb-green-700' : 'text-pb-faint'}`}
                  />
                  {requirement.label}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="resetConfirmPassword" className={PB_LABEL}>
            Confirm new password
          </label>
          <PasswordInput
            id="resetConfirmPassword"
            required
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Repeat password"
            autoComplete="new-password"
            invalid={mismatch}
            describedBy={mismatch ? 'reset-confirm-error' : undefined}
          />
          {mismatch ? (
            <p id="reset-confirm-error" role="alert" className={PB_FIELD_ERROR}>
              Passwords do not match.
            </p>
          ) : null}
        </div>

        {shownError ? (
          <p role="alert" className="text-center text-xs text-pb-red-600">
            {shownError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className={`${PRIMARY_BUTTON} mt-1`}
        >
          {isSubmitting ? <span aria-hidden="true" className={PB_SPINNER} /> : null}
          {isSubmitting ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </>
  );
}
