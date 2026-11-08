'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ResetPasswordScreen, type ResetPasswordScreenStatus } from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  RESET_PASSWORD_FAILURE_MESSAGES,
  classifyResetPasswordFailure,
} from '@topsprep/ui/password-reset';
import { clearSessionCookie } from '@topsprep/ui/session';
import {
  FORGOT_PASSWORD_PATH,
  RESET_PASSWORD_PATH,
  SIGN_IN_PATH,
} from '../constants/auth-routes.constant';
import { AuthApiError, resetPassword } from '../../lib/auth-api';
import { useTheme } from '../../lib/hooks/use-theme';

/**
 * @description Landing page for the emailed `/reset-password?token=...` link (UC-1.3). Wrapped in
 * `Suspense` — required by Next.js since `useSearchParams` opts the page out of static rendering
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
 * history, screenshots, or a copied URL. The token only ever lives in component state — never
 * logged, never written to localStorage/sessionStorage. A missing token shows the invalid-link
 * state without calling the API. On success the user is told to log in (no session is issued),
 * and any leftover local session is cleared, since the backend just revoked it anyway.
 */
function ResetPasswordContent(): React.JSX.Element {
  const router = useRouter();
  const { dark } = useTheme();
  const searchParams = useSearchParams();
  // Lazy initial state: captured on the first render, before the effect below clears the URL
  // (which also empties `searchParams` on the next render).
  const [token] = useState(() => searchParams.get('token'));
  const [status, setStatus] = useState<ResetPasswordScreenStatus>(token ? 'form' : 'invalid-link');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (window.location.search !== '') {
      window.history.replaceState(null, '', RESET_PASSWORD_PATH);
    }
  }, []);

  function handleSubmit(newPassword: string): void {
    // Double-submit guard (docs/TO-RESOLVE.md #35) — and the token is single-use, so a second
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
    <ResetPasswordScreen
      brand="pebble"
      dark={dark}
      status={status}
      errorMessage={errorMessage}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
      onSignIn={() => router.push(SIGN_IN_PATH)}
      onRequestNewLink={() => router.push(FORGOT_PASSWORD_PATH)}
    />
  );
}
