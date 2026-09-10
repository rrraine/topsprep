'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SignInScreen, type SignInCredentials, type SignUpDetails } from '@topsprep/ui';
import { setAccessToken } from '@topsprep/ui/auth-token';
import { setSessionCookie } from '@topsprep/ui/session';
import { AuthApiError, login, register } from '../lib/auth-api';

const ADMIN_APP_URL = process.env.NEXT_PUBLIC_ADMIN_APP_URL ?? 'http://localhost:3001';

/**
 * @description Maps an auth failure to copy shown directly on the sign-in/sign-up form. Falls
 * back to a generic message for network failures or unexpected statuses rather than leaking a
 * raw status code to the student.
 * @param error - The rejection from `login`/`register`.
 * @param context - Which flow failed, to pick the right 401/409 wording.
 */
function toAuthErrorMessage(error: unknown, context: 'sign-in' | 'sign-up'): string {
  if (error instanceof AuthApiError) {
    if (context === 'sign-in' && error.status === 401) return 'Invalid email or password.';
    if (context === 'sign-up' && error.status === 409) {
      return 'An account with this email already exists.';
    }
    if (context === 'sign-up' && error.status === 400) {
      return "That password doesn't meet the requirements — please try a different one.";
    }
  }
  return 'Something went wrong — please try again.';
}

export default function Home(): React.JSX.Element {
  const router = useRouter();
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signUpError, setSignUpError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);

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
        setSessionCookie(role, { email: user.email, firstName: null, lastName: null });

        if (role === 'admin') {
          // An Admin account signed in from the Student app — hand off to the Admin app instead
          // of routing internally, since the Student app has no admin routes.
          window.location.href = ADMIN_APP_URL;
          return;
        }

        router.push('/onboarding');
      })
      .catch((error: unknown) => {
        console.error('Sign-in failed', error);
        setSignInError(toAuthErrorMessage(error, 'sign-in'));
      })
      .finally(() => setIsSigningIn(false));
  }

  function handleSignUp(details: SignUpDetails): void {
    if (isSigningUp) return;
    setIsSigningUp(true);
    setSignUpError(null);
    const nameParts = details.fullName.trim().split(/\s+/).filter(Boolean);
    // Sign-up always creates a Student account — there's no self-service admin registration, and
    // RegisterDto has no role field for the backend to trust even if there were.
    register({ email: details.email, password: details.password })
      .then(({ accessToken }) => {
        setAccessToken(accessToken);
        setSessionCookie('student', {
          email: details.email,
          firstName: nameParts[0] ?? null,
          lastName: nameParts.length > 1 ? nameParts.slice(1).join(' ') : null,
        });
        router.push('/onboarding');
      })
      .catch((error: unknown) => {
        console.error('Sign-up failed', error);
        setSignUpError(toAuthErrorMessage(error, 'sign-up'));
      })
      .finally(() => setIsSigningUp(false));
  }

  return (
    <SignInScreen
      signInError={signInError}
      signUpError={signUpError}
      signInSubmitting={isSigningIn}
      signUpSubmitting={isSigningUp}
      onSignIn={handleSignIn}
      onSignUp={handleSignUp}
    />
  );
}
