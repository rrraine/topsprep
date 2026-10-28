'use client';

import {
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_INPUT,
  PB_LABEL,
  PB_SPINNER,
} from '@topsprep/ui';
import {
  FORGOT_PASSWORD_FAILURE_MESSAGES,
  FORGOT_PASSWORD_GOOGLE_HINT,
  FORGOT_PASSWORD_SENT_MESSAGE,
  classifyForgotPasswordFailure,
} from '@topsprep/ui/password-reset';
import Link from 'next/link';
import { useState } from 'react';
import { AdminAuthLayout } from '../_components/auth/AdminAuthLayout';
import { AuthStatusNote } from '../_components/auth/AuthStatusNote';
import { SIGN_IN_PATH } from '../constants/auth-routes.constant';
import { AuthApiError, requestPasswordReset } from '../../lib/auth-api';

/**
 * @description Forgot-password page (UC-1.3 step 1): asks the backend to email a reset link, then
 * always shows the same neutral "sent" note, whether or not the email has an account
 * (anti-enumeration).
 */
export default function ForgotPasswordPage(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    // Double-submit guard: a burst of requests would self-trigger the 5-per-15-min rate limit
    // (docs/TO-RESOLVE.md #35). The submit button is disabled while this is true too.
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    requestPasswordReset({ email: email.trim() })
      .then(() => setIsSent(true))
      .catch((error: unknown) => {
        const status = error instanceof AuthApiError ? error.status : null;
        setErrorMessage(FORGOT_PASSWORD_FAILURE_MESSAGES[classifyForgotPasswordFailure(status)]);
      })
      .finally(() => setIsSubmitting(false));
  }

  return (
    <AdminAuthLayout>
      <h1 className="text-center text-[32px] leading-tight font-bold tracking-[-0.02em] sm:text-[38px]">
        Forgot your password?
      </h1>
      <p className="mx-auto mt-4 mb-9 max-w-[300px] text-center text-[13px] leading-relaxed text-pb-muted text-pretty">
        Enter your email and we&apos;ll send you a link to reset it.
      </p>

      {isSent ? (
        <div className="flex flex-col gap-4">
          <AuthStatusNote>
            {FORGOT_PASSWORD_SENT_MESSAGE} Check your spam folder if you don&apos;t see it.
          </AuthStatusNote>
          <button
            type="button"
            onClick={() => setIsSent(false)}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.lg} ${PB_BUTTON_VARIANT.secondary} w-full font-semibold`}
          >
            Send another link
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="forgotPasswordEmail" className={PB_LABEL}>
              Email
            </label>
            <input
              id="forgotPasswordEmail"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@example.com"
              className={PB_INPUT}
            />
            <p className="pl-3.5 text-xs leading-relaxed text-pb-muted">
              {FORGOT_PASSWORD_GOOGLE_HINT}
            </p>
          </div>

          {errorMessage ? (
            <p role="alert" className="mt-4 text-center text-xs text-pb-red-600">
              {errorMessage}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.lg} ${PB_BUTTON_VARIANT.primary} mt-6 w-full font-semibold`}
          >
            {isSubmitting ? <span aria-hidden="true" className={PB_SPINNER} /> : null}
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}

      <p className="mt-12 text-center text-[13px]">
        Remembered it?{' '}
        <Link
          href={SIGN_IN_PATH}
          className="font-semibold text-pb-green-700 underline underline-offset-[3px] hover:text-pb-green-800"
        >
          Back to sign in
        </Link>
      </p>
    </AdminAuthLayout>
  );
}
