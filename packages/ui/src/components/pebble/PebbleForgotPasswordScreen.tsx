'use client';

import { useState } from 'react';
import {
  FORGOT_PASSWORD_GOOGLE_HINT,
  FORGOT_PASSWORD_SENT_MESSAGE,
} from '../../lib/password-reset';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { PbButton } from './PbButton';
import { PbInput } from './PbInput';
import { PebbleAuthShell } from './PebbleAuthScreen';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface PebbleForgotPasswordScreenProps {
  /** Picks the brand panel's `-dark` illustration. */
  dark?: boolean;
  /** True once the host app's request succeeded — swaps the form for the neutral "sent" note. */
  isSent: boolean;
  /** User-facing failure message (rate limit, invalid email, network), or `null`. */
  errorMessage?: string | null;
  isSubmitting?: boolean;
  onSubmit: (email: string) => void;
  /** Back to the form to send another link (e.g. after a typo). */
  onSendAnother: () => void;
  onBackToSignIn: () => void;
}

/**
 * @description Pebble "Forgot password?" screen, in the same layout as log in / register
 * (`PebbleAuthShell`): one email field that asks the backend to email a reset link. Once sent it
 * always shows the same neutral note whether or not the email has an account (anti-enumeration).
 * Purely presentational — the host app owns the API call.
 * @param props - Request state and callbacks.
 */
export function PebbleForgotPasswordScreen({
  dark = false,
  isSent,
  errorMessage,
  isSubmitting = false,
  onSubmit,
  onSendAnother,
  onBackToSignIn,
}: PebbleForgotPasswordScreenProps): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const emailError = !email.trim()
    ? 'Enter your email address.'
    : !EMAIL_PATTERN.test(email.trim())
      ? 'Enter a valid email address.'
      : undefined;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitted(true);
    if (emailError) return;
    onSubmit(email.trim());
  }

  return (
    <PebbleAuthShell dark={dark}>
      <h1 className="text-center text-[34px] leading-[1.2] font-bold tracking-[-0.02em] text-pb-ink">
        Forgot your password?
      </h1>
      <p className="mx-auto mt-3 mb-6 max-w-[300px] text-center text-[13px] leading-relaxed text-pb-muted">
        Enter your email and we&apos;ll send you a link to reset it.
      </p>

      {isSent ? (
        <div className="flex flex-col gap-4">
          <p
            role="status"
            className="flex items-start gap-2.5 rounded-2xl border border-pb-green-200 bg-pb-green-50 px-4 py-3 text-[13px] leading-relaxed text-pb-ink"
          >
            <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-pb-green-700" />
            <span>
              {FORGOT_PASSWORD_SENT_MESSAGE} Check your spam folder if you don&apos;t see it.
            </span>
          </p>
          <PbButton type="button" variant="secondary" size="lg" fullWidth onClick={onSendAnother}>
            Send another link
          </PbButton>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <div>
            <PbInput
              id="forgotPasswordEmail"
              type="email"
              label="Email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="minji@example.com"
              error={submitted ? emailError : undefined}
            />
            <p className="mt-2 px-3.5 text-[11px] leading-relaxed text-pb-muted">
              {FORGOT_PASSWORD_GOOGLE_HINT}
            </p>
          </div>

          {errorMessage ? (
            <p role="alert" className="text-center text-[12px] text-pb-red-600">
              {errorMessage}
            </p>
          ) : null}

          <PbButton type="submit" variant="primary" size="lg" fullWidth busy={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </PbButton>
        </form>
      )}

      <p className="mt-8 text-center text-[13px] text-pb-ink">
        Remembered it?{' '}
        <button
          type="button"
          onClick={onBackToSignIn}
          className="font-semibold text-pb-green-700 underline underline-offset-[3px]"
        >
          Back to log in
        </button>
      </p>
    </PebbleAuthShell>
  );
}
