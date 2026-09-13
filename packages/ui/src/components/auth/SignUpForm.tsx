'use client';

import { useState } from 'react';
import { EyeIcon } from '../icons/EyeIcon';
import { EyeOffIcon } from '../icons/EyeOffIcon';

export interface SignUpDetails {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface SignUpFormProps {
  welcomeHeading: string;
  welcomeSubheading: string;
  fullNamePlaceholder: string;
  emailPlaceholder: string;
  /** User-facing message shown above the submit button, e.g. "An account with this email already
   * exists." Unset or `null` renders nothing — the host app owns clearing it between attempts. */
  errorMessage?: string | null;
  onSignUp?: (details: SignUpDetails) => void;
  onSignInLinkClick?: () => void;
}

/**
 * @description Create-account form body: full name, email, password, and confirm-password
 * fields, plus a handoff link back to the Sign In tab. Purely presentational — the host app
 * owns actual registration via the `onSignUp` callback.
 * @param props - Copy and event callbacks.
 */
export function SignUpForm({
  welcomeHeading,
  welcomeSubheading,
  fullNamePlaceholder,
  emailPlaceholder,
  errorMessage,
  onSignUp,
  onSignInLinkClick,
}: SignUpFormProps): React.JSX.Element {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [visiblePassword, setVisiblePassword] = useState<'password' | 'confirm' | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSignUp?.({ fullName, email, password, confirmPassword });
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
            htmlFor="fullName"
            className="pb-1.5 text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
          >
            Full Name
          </label>
          <input
            id="fullName"
            type="text"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder={fullNamePlaceholder}
            className="h-[42px] rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
          />
        </div>

        <div className="flex flex-col pt-4">
          <label
            htmlFor="signUpEmail"
            className="pb-1.5 text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
          >
            Email address
          </label>
          <input
            id="signUpEmail"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={emailPlaceholder}
            className="h-[42px] rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
          />
        </div>

        <div className="flex flex-col pt-4">
          <label
            htmlFor="signUpPassword"
            className="pb-1.5 text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="signUpPassword"
              type={visiblePassword === 'password' ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              className="h-[42px] w-full rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 pr-11 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
            />
            <button
              type="button"
              onClick={() =>
                setVisiblePassword((current) => (current === 'password' ? null : 'password'))
              }
              aria-label={visiblePassword === 'password' ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
            >
              {visiblePassword === 'password' ? (
                <EyeOffIcon className="size-4" />
              ) : (
                <EyeIcon className="size-4" />
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col py-4">
          <label
            htmlFor="confirmPassword"
            className="pb-1.5 text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
          >
            Confirm Password
          </label>
          <div className="relative">
            <input
              id="confirmPassword"
              type={visiblePassword === 'confirm' ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="••••••••"
              className="h-[42px] w-full rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 pr-11 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
            />
            <button
              type="button"
              onClick={() =>
                setVisiblePassword((current) => (current === 'confirm' ? null : 'confirm'))
              }
              aria-label={
                visiblePassword === 'confirm' ? 'Hide confirm password' : 'Show confirm password'
              }
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
            >
              {visiblePassword === 'confirm' ? (
                <EyeOffIcon className="size-4" />
              ) : (
                <EyeIcon className="size-4" />
              )}
            </button>
          </div>
        </div>

        {errorMessage ? <p className="pb-2 text-xs text-[#ef4444]">{errorMessage}</p> : null}

        <button
          type="submit"
          className="mt-2 h-10 rounded-lg bg-gold text-sm font-semibold text-white hover:bg-gold/90"
        >
          Create Account
        </button>
      </form>

      <p className="pt-6 text-center text-xs text-[#99a1af]">
        {'Already have an account? '}
        <button
          type="button"
          onClick={onSignInLinkClick}
          className="font-medium text-navy hover:underline"
        >
          Sign in
        </button>
      </p>
    </>
  );
}
