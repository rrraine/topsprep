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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

/** Exact copy per SCREEN_SPECS.md §S1 "Error messages". */
function validate(details: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!details.firstName.trim() || !details.lastName.trim()) {
    errors.name = 'Enter your first and last name.';
  }
  if (!details.email.trim() || !EMAIL_PATTERN.test(details.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!PASSWORD_REQUIREMENTS.every((requirement) => requirement.test(details.password))) {
    errors.password = 'Password must be 8+ characters.';
  }
  if (details.password !== details.confirmPassword) {
    errors.confirmPassword = "Passwords don't match.";
  }
  return errors;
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
  const [touched, setTouched] = useState<Partial<Record<keyof FieldErrors, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  // Checklist stays hidden until the Password field is first focused, then stays visible so it
  // doesn't jump away while the student moves on to Confirm Password with rules still unmet.
  const [hasFocusedPassword, setHasFocusedPassword] = useState(false);

  const details = { firstName, lastName, email, password, confirmPassword };
  const fieldErrors = validate(details);
  const shows = (field: keyof FieldErrors) => (touched[field] || submitted) && fieldErrors[field];

  function markTouched(field: keyof FieldErrors): void {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitted(true);
    if (Object.keys(validate(details)).length > 0) return;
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

      <form onSubmit={handleSubmit} noValidate className="flex flex-col pt-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col">
            <label htmlFor="firstName" className={`pb-1.5 ${tokens.label}`}>
              First Name
            </label>
            <input
              id="firstName"
              type="text"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              onBlur={() => markTouched('name')}
              placeholder={firstNamePlaceholder}
              aria-invalid={shows('name') ? true : undefined}
              className={shows('name') ? tokens.errorInput : tokens.input}
            />
          </div>
          <div className="flex flex-col">
            <label htmlFor="lastName" className={`pb-1.5 ${tokens.label}`}>
              Last Name
            </label>
            <input
              id="lastName"
              type="text"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              onBlur={() => markTouched('name')}
              placeholder={lastNamePlaceholder}
              aria-invalid={shows('name') ? true : undefined}
              className={shows('name') ? tokens.errorInput : tokens.input}
            />
          </div>
        </div>
        {shows('name') ? (
          <p role="alert" className={`pt-1.5 text-xs ${tokens.errorText}`}>
            {fieldErrors.name}
          </p>
        ) : null}

        <div className="flex flex-col pt-4">
          <label htmlFor="signUpEmail" className={`pb-1.5 ${tokens.label}`}>
            Email address
          </label>
          <input
            id="signUpEmail"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => markTouched('email')}
            placeholder={emailPlaceholder}
            aria-invalid={shows('email') ? true : undefined}
            aria-describedby={shows('email') ? 'signup-email-error' : undefined}
            className={shows('email') ? tokens.errorInput : tokens.input}
          />
          {shows('email') ? (
            <p
              id="signup-email-error"
              role="alert"
              className={`pt-1.5 text-xs ${tokens.errorText}`}
            >
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col pt-4" onFocus={() => setHasFocusedPassword(true)}>
          <PasswordField
            id="signUpPassword"
            label="Password"
            value={password}
            onChange={setPassword}
            onBlur={() => markTouched('password')}
            placeholder="••••••••"
            error={shows('password') ? fieldErrors.password : null}
            labelClassName={tokens.label}
            inputClassName={`w-full ${tokens.input}`}
            errorInputClassName={`w-full ${tokens.errorInput}`}
            errorTextClassName={tokens.errorText}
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
            label="Confirm Password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            onBlur={() => markTouched('confirmPassword')}
            placeholder="••••••••"
            error={shows('confirmPassword') ? fieldErrors.confirmPassword : null}
            labelClassName={tokens.label}
            inputClassName={`w-full ${tokens.input}`}
            errorInputClassName={`w-full ${tokens.errorInput}`}
            errorTextClassName={tokens.errorText}
            toggleClassName={tokens.toggle}
          />
        </div>

        {errorMessage ? <p className={`pb-2 text-xs ${tokens.errorText}`}>{errorMessage}</p> : null}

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
