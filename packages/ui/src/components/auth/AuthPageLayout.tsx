import type { ReactNode } from 'react';
import {
  DEFAULT_SIGN_IN_FEATURES,
  DEFAULT_SIGN_IN_HEADING,
  DEFAULT_SIGN_IN_LOGO_LABEL,
  DEFAULT_SIGN_IN_SUBHEADING,
} from '../../constants/sign-in-screen.constant';
import { BrandPanel, type SignInFeatureItem } from './BrandPanel';

/** Brand-panel copy overrides shared by every full-page auth screen (Admin app passes its own). */
export interface AuthBrandProps {
  logoLabel?: string;
  heading?: string;
  subheading?: string;
  features?: SignInFeatureItem[];
}

export interface AuthPageLayoutProps extends AuthBrandProps {
  children: ReactNode;
}

/**
 * @description Full-page auth layout: the branded marketing panel on the left, and whatever card
 * the screen renders (sign-in, forgot password, reset password) centered on the right.
 * @param props - Optional brand copy overrides and the card to center.
 */
export function AuthPageLayout({
  logoLabel = DEFAULT_SIGN_IN_LOGO_LABEL,
  heading = DEFAULT_SIGN_IN_HEADING,
  subheading = DEFAULT_SIGN_IN_SUBHEADING,
  features = DEFAULT_SIGN_IN_FEATURES,
  children,
}: AuthPageLayoutProps): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full items-stretch bg-cream">
      <BrandPanel
        logoLabel={logoLabel}
        heading={heading}
        subheading={subheading}
        features={features}
      />
      <div className="flex flex-1 items-center justify-center bg-white p-8">{children}</div>
    </div>
  );
}

/**
 * @description Card chrome matching `AuthCard`, minus the Sign In / Create Account tabs — for
 * single-purpose auth screens.
 * @param props - The card body.
 */
export function AuthPlainCard({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <div className="flex w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border border-[#f3f4f6] bg-white shadow">
      <div className="flex flex-col p-8">{children}</div>
    </div>
  );
}
