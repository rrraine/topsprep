'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SignInScreen, type SignInCredentials } from '@topsprep/ui';
import { buildHandoffHash, setAccessToken } from '@topsprep/ui/auth-token';
import { setSessionCookie } from '@topsprep/ui/session';
import { ADMIN_SIGN_IN_FEATURES } from './constants/sign-in.constant';
import { AuthApiError, login } from '../lib/auth-api';

const STUDENT_APP_URL = process.env.NEXT_PUBLIC_STUDENT_APP_URL ?? 'http://localhost:3000';

/**
 * @description Maps a sign-in failure to copy shown directly on the form. Falls back to a
 * generic message for network failures or unexpected statuses rather than leaking a raw status
 * code to the admin.
 * @param error - The rejection from `login`.
 */
function toSignInErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError && error.status === 401) {
    return 'Invalid email or password.';
  }
  return 'Something went wrong — please try again.';
}

export default function Home(): React.JSX.Element {
  const router = useRouter();
  const [signInError, setSignInError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  function handleSignIn(credentials: SignInCredentials): void {
    // Guards against a double-click/repeated-Enter firing concurrent login() calls, which could
    // otherwise self-trigger AccountLoginThrottleGuard's per-account rate limit (see
    // docs/TO-RESOLVE.md #35) — SignInForm's submit button is disabled while this is true too.
    if (isSigningIn) return;
    setIsSigningIn(true);
    setSignInError(null);
    login(credentials)
      .then(({ user, accessToken }) => {
        setAccessToken(accessToken);
        const role = user.role === 'ADMIN' ? 'admin' : 'student';
        setSessionCookie(role);

        if (role === 'student') {
          // A Student account signed in from the Admin app — hand off to the Student app instead
          // of routing internally, since the Admin app has no student routes. The access token
          // rides along in the URL fragment since sessionStorage doesn't cross origins (see
          // `buildHandoffHash`'s docs).
          window.location.href = STUDENT_APP_URL + buildHandoffHash(accessToken);
          return;
        }

        router.push('/dashboard');
      })
      .catch((error: unknown) => {
        console.error('Sign-in failed', error);
        setSignInError(toSignInErrorMessage(error));
      })
      .finally(() => setIsSigningIn(false));
  }

  return (
    <SignInScreen
      logoLabel="TOPSPREP Admin"
      heading="Admin Panel for TOPSPREP"
      subheading="Manage the content bank, review AI-drafted items, and oversee student progress analytics for TOPCIT exam prep."
      features={ADMIN_SIGN_IN_FEATURES}
      welcomeSubheading="Sign in to manage TOPSPREP content and students"
      allowSignUp={false}
      registrationHref="/register"
      signInError={signInError}
      signInSubmitting={isSigningIn}
      onSignIn={handleSignIn}
    />
  );
}
