'use client';

import { useState } from 'react';
import { GoogleIcon } from '../icons/GoogleIcon';
import { Checkbox } from '../Checkbox';
import { PasswordField } from '../PasswordField';
import { AUTH_BRAND_TOKENS, type AuthBrand } from './auth-brand';

export interface SignInCredentials {
  email: string;
  password: string;
  /** "Remember me": keep the session across a browser restart. */
  rememberMe: boolean;
}

export interface SignInFormProps {
  brand: AuthBrand;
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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FieldErrors {
  email?: string;
  password?: string;
}

/**
 * Standards §6.2: "Errors show when a field loses focus or after a submit attempt." Re-run on
 * every change too, once a field is already flagged, so a correction clears its error immediately
 * instead of waiting for another blur.
 */
function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email.trim()) errors.email = 'Enter your email address.';
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

/**
 * @description Sign-in form body: email/password fields, Google sign-in, and (when sign-up is
 * offered) a handoff link to the Create Account tab. Purely presentational — the host app owns
 * actual authentication via the callback props.
 * @param props - Copy, feature flags, and event callbacks.
 */
export function SignInForm({
  brand,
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
  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean }>({});
  const [submitted, setSubmitted] = useState(false);
  // On by default: it keeps the stay-signed-in behaviour, and unchecking is the opt-out for
  // shared computers.
  const [rememberMe, setRememberMe] = useState(true);
  const tokens = AUTH_BRAND_TOKENS[brand];

  const fieldErrors = validate(email, password);
  const showEmailError = (touched.email || submitted) && fieldErrors.email;
  const showPasswordError = (touched.password || submitted) && fieldErrors.password;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitted(true);
    if (Object.keys(validate(email, password)).length > 0) return;
    onSignIn?.({ email, password, rememberMe });
  }

  return (
    <>
      <div className="flex flex-col">
        <h2 className={tokens.heading}>{welcomeHeading}</h2>
        <p className={tokens.subheading}>{welcomeSubheading}</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col pt-6">
        <div className="flex flex-col">
          <label htmlFor="email" className={`pb-1.5 ${tokens.label}`}>
            Email address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
            placeholder={emailPlaceholder}
            aria-invalid={showEmailError ? true : undefined}
            aria-describedby={showEmailError ? 'email-error' : undefined}
            className={showEmailError ? tokens.errorInput : tokens.input}
          />
          {showEmailError ? (
            <p id="email-error" role="alert" className={`pt-1.5 text-xs ${tokens.errorText}`}>
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col py-4">
          <div className="flex items-center justify-between pb-1.5">
            <label htmlFor="password" className={tokens.label}>
              Password
            </label>
            <button
              type="button"
              onClick={onForgotPasswordClick}
              className={`text-xs ${tokens.link}`}
            >
              Forgot password?
            </button>
          </div>
          <PasswordField
            id="password"
            label=""
            value={password}
            onChange={setPassword}
            onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
            placeholder="••••••••"
            error={showPasswordError ? fieldErrors.password : null}
            labelClassName="hidden"
            inputClassName={`w-full ${tokens.input}`}
            errorInputClassName={`w-full ${tokens.errorInput}`}
            errorTextClassName={tokens.errorText}
            toggleClassName={tokens.toggle}
          />
        </div>

        <div className="pb-3">
          <Checkbox
            checked={rememberMe}
            onChange={() => setRememberMe((previous) => !previous)}
            label="Remember me"
          />
        </div>

        {errorMessage ? <p className={`pb-2 text-xs ${tokens.errorText}`}>{errorMessage}</p> : null}

        <button type="submit" disabled={isSubmitting} className={`mt-2 ${tokens.primaryButton}`}>
          {isSubmitting ? 'Signing in…' : 'Sign In'}
        </button>
      </form>

      <div className="flex items-center gap-3 pt-4">
        <div className={`h-px flex-1 ${tokens.divider}`} />
        <p className={`text-xs ${tokens.dividerText}`}>or</p>
        <div className={`h-px flex-1 ${tokens.divider}`} />
      </div>

      <button type="button" onClick={onGoogleSignIn} className={`mt-4 ${tokens.googleButton}`}>
        <GoogleIcon className="size-4" />
        Continue with Google
      </button>

      {allowSignUp && (
        <p className={`pt-6 text-center text-xs ${tokens.mutedText}`}>
          {"Don't have an account? "}
          <button type="button" onClick={onSignUpLinkClick} className={tokens.link}>
            Sign up
          </button>
        </p>
      )}
      {!allowSignUp && registrationHref ? (
        <p className={`pt-6 text-center text-xs ${tokens.mutedText}`}>
          {'Need admin access? '}
          <a href={registrationHref} className={tokens.link}>
            Registration details
          </a>
        </p>
      ) : null}
    </>
  );
}
