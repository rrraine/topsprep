'use client';

import { useState } from 'react';
import { PebbleAuthScreen, type AuthTermsSection } from '../pebble/PebbleAuthScreen';
import type { AuthBrand } from './auth-brand';
import { AuthCard } from './AuthCard';
import { AuthPageLayout } from './AuthPageLayout';
import type { AuthTab } from './AuthTabs';
import type { SignInFeatureItem } from './BrandPanel';
import { SignInForm, type SignInCredentials } from './SignInForm';
import { SignUpForm, type SignUpDetails } from './SignUpForm';

export type { SignInFeatureItem, SignInCredentials, SignUpDetails };

export interface SignInScreenProps {
  /** Visual variant — defaults to `'topsprep'` (Admin's look). The Student app passes
   * `'pebble'`, which renders `PebbleAuthScreen` instead of this file's own layout (see that
   * component's doc comment for why: the Pebble screen isn't a re-themed version of Admin's
   * two-tab card, it's a structurally different screen per SCREEN_SPECS.md §S1). Every prop below
   * except `dark`/the error/submitting/callback props is `'topsprep'`-only as a result. */
  brand?: AuthBrand;
  /** `'pebble'` only — picks the brand panel's `-dark` illustration. The host page owns the
   * theme toggle itself. */
  dark?: boolean;
  logoLabel?: string;
  heading?: string;
  subheading?: string;
  features?: SignInFeatureItem[];
  welcomeHeading?: string;
  welcomeSubheading?: string;
  emailPlaceholder?: string;
  registrationHref?: string;
  /** Offers the Create Account tab and its form. Defaults to true; set false for account
   * surfaces (e.g. Admin) where accounts are provisioned out-of-band, not self-registered. */
  allowSignUp?: boolean;
  createAccountHeading?: string;
  createAccountSubheading?: string;
  firstNamePlaceholder?: string;
  lastNamePlaceholder?: string;
  /** User-facing sign-in failure message, e.g. "Invalid email or password." */
  signInError?: string | null;
  /** User-facing sign-up failure message, e.g. "An account with this email already exists." */
  signUpError?: string | null;
  /** `'pebble'` only — positive notice on the Log in form (e.g. verify-your-email). */
  signInNotice?: string | null;
  /** `'pebble'` only — shows a "Resend verification email" button under the Log in message. */
  onResendVerification?: () => void;
  /** `'pebble'` only — bump to switch to the Log in tab after a successful sign-up. */
  switchToSignInSignal?: number;
  /** True while the host app's `onSignIn` call is in flight — disables the Sign In form's submit
   * button. */
  signInSubmitting?: boolean;
  /** True while the host app's `onSignUp` call is in flight — disables the Create Account form's
   * submit button. */
  signUpSubmitting?: boolean;
  onSignIn?: (credentials: SignInCredentials) => void;
  onGoogleSignIn?: () => void;
  onForgotPasswordClick?: () => void;
  onSignUp?: (details: SignUpDetails) => void;
  /** `'pebble'` only — the Terms & Conditions text, opened in a dialog from the sign-up form. */
  termsSections?: readonly AuthTermsSection[];
}

/**
 * @description Full-page auth screen: branded marketing panel plus a card that switches between
 * Sign In and Create Account. Copy, callbacks, and sign-up availability are overridable so both
 * the Student and Admin apps can reuse the same layout. Auth wiring stays in the host app.
 * @param props - Optional copy overrides, feature flags, and auth callbacks.
 */
export function SignInScreen({
  brand = 'topsprep',
  dark = false,
  logoLabel,
  heading,
  subheading,
  features,
  welcomeHeading = 'Welcome back',
  welcomeSubheading = 'Sign in to continue your TOPCIT preparation',
  emailPlaceholder = 'you@university.edu.ph',
  registrationHref,
  allowSignUp = true,
  createAccountHeading = 'Create your account',
  createAccountSubheading = 'Start your personalized TOPCIT preparation',
  firstNamePlaceholder = 'Juan',
  lastNamePlaceholder = 'Dela Cruz',
  signInError,
  signUpError,
  signInNotice,
  onResendVerification,
  switchToSignInSignal,
  signInSubmitting = false,
  signUpSubmitting = false,
  onSignIn,
  onGoogleSignIn,
  onForgotPasswordClick,
  onSignUp,
  termsSections,
}: SignInScreenProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<AuthTab>('sign-in');
  const effectiveTab = allowSignUp ? activeTab : 'sign-in';

  if (brand === 'pebble') {
    return (
      <PebbleAuthScreen
        dark={dark}
        signInError={signInError}
        signUpError={signUpError}
        signInNotice={signInNotice}
        onResendVerification={onResendVerification}
        switchToSignInSignal={switchToSignInSignal}
        signInSubmitting={signInSubmitting}
        signUpSubmitting={signUpSubmitting}
        onSignIn={onSignIn}
        onGoogleSignIn={onGoogleSignIn}
        onForgotPasswordClick={onForgotPasswordClick}
        onSignUp={onSignUp}
        termsSections={termsSections}
      />
    );
  }

  return (
    <AuthPageLayout
      brand={brand}
      logoLabel={logoLabel}
      heading={heading}
      subheading={subheading}
      features={features}
    >
      <AuthCard
        brand={brand}
        activeTab={effectiveTab}
        allowSignUp={allowSignUp}
        onTabChange={setActiveTab}
      >
        {effectiveTab === 'sign-in' ? (
          <SignInForm
            brand={brand}
            welcomeHeading={welcomeHeading}
            welcomeSubheading={welcomeSubheading}
            emailPlaceholder={emailPlaceholder}
            allowSignUp={allowSignUp}
            registrationHref={registrationHref}
            errorMessage={signInError}
            isSubmitting={signInSubmitting}
            onSignIn={onSignIn}
            onGoogleSignIn={onGoogleSignIn}
            onForgotPasswordClick={onForgotPasswordClick}
            onSignUpLinkClick={() => setActiveTab('create-account')}
          />
        ) : (
          <SignUpForm
            brand={brand}
            welcomeHeading={createAccountHeading}
            welcomeSubheading={createAccountSubheading}
            firstNamePlaceholder={firstNamePlaceholder}
            lastNamePlaceholder={lastNamePlaceholder}
            emailPlaceholder={emailPlaceholder}
            errorMessage={signUpError}
            isSubmitting={signUpSubmitting}
            onSignUp={onSignUp}
            onSignInLinkClick={() => setActiveTab('sign-in')}
          />
        )}
      </AuthCard>
    </AuthPageLayout>
  );
}
