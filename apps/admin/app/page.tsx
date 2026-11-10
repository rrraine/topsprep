'use client';

import {
  GoogleIcon,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_FIELD_ERROR,
  PB_INPUT,
  PB_LABEL,
  PB_SPINNER,
} from '@topsprep/ui';
import { buildHandoffHash, setAccessToken } from '@topsprep/ui/auth-token';
import { isStaffRole, setSessionCookie, toSessionRole } from '@topsprep/ui/session';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AdminAuthLayout } from './_components/auth/AdminAuthLayout';
import { PasswordInput } from './_components/auth/PasswordInput';
import { FORGOT_PASSWORD_PATH } from './constants/auth-routes.constant';
import { ROLE_HOME } from './constants/role-access.constant';
import { AuthApiError, login } from '../lib/auth-api';

const STUDENT_APP_URL = process.env.NEXT_PUBLIC_STUDENT_APP_URL ?? 'http://localhost:3000';
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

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
  return 'Something went wrong. Please try again.';
}

/**
 * @description Field-level messages, checked on blur and on submit (never while typing).
 * @param email - The email field's value.
 * @param password - The password field's value.
 */
function validate(email: string, password: string): { email: string; password: string } {
  return {
    email: !email.trim()
      ? 'Enter your email.'
      : EMAIL_PATTERN.test(email.trim())
        ? ''
        : 'Enter a valid email, like admin@example.com.',
    password: password ? '' : 'Enter your password.',
  };
}

/**
 * Admin sign-in (Pebble login layout). A Student account signing in here is handed off to the
 * Student app; an Admin goes to the dashboard. Accounts are provisioned out-of-band, so there's no
 * sign-up tab, only a link to the registration note.
 */
export default function Home(): React.JSX.Element {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const errors = validate(email, password);
  const showEmailError = Boolean(errors.email) && (touched.email || submitAttempted);
  const showPasswordError = Boolean(errors.password) && (touched.password || submitAttempted);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    // Guards against a double-click/repeated-Enter firing concurrent login() calls, which could
    // otherwise self-trigger AccountLoginThrottleGuard's per-account rate limit (see
    // docs/TO-RESOLVE.md #35). The submit button is disabled while this is true too.
    if (isSigningIn) return;
    setSubmitAttempted(true);
    if (errors.email || errors.password) return;

    setIsSigningIn(true);
    setSignInError(null);
    login({ email, password })
      .then(({ user, accessToken }) => {
        setAccessToken(accessToken);
        const role = toSessionRole(user.role);
        // The identity (as the Student app stores it) names the profile menu and keys per-account
        // device state such as which guided tours have already played.
        setSessionCookie(role, {
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        });

        if (!isStaffRole(role)) {
          // A Student account signed in from the Admin app: hand off to the Student app instead
          // of routing internally, since the Admin app has no student routes. The access token
          // rides along in the URL fragment since sessionStorage doesn't cross origins (see
          // `buildHandoffHash`'s docs).
          window.location.href = STUDENT_APP_URL + buildHandoffHash(accessToken);
          return;
        }

        router.push(ROLE_HOME[role]);
      })
      .catch((error: unknown) => {
        console.error('Sign-in failed', error);
        setSignInError(toSignInErrorMessage(error));
      })
      .finally(() => setIsSigningIn(false));
  }

  return (
    <AdminAuthLayout>
      <h1 className="text-center text-[32px] leading-tight font-bold tracking-[-0.02em] sm:text-[38px]">
        Welcome back!
      </h1>
      <p className="mx-auto mt-4 mb-9 max-w-[300px] text-center text-[13px] leading-relaxed text-pb-muted text-pretty">
        Sign in to manage <strong className="font-semibold text-pb-ink">Pebble</strong> content,
        review items, and students.
      </p>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className={PB_LABEL}>
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setSignInError(null);
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
              placeholder="admin@example.com"
              aria-invalid={showEmailError}
              aria-describedby={showEmailError ? 'email-error' : undefined}
              className={PB_INPUT}
            />
            {showEmailError ? (
              <p id="email-error" role="alert" className={PB_FIELD_ERROR}>
                {errors.email}
              </p>
            ) : null}
          </div>

          <div
            className="flex flex-col gap-1.5"
            onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
          >
            <label htmlFor="password" className={PB_LABEL}>
              Password
            </label>
            <PasswordInput
              id="password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                setSignInError(null);
              }}
              placeholder="Your password"
              autoComplete="current-password"
              invalid={showPasswordError}
              describedBy={showPasswordError ? 'password-error' : undefined}
            />
            {showPasswordError ? (
              <p id="password-error" role="alert" className={PB_FIELD_ERROR}>
                {errors.password}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mx-1 mt-3 mb-6 flex justify-end">
          <Link
            href={FORGOT_PASSWORD_PATH}
            className="text-xs font-medium text-pb-ink transition-colors hover:text-pb-green-700"
          >
            Forgot password?
          </Link>
        </div>

        {signInError ? (
          <p role="alert" className="mb-3 text-center text-xs text-pb-red-600">
            {signInError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSigningIn}
          aria-busy={isSigningIn}
          className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.lg} ${PB_BUTTON_VARIANT.primary} w-full font-semibold`}
        >
          {isSigningIn ? <span aria-hidden="true" className={PB_SPINNER} /> : null}
          {isSigningIn ? 'Signing in…' : 'Log in'}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3.5">
        <div className="h-px flex-1 bg-pb-border" />
        <span className="text-xs text-pb-muted">or</span>
        <div className="h-px flex-1 bg-pb-border" />
      </div>

      <button
        type="button"
        className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.lg} ${PB_BUTTON_VARIANT.secondary} w-full font-semibold`}
      >
        <GoogleIcon className="size-[18px]" />
        Continue with Google
      </button>

      <p className="mt-12 text-center text-[13px]">
        Need admin access?{' '}
        <Link
          href="/register"
          className="font-semibold text-pb-green-700 underline underline-offset-[3px] hover:text-pb-green-800"
        >
          Registration details
        </Link>
      </p>
    </AdminAuthLayout>
  );
}
