'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PebbleVerifyEmailScreen, type VerifyEmailScreenStatus } from '@topsprep/ui';
import { SIGN_IN_PATH, VERIFY_EMAIL_PATH } from '../constants/auth-routes.constant';
import { verifyEmail } from '../../lib/auth-api';
import { useTheme } from '../../lib/hooks/use-theme';

/**
 * @description Landing page for the emailed `/verify-email?token=...` link. Wrapped in `Suspense`
 * — required by Next.js since `useSearchParams` opts the page out of static rendering.
 */
export default function VerifyEmailPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <VerifyEmailContent />
    </Suspense>
  );
}

/**
 * @description Reads the token once, strips it from the address bar, and calls the API to verify
 * the account. A missing token shows the invalid-link state without calling the API. The token is
 * never logged or stored.
 */
function VerifyEmailContent(): React.JSX.Element {
  const router = useRouter();
  const { dark } = useTheme();
  const searchParams = useSearchParams();
  const [token] = useState(() => searchParams.get('token'));
  const [status, setStatus] = useState<VerifyEmailScreenStatus>(
    token ? 'verifying' : 'invalid-link',
  );

  const hasStarted = useRef(false);

  useEffect(() => {
    if (window.location.search !== '') {
      window.history.replaceState(null, '', VERIFY_EMAIL_PATH);
    }
    if (!token) return;

    // The token is single-use: the ref keeps a dev-mode double effect from calling the API twice
    // (the second call would always fail and overwrite the first one's success).
    if (hasStarted.current) return;
    hasStarted.current = true;
    verifyEmail(token)
      .then(() => setStatus('success'))
      .catch(() => setStatus('invalid-link'));
  }, [token]);

  return (
    <PebbleVerifyEmailScreen
      dark={dark}
      status={status}
      onSignIn={() => router.push(SIGN_IN_PATH)}
    />
  );
}
