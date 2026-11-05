'use client';

import { useState } from 'react';
import {
  FORGOT_PASSWORD_GOOGLE_HINT,
  FORGOT_PASSWORD_SENT_MESSAGE,
} from '../../lib/password-reset';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { PebbleForgotPasswordScreen } from '../pebble/PebbleForgotPasswordScreen';
import { AUTH_BRAND_TOKENS } from './auth-brand';
import { AuthPageLayout, AuthPlainCard, type AuthBrandProps } from './AuthPageLayout';

export interface ForgotPasswordScreenProps extends AuthBrandProps {
  /** `'pebble'` only — picks the brand panel's dark illustration. */
  dark?: boolean;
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
  dark = false,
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
  const tokens = AUTH_BRAND_TOKENS[brand.brand ?? 'topsprep'];

  // The student app's Pebble design — same layout as its log in / register screen.
  if (brand.brand === 'pebble') {
    return (
      <PebbleForgotPasswordScreen
        dark={dark}
        isSent={isSent}
        errorMessage={errorMessage}
        isSubmitting={isSubmitting}
        onSubmit={onSubmit}
        onSendAnother={onSendAnother}
        onBackToSignIn={onBackToSignIn}
      />
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    onSubmit(email.trim());
  }

  return (
    <AuthPageLayout {...brand}>
      <AuthPlainCard brand={brand.brand}>
        <div className="flex flex-col">
          <h2 className={tokens.heading}>Forgot your password?</h2>
          <p className={tokens.subheading}>
            Enter your email and we&apos;ll send you a link to reset it.
          </p>
        </div>

        {isSent ? (
          <div className="flex flex-col pt-6">
            <p
              role="status"
              className={`flex items-start gap-2 rounded-lg p-3 text-sm ${tokens.successNote}`}
            >
              <CheckCircleIcon className="mt-0.5 size-4 shrink-0" />
              <span>
                {FORGOT_PASSWORD_SENT_MESSAGE} Check your spam folder if you don&apos;t see it.
              </span>
            </p>
            <button
              type="button"
              onClick={onSendAnother}
              className={`pt-4 text-left text-xs ${tokens.link}`}
            >
              Didn&apos;t get it? Send another link
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col pt-6">
            <label htmlFor="forgotPasswordEmail" className={`pb-1.5 ${tokens.label}`}>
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
              className={tokens.input}
            />
            <p className={`pt-2 text-xs ${tokens.mutedText}`}>{FORGOT_PASSWORD_GOOGLE_HINT}</p>

            {errorMessage ? (
              <p role="alert" className={`pt-3 text-xs ${tokens.errorText}`}>
                {errorMessage}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className={`mt-4 ${tokens.primaryButton}`}
            >
              {isSubmitting ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className={`pt-6 text-center text-xs ${tokens.mutedText}`}>
          {'Remembered it? '}
          <button type="button" onClick={onBackToSignIn} className={tokens.link}>
            Back to sign in
          </button>
        </p>
      </AuthPlainCard>
    </AuthPageLayout>
  );
}
