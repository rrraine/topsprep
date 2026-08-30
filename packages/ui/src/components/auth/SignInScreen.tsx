'use client';

import { useState } from 'react';
import { DEFAULT_SIGN_IN_FEATURES } from '../../constants/sign-in-screen.constant';
import { AuthCard } from './AuthCard';
import type { AuthTab } from './AuthTabs';
import { BrandPanel, type SignInFeatureItem } from './BrandPanel';
import { SignInForm, type SignInCredentials } from './SignInForm';
import { SignUpForm, type SignUpDetails } from './SignUpForm';

export type { SignInFeatureItem, SignInCredentials, SignUpDetails };

export interface SignInScreenProps {
  logoLabel?: string;
  heading?: string;
  subheading?: string;
  features?: SignInFeatureItem[];
  welcomeHeading?: string;
  welcomeSubheading?: string;
  emailPlaceholder?: string;
  /** Offers the Create Account tab and its form. Defaults to true; set false for account
   * surfaces (e.g. Admin) where accounts are provisioned out-of-band, not self-registered. */
  allowSignUp?: boolean;
  createAccountHeading?: string;
  createAccountSubheading?: string;
  fullNamePlaceholder?: string;
  onSignIn?: (credentials: SignInCredentials) => void;
  onGoogleSignIn?: () => void;
  onForgotPasswordClick?: () => void;
  onSignUp?: (details: SignUpDetails) => void;
}

/**
 * @description Full-page auth screen: branded marketing panel plus a card that switches between
 * Sign In and Create Account. Copy, callbacks, and sign-up availability are overridable so both
 * the Student and Admin apps can reuse the same layout. Auth wiring stays in the host app.
 * @param props - Optional copy overrides, feature flags, and auth callbacks.
 */
export function SignInScreen({
  logoLabel = 'TOPSPREP',
  heading = 'AI-Adaptive Reviewer for TOPCIT Certification',
  subheading = 'Personalized study paths, adaptive practice, and intelligent progress tracking — built specifically for Filipino IT students preparing for TOPCIT.',
  features = DEFAULT_SIGN_IN_FEATURES,
  welcomeHeading = 'Welcome back',
  welcomeSubheading = 'Sign in to continue your TOPCIT preparation',
  emailPlaceholder = 'you@university.edu.ph',
  allowSignUp = true,
  createAccountHeading = 'Create your account',
  createAccountSubheading = 'Start your personalized TOPCIT preparation',
  fullNamePlaceholder = 'Juan Dela Cruz',
  onSignIn,
  onGoogleSignIn,
  onForgotPasswordClick,
  onSignUp,
}: SignInScreenProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<AuthTab>('sign-in');
  const effectiveTab = allowSignUp ? activeTab : 'sign-in';

  return (
    <div className="flex min-h-screen w-full items-stretch bg-cream">
      <BrandPanel
        logoLabel={logoLabel}
        heading={heading}
        subheading={subheading}
        features={features}
      />
      <div className="flex flex-1 items-center justify-center bg-white p-8">
        <AuthCard activeTab={effectiveTab} allowSignUp={allowSignUp} onTabChange={setActiveTab}>
          {effectiveTab === 'sign-in' ? (
            <SignInForm
              welcomeHeading={welcomeHeading}
              welcomeSubheading={welcomeSubheading}
              emailPlaceholder={emailPlaceholder}
              allowSignUp={allowSignUp}
              onSignIn={onSignIn}
              onGoogleSignIn={onGoogleSignIn}
              onForgotPasswordClick={onForgotPasswordClick}
              onSignUpLinkClick={() => setActiveTab('create-account')}
            />
          ) : (
            <SignUpForm
              welcomeHeading={createAccountHeading}
              welcomeSubheading={createAccountSubheading}
              fullNamePlaceholder={fullNamePlaceholder}
              emailPlaceholder={emailPlaceholder}
              onSignUp={onSignUp}
              onSignInLinkClick={() => setActiveTab('sign-in')}
            />
          )}
        </AuthCard>
      </div>
    </div>
  );
}
