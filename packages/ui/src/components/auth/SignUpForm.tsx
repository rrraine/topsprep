'use client';

import { useState } from 'react';
import { PASSWORD_REQUIREMENTS } from '../../constants/security.constant';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { PasswordField } from '../PasswordField';

export interface SignUpDetails {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface SignUpFormProps {
  welcomeHeading: string;
  welcomeSubheading: string;
  firstNamePlaceholder: string;
  lastNamePlaceholder: string;
  emailPlaceholder: string;
  /** User-facing message shown above the submit button, e.g. "An account with this email already
   * exists." Unset or `null` renders nothing — the host app owns clearing it between attempts. */
  errorMessage?: string | null;
  /** True while the host app's `onSignUp` call is in flight. Disables the submit button and
   * guards `handleSubmit` against a double-click/repeated-Enter firing concurrent requests —
   * see docs/TO-RESOLVE.md #35 (self-triggering the per-account rate limit). */
  isSubmitting?: boolean;
  onSignUp?: (details: SignUpDetails) => void;
  onSignInLinkClick?: () => void;
}

/**
 * @description Create-account form body: first name, last name, email, password, and confirm-password
 * fields, plus a handoff link back to the Sign In tab. Purely presentational — the host app
 * owns actual registration via the `onSignUp` callback.
 * @param props - Copy and event callbacks.
 */
export function SignUpForm({
  welcomeHeading,
  welcomeSubheading,
  firstNamePlaceholder,
  lastNamePlaceholder,
  emailPlaceholder,
  errorMessage,
  isSubmitting = false,
  onSignUp,
  onSignInLinkClick,
}: SignUpFormProps): React.JSX.Element {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  // Checklist stays hidden until the Password field is first focused, then stays visible so it
  // doesn't jump away while the student moves on to Confirm Password with rules still unmet.
  const [hasFocusedPassword, setHasFocusedPassword] = useState(false);

  const passwordRequirementsMet = PASSWORD_REQUIREMENTS.every((requirement) =>
    requirement.test(password),
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    if (!firstName.trim()) {
      setFormError('First name is required.');
      return;
    }
    if (!lastName.trim()) {
      setFormError('Last name is required.');
      return;
    }
    if (!email.trim()) {
      setFormError('Email address is required.');
      return;
    }
    if (!passwordRequirementsMet) {
      setFormError('Password does not meet all requirements.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }
    setFormError(null);
    onSignUp?.({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email,
      password,
      confirmPassword,
    });
  }

  return (
    <>
      <div className="flex flex-col">
        <h2 className="font-heading text-xl font-bold text-[#101828]">{welcomeHeading}</h2>
        <p className="pt-1 text-sm text-[#99a1af]">{welcomeSubheading}</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col pt-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col">
            <label
              htmlFor="firstName"
              className="pb-1.5 text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
            >
              First Name
            </label>
            <input
              id="firstName"
              type="text"
              required
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              placeholder={firstNamePlaceholder}
              className="h-[42px] rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
            />
          </div>
          <div className="flex flex-col">
            <label
              htmlFor="lastName"
              className="pb-1.5 text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
            >
              Last Name
            </label>
            <input
              id="lastName"
              type="text"
              required
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              placeholder={lastNamePlaceholder}
              className="h-[42px] rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
            />
          </div>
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
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={emailPlaceholder}
            className="h-[42px] rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
          />
        </div>

        <div className="flex flex-col pt-4" onFocus={() => setHasFocusedPassword(true)}>
          <PasswordField
            id="signUpPassword"
            required
            label="Password"
            value={password}
            onChange={setPassword}
            placeholder="••••••••"
            labelClassName="text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
            inputClassName="h-[42px] w-full rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
            toggleClassName="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
          />
          {hasFocusedPassword ? (
            <ul
              className="grid grid-cols-1 gap-1 pt-2 sm:grid-cols-2"
              aria-label="Password requirements"
            >
              {PASSWORD_REQUIREMENTS.map((requirement) => {
                const isMet = requirement.test(password);
                return (
                  <li
                    key={requirement.id}
                    className={`flex items-center gap-1.5 text-[11px] ${isMet ? 'text-[#16a34a]' : 'text-[#99a1af]'}`}
                  >
                    <CheckCircleIcon className="size-3.5 shrink-0" />
                    {requirement.label}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>

        <div className="flex flex-col py-4">
          <PasswordField
            id="confirmPassword"
            required
            label="Confirm Password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="••••••••"
            labelClassName="text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase"
            inputClassName="h-[42px] w-full rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy"
            toggleClassName="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
          />
        </div>

        {formError || errorMessage ? (
          <p role="alert" className="pb-2 text-xs text-[#ef4444]">
            {formError ?? errorMessage}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 h-10 rounded-lg bg-gold text-sm font-semibold text-white hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Creating account…' : 'Create Account'}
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
