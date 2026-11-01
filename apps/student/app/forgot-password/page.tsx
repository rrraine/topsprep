'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ForgotPasswordScreen } from '@topsprep/ui';
import {
  FORGOT_PASSWORD_FAILURE_MESSAGES,
  classifyForgotPasswordFailure,
} from '@topsprep/ui/password-reset';
import { SIGN_IN_PATH } from '../constants/auth-routes.constant';
import { AuthApiError, requestPasswordReset } from '../../lib/auth-api';
import { useTheme } from '../../lib/hooks/use-theme';

/**
 * @description Forgot-password page (UC-1.3 step 1): asks the backend to email a reset link, then
 * always shows the same neutral "sent" note, whether or not the email has an account.
 */
export default function ForgotPasswordPage(): React.JSX.Element {
  const router = useRouter();
  const { dark } = useTheme();
  const [isSent, setIsSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleSubmit(email: string): void {
    // Double-submit guard — a burst of requests would self-trigger the 5-per-15-min rate limit
    // (docs/TO-RESOLVE.md #35). The submit button is disabled while this is true too.
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    requestPasswordReset({ email })
      .then(() => setIsSent(true))
      .catch((error: unknown) => {
        const status = error instanceof AuthApiError ? error.status : null;
        setErrorMessage(FORGOT_PASSWORD_FAILURE_MESSAGES[classifyForgotPasswordFailure(status)]);
      })
      .finally(() => setIsSubmitting(false));
  }

  return (
    <ForgotPasswordScreen
      brand="pebble"
      dark={dark}
      isSent={isSent}
      errorMessage={errorMessage}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
      onSendAnother={() => setIsSent(false)}
      onBackToSignIn={() => router.push(SIGN_IN_PATH)}
    />
  );
}
