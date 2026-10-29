'use client';

import { useState } from 'react';
import { GoogleIcon } from '../icons/GoogleIcon';
import { PasswordField } from '../PasswordField';
import { AUTH_BRAND_TOKENS, type AuthBrand } from './auth-brand';

export interface SignInCredentials {
  email: string;
  password: string;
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
  const tokens = AUTH_BRAND_TOKENS[brand];

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    onSignIn?.({ email, password });
  }

  return (
    <>
      <div className="flex flex-col">
        <h2 className={tokens.heading}>{welcomeHeading}</h2>
        <p className={tokens.subheading}>{welcomeSubheading}</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col pt-6">
        <div className="flex flex-col">
          <label htmlFor="email" className={`pb-1.5 ${tokens.label}`}>
            Email address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={emailPlaceholder}
            className={tokens.input}
          />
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
            placeholder="••••••••"
            labelClassName="hidden"
            inputClassName={`w-full ${tokens.input}`}
            toggleClassName={tokens.toggle}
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
