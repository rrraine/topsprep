'use client';

import { useState } from 'react';
import { GoogleIcon } from '../icons/GoogleIcon';
import { PasswordField } from '../PasswordField';

export interface SignInCredentials {
  email: string;
  password: string;
}

export interface SignInFormProps {
  welcomeHeading: string;
  welcomeSubheading: string;
  emailPlaceholder: string;
  allowSignUp: boolean;
  registrationHref?: string;
  /** User-facing message shown above the submit button, e.g. "Invalid email or password." Unset
   * or `null` renders nothing — the host app owns clearing it between attempts. */
  errorMessage?: string | null;
  /** True while the host app's `onSignIn` call is in flight. Disables the submit button and
   * guards `handleSubmit` against a double-click/repeated-Enter firing concurrent requests —
   * see docs/TO-RESOLVE.md #35 (self-triggering the per-account rate limit). */
  isSubmitting?: boolean;
  onSignIn?: (credentials: SignInCredentials) => void;
  onGoogleSignIn?: () => void;
  onForgotPasswordClick?: () => void;
  onSignUpLinkClick?: () => void;
}

/**
 * @description Sign-in form body: email/password fields, Google sign-in, and (when sign-up is
 * offered) a handoff link to the Create Account tab. Purely presentational — the host app owns
 * actual authentication via the callback props.
 * @param props - Copy, feature flags, and event callbacks.
 */
export function SignInForm({
  welcomeHeading,
  welcomeSubheading,
  emailPlaceholder,
  allowSignUp,
  registrationHref,
  errorMessage,
  isSubmitting = false,
  onSignIn,
  onGoogleSignIn,
  onForgotPasswordClick,
  onSignUpLinkClick,
}: SignInFormProps): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    onSignIn?.({ email, password });
  }

  return (
    <>
      <div className="flex flex-col">
        <h2 className="font-heading text-xl font-bold text-[#101828]">{welcomeHeading}</h2>
        <p className="pt-1 text-sm text-[#99a1af]">{welcomeSubheading}</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col pt-6">
        <div className="flex flex-col">
          <label
            htmlFor="email"
            className="pb-1.5 text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
          >
            Email address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={emailPlaceholder}
            className="h-[42px] rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
          />
        </div>

        <div className="flex flex-col py-4">
          <div className="flex items-center justify-between pb-1.5">
            <label
              htmlFor="password"
              className="text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
            >
              Password
            </label>
            <button
              type="button"
              onClick={onForgotPasswordClick}
              className="text-xs font-medium text-navy hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <PasswordField
            id="password"
            label=""
            value={password}
            onChange={setPassword}
            placeholder="••••••••"
            labelClassName="hidden"
            inputClassName="h-[42px] w-full rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
            toggleClassName="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
          />
        </div>

        {errorMessage ? <p className="pb-2 text-xs text-[#ef4444]">{errorMessage}</p> : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 h-10 rounded-lg bg-gold text-sm font-semibold text-white hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Signing in…' : 'Sign In'}
        </button>
      </form>

      <div className="flex items-center gap-3 pt-4">
        <div className="h-px flex-1 bg-[#f3f4f6]" />
        <p className="text-xs text-[#d1d5dc]">or</p>
        <div className="h-px flex-1 bg-[#f3f4f6]" />
      </div>

      <button
        type="button"
        onClick={onGoogleSignIn}
        className="mt-4 flex h-[42px] items-center justify-center gap-2 rounded-lg border border-[#e5e7eb] text-sm font-medium text-[#4a5565] hover:bg-gray-50"
      >
        <GoogleIcon className="size-4" />
        Continue with Google
      </button>

      {allowSignUp && (
        <p className="pt-6 text-center text-xs text-[#99a1af]">
          {"Don't have an account? "}
          <button
            type="button"
            onClick={onSignUpLinkClick}
            className="font-medium text-navy hover:underline"
          >
            Sign up
          </button>
        </p>
      )}
      {!allowSignUp && registrationHref ? (
        <p className="pt-6 text-center text-xs text-[#99a1af]">
          {'Need admin access? '}
          <a href={registrationHref} className="font-medium text-navy hover:underline">
            Registration details
          </a>
        </p>
      ) : null}
    </>
  );
}
