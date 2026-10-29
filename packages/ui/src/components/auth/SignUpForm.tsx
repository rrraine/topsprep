'use client';

import { useState } from 'react';
import { PASSWORD_REQUIREMENTS } from '../../constants/security.constant';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { PasswordField } from '../PasswordField';
import { AUTH_BRAND_TOKENS, type AuthBrand } from './auth-brand';

export interface SignUpDetails {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface SignUpFormProps {
  brand: AuthBrand;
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
  brand,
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
  const tokens = AUTH_BRAND_TOKENS[brand];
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
        <h2 className={tokens.heading}>{welcomeHeading}</h2>
        <p className={tokens.subheading}>{welcomeSubheading}</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col pt-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col">
            <label htmlFor="firstName" className={`pb-1.5 ${tokens.label}`}>
              First Name
            </label>
            <input
              id="firstName"
              type="text"
              required
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              placeholder={firstNamePlaceholder}
              className={tokens.input}
            />
          </div>
          <div className="flex flex-col">
            <label htmlFor="lastName" className={`pb-1.5 ${tokens.label}`}>
              Last Name
            </label>
            <input
              id="lastName"
              type="text"
              required
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              placeholder={lastNamePlaceholder}
              className={tokens.input}
            />
          </div>
        </div>

        <div className="flex flex-col pt-4">
          <label htmlFor="signUpEmail" className={`pb-1.5 ${tokens.label}`}>
            Email address
          </label>
          <input
            id="signUpEmail"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={emailPlaceholder}
            className={tokens.input}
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
            labelClassName={tokens.label}
            inputClassName={`w-full ${tokens.input}`}
            toggleClassName={tokens.toggle}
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
                    className={`flex items-center gap-1.5 text-[11px] ${isMet ? tokens.requirementMetText : tokens.mutedText}`}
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
            labelClassName={tokens.label}
            inputClassName={`w-full ${tokens.input}`}
            toggleClassName={tokens.toggle}
          />
        </div>

        {formError || errorMessage ? (
          <p role="alert" className={`pb-2 text-xs ${tokens.errorText}`}>
            {formError ?? errorMessage}
          </p>
        ) : null}

        <button type="submit" disabled={isSubmitting} className={`mt-2 ${tokens.primaryButton}`}>
          {isSubmitting ? 'Creating account…' : 'Create Account'}
        </button>
      </form>

      <p className={`pt-6 text-center text-xs ${tokens.mutedText}`}>
        {'Already have an account? '}
        <button type="button" onClick={onSignInLinkClick} className={tokens.link}>
          Sign in
        </button>
      </p>
    </>
  );
}
