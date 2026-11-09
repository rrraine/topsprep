'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  MoonIcon,
  SignInScreen,
  SunIcon,
  type SignInCredentials,
  type SignUpDetails,
} from '@topsprep/ui';
import { buildHandoffHash, setAccessToken } from '@topsprep/ui/auth-token';
import { isStaffRole, setSessionCookie, toSessionRole } from '@topsprep/ui/session';
import { FORGOT_PASSWORD_PATH } from './constants/auth-routes.constant';
import { TERMS_SECTIONS } from './constants/terms.constant';
import {
  AuthApiError,
  login,
  register,
  requestVerificationEmail,
  startGoogleSignIn,
} from '../lib/auth-api';
import { useTheme } from '../lib/hooks/use-theme';
import { onboardingEntryPath } from '../lib/terms-acceptance';

const ADMIN_APP_URL = process.env.NEXT_PUBLIC_ADMIN_APP_URL ?? 'http://localhost:3001';

// Mirrors the backend's GoogleOAuthErrorCode (apps/api/src/auth/constants/auth.constant.ts) plus
// this page's own 'missing_code' (the /auth/callback page's own guard, not something the backend
// ever sends). Anything else — an unrecognized future code — falls back to the generic message
// below rather than rendering a raw error slug.
const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Google sign-in was cancelled.',
  invalid_state: 'That Google sign-in link expired — please try again.',
  missing_email: "That Google account doesn't expose an email address — try a different one.",
  email_not_verified: 'Verify your email with Google before signing in with it here.',
  account_conflict: 'An account with this email already exists. Log in with your password instead.',
  missing_code: 'Something went wrong — please try again.',
};

/**
 * @description Turns a `Retry-After` value into friendly wording ("5 minutes", "45 seconds"),
 * rounding minutes up so the user never retries early. Falls back to the 15-minute window the
 * backend uses when the header is missing.
 */
function formatWaitTime(seconds: number | undefined): string {
  const wait = seconds ?? 15 * 60;
  if (wait < 60) return `${wait} second${wait === 1 ? '' : 's'}`;
  const minutes = Math.ceil(wait / 60);
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
}

/**
 * @description Maps an auth failure to copy shown directly on the sign-in/sign-up form. Falls
 * back to a generic message for network failures or unexpected statuses rather than leaking a
 * raw status code to the student.
 * @param error - The rejection from `login`/`register`.
 * @param context - Which flow failed, to pick the right 401/409 wording.
 */
function toAuthErrorMessage(error: unknown, context: 'sign-in' | 'sign-up'): string {
  if (error instanceof TypeError && error.message === 'Failed to fetch') {
    return 'Unable to connect to Pebble right now. Please check that the server is running and try again.';
  }

  if (error instanceof AuthApiError) {
    if (context === 'sign-in') {
      if (error.status === 400) return 'Please enter a valid email address and password.';
      if (error.status === 401) return 'The email or password is incorrect.';
      if (error.status === 403)
        return 'Please verify your email first — check your inbox for the verification link.';
      if (error.status === 429)
        return `Too many sign-in attempts. Please try again in ${formatWaitTime(error.retryAfterSeconds)}.`;
    }

    if (context === 'sign-up') {
      if (error.status === 409)
        return 'An account with this email already exists. Try signing in instead.';
      if (error.status === 429)
        return 'Too many registration attempts. Please wait a few minutes and try again.';
      if (error.status === 400) {
        const message = error.message.toLowerCase();
        if (message.includes('password')) {
          return 'Your password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.';
        }
        if (message.includes('email')) return 'Please enter a valid email address.';
        if (message.includes('firstname')) return 'Please enter your first name.';
        if (message.includes('lastname')) return 'Please enter your last name.';
      }
    }

    if (error.status >= 500) return 'Pebble is temporarily unavailable. Please try again shortly.';
  }
  return context === 'sign-in'
    ? 'We could not sign you in. Please check your details and try again.'
    : 'We could not create your account. Please check your details and try again.';
}

/**
 * @description Maps `?googleError=<code>` (set by `/auth/google/callback`'s
 * `GoogleOAuthRedirectFilter`, or by `/auth/callback` itself when the code is missing) to
 * sign-in-screen copy.
 * @param code - The raw `googleError` query param value, or `null` if absent.
 */
function toGoogleErrorMessage(code: string | null): string | null {
  if (!code) return null;
  return GOOGLE_ERROR_MESSAGES[code] ?? 'Something went wrong signing in with Google.';
}

/**
 * @description Wraps `SignInPage` in `Suspense` — required by Next.js since `useSearchParams`
 * (reading `?googleError=` from the Google OAuth redirect handoff) opts the page out of static
 * rendering unless a Suspense boundary is present.
 */
export default function Home(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <SignInPage />
    </Suspense>
  );
}

function SignInPage(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { dark, setDark } = useTheme();
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signUpError, setSignUpError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  // The address still waiting to be verified (just signed up, or refused at login). While set, the
  // Log in form offers "Resend verification email" for it.
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string | null>(null);
  const [switchToSignIn, setSwitchToSignIn] = useState(0);
  const googleError = toGoogleErrorMessage(searchParams.get('googleError'));

  function handleSignIn(credentials: SignInCredentials): void {
    // Guards against a double-click/repeated-Enter firing concurrent login() calls, which could
    // otherwise self-trigger AccountLoginThrottleGuard's per-account rate limit (see
    // docs/TO-RESOLVE.md #35) — SignInForm's submit button is disabled while this is true too.
    if (isSigningIn) return;
    setIsSigningIn(true);
    setSignInError(null);
    setVerifyNotice(null);
    login(credentials)
      .then(({ user, accessToken }) => {
        setAccessToken(accessToken);
        const role = toSessionRole(user.role);
        setSessionCookie(role, {
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        });

        if (isStaffRole(role)) {
          // An Admin or Admin reviewer account signed in from the Student app — hand off to the Admin app instead
          // of routing internally, since the Student app has no admin routes. The access token
          // rides along in the URL fragment since sessionStorage doesn't cross origins (see
          // `buildHandoffHash`'s docs).
          window.location.href = ADMIN_APP_URL + buildHandoffHash(accessToken);
          return;
        }

        // No goal level yet = never finished onboarding. Terms come first only if this device
        // hasn't seen them accepted (e.g. they declined right after sign-up).
        router.push(
          user.goalCompetencyLevel === null ? onboardingEntryPath(user.email) : '/dashboard',
        );
      })
      .catch((error: unknown) => {
        if (error instanceof AuthApiError && error.status === 403) {
          setPendingVerifyEmail(credentials.email);
        }
        // AuthApiError (401/429/etc.) is an expected outcome already shown to the user — only log
        // unexpected failures, so Next.js's dev overlay doesn't flag a wrong password as a crash.
        if (!(error instanceof AuthApiError)) console.error('Sign-in failed', error);
        setSignInError(toAuthErrorMessage(error, 'sign-in'));
      })
      .finally(() => setIsSigningIn(false));
  }

  function handleResendVerification(): void {
    if (!pendingVerifyEmail) return;
    // The server answers the same whether or not the address exists, so the wording is neutral.
    requestVerificationEmail(pendingVerifyEmail)
      .then(() => {
        setSignInError(null);
        setVerifyNotice(`If ${pendingVerifyEmail} still needs verifying, we sent a new link.`);
      })
      .catch((error: unknown) => {
        setSignInError(
          error instanceof AuthApiError && error.status === 429
            ? 'Too many requests. Please wait a few minutes and try again.'
            : 'We could not send the email right now. Please try again shortly.',
        );
      });
  }

  function handleSignUp(details: SignUpDetails): void {
    if (isSigningUp) return;
    setIsSigningUp(true);
    setSignUpError(null);
    // Sign-up always creates a Student account — there's no self-service admin registration, and
    // RegisterDto has no role field for the backend to trust even if there were. firstName/
    // lastName are real, persisted columns now (docs/TO-RESOLVE.md #14) — no longer thrown away
    // after only seeding the local session cookie.
    register({
      email: details.email,
      password: details.password,
      firstName: details.firstName,
      lastName: details.lastName,
    })
      .then(() => {
        // The account exists but can't sign in until the emailed link is clicked, so no session
        // is started here — send them back to Log in with a notice. Terms + onboarding show on
        // their first verified sign-in.
        setPendingVerifyEmail(details.email);
        setVerifyNotice(
          `We sent a verification link to ${details.email}. Verify your email, then log in.`,
        );
        setSwitchToSignIn((count) => count + 1);
      })
      .catch((error: unknown) => {
        if (!(error instanceof AuthApiError)) console.error('Sign-up failed', error);
        setSignUpError(toAuthErrorMessage(error, 'sign-up'));
      })
      .finally(() => setIsSigningUp(false));
  }

  return (
    <div className="relative">
      {/* Standards §S1: a 44px sun/moon theme toggle pinned to the top-left, 40px inset. */}
      <button
        type="button"
        onClick={() => setDark(!dark)}
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed top-10 left-10 z-10 flex size-11 items-center justify-center rounded-full border border-pb-border bg-pb-surface text-pb-ink transition-colors duration-200 hover:border-pb-ink"
      >
        {dark ? <SunIcon className="size-[18px]" /> : <MoonIcon className="size-[18px]" />}
      </button>

      <SignInScreen
        brand="pebble"
        dark={dark}
        signInError={signInError ?? googleError}
        signUpError={signUpError}
        signInNotice={verifyNotice}
        onResendVerification={pendingVerifyEmail ? handleResendVerification : undefined}
        switchToSignInSignal={switchToSignIn}
        signInSubmitting={isSigningIn}
        signUpSubmitting={isSigningUp}
        onSignIn={handleSignIn}
        onGoogleSignIn={startGoogleSignIn}
        onForgotPasswordClick={() => router.push(FORGOT_PASSWORD_PATH)}
        onSignUp={handleSignUp}
        termsSections={TERMS_SECTIONS}
      />
    </div>
  );
}
