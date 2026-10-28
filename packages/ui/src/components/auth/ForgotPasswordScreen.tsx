'use client';

import { useState } from 'react';
import {
  FORGOT_PASSWORD_GOOGLE_HINT,
  FORGOT_PASSWORD_SENT_MESSAGE,
} from '../../lib/password-reset';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { AuthPageLayout, AuthPlainCard, type AuthBrandProps } from './AuthPageLayout';

export interface ForgotPasswordScreenProps extends AuthBrandProps {
  emailPlaceholder?: string;
  /** True once the host app's request succeeded — swaps the form for the neutral "sent" note. */
  isSent: boolean;
  /** User-facing failure message (rate limit, invalid email, network), or `null`. */
  errorMessage?: string | null;
  /** True while the host app's request is in flight — disables the submit button. */
  isSubmitting?: boolean;
  onSubmit: (email: string) => void;
  /** Lets the user go back to the form to send another link (e.g. after a typo). */
  onSendAnother: () => void;
  onBackToSignIn: () => void;
}

/**
 * @description "Forgot password?" screen: one email field that asks the backend to email a reset
 * link. Once sent it always shows the same neutral message, whether or not the email has an
 * account (anti-enumeration). Purely presentational — the host app owns the API call.
 * @param props - Brand copy overrides, request state, and callbacks.
 */
export function ForgotPasswordScreen({
  emailPlaceholder = 'you@university.edu.ph',
  isSent,
  errorMessage,
  isSubmitting = false,
  onSubmit,
  onSendAnother,
  onBackToSignIn,
  ...brand
}: ForgotPasswordScreenProps): React.JSX.Element {
  const [email, setEmail] = useState('');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    onSubmit(email.trim());
  }

  return (
    <AuthPageLayout {...brand}>
      <AuthPlainCard>
        <div className="flex flex-col">
          <h2 className="font-heading text-xl font-bold text-[#101828]">Forgot your password?</h2>
          <p className="pt-1 text-sm text-[#99a1af]">
            Enter your email and we&apos;ll send you a link to reset it.
          </p>
        </div>

        {isSent ? (
          <div className="flex flex-col pt-6">
            <p
              role="status"
              className="flex items-start gap-2 rounded-lg bg-[#f0fdf4] p-3 text-sm text-[#166534]"
            >
              <CheckCircleIcon className="mt-0.5 size-4 shrink-0" />
              <span>
                {FORGOT_PASSWORD_SENT_MESSAGE} Check your spam folder if you don&apos;t see it.
              </span>
            </p>
            <button
              type="button"
              onClick={onSendAnother}
              className="pt-4 text-left text-xs font-medium text-navy hover:underline"
            >
              Didn&apos;t get it? Send another link
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col pt-6">
            <label
              htmlFor="forgotPasswordEmail"
              className="pb-1.5 text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
            >
              Email address
            </label>
            <input
              id="forgotPasswordEmail"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={emailPlaceholder}
              className="h-[42px] rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
            />
            <p className="pt-2 text-xs text-[#99a1af]">{FORGOT_PASSWORD_GOOGLE_HINT}</p>

            {errorMessage ? (
              <p role="alert" className="pt-3 text-xs text-[#ef4444]">
                {errorMessage}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-4 h-10 rounded-lg bg-gold text-sm font-semibold text-white hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="pt-6 text-center text-xs text-[#99a1af]">
          {'Remembered it? '}
          <button
            type="button"
            onClick={onBackToSignIn}
            className="font-medium text-navy hover:underline"
          >
            Back to sign in
          </button>
        </p>
      </AuthPlainCard>
    </AuthPageLayout>
  );
}
