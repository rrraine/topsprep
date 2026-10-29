import type { ReactNode } from 'react';
import {
  DEFAULT_SIGN_IN_FEATURES,
  DEFAULT_SIGN_IN_HEADING,
  DEFAULT_SIGN_IN_LOGO_LABEL,
  DEFAULT_SIGN_IN_SUBHEADING,
} from '../../constants/sign-in-screen.constant';
import { AUTH_BRAND_TOKENS, type AuthBrand } from './auth-brand';
import { BrandPanel, type SignInFeatureItem } from './BrandPanel';

/** Brand-panel copy overrides shared by every full-page auth screen (Admin app passes its own). */
export interface AuthBrandProps {
  /** Visual variant — Admin stays on `'topsprep'` (the default); the Student app passes
   * `'pebble'`. Admin never loads `pebble.css`, so this must stay `'topsprep'` there. */
  brand?: AuthBrand;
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
 * @param props - Optional brand variant/copy overrides and the card to center.
 */
export function AuthPageLayout({
  brand = 'topsprep',
  logoLabel = DEFAULT_SIGN_IN_LOGO_LABEL,
  heading = DEFAULT_SIGN_IN_HEADING,
  subheading = DEFAULT_SIGN_IN_SUBHEADING,
  features = DEFAULT_SIGN_IN_FEATURES,
  children,
}: AuthPageLayoutProps): React.JSX.Element {
  const tokens = AUTH_BRAND_TOKENS[brand];
  return (
    <div className={`flex min-h-screen w-full items-stretch ${tokens.pageBg}`}>
      <BrandPanel
        brand={brand}
        logoLabel={logoLabel}
        heading={heading}
        subheading={subheading}
        features={features}
      />
      <div className={`flex flex-1 items-center justify-center p-8 ${tokens.pageBg}`}>
        {children}
      </div>
    </div>
  );
}

/**
 * @description Card chrome matching `AuthCard`, minus the Sign In / Create Account tabs — for
 * single-purpose auth screens.
 * @param props - Brand variant and the card body.
 */
export function AuthPlainCard({
  brand = 'topsprep',
  children,
}: {
  brand?: AuthBrand;
  children: ReactNode;
}): React.JSX.Element {
  const tokens = AUTH_BRAND_TOKENS[brand];
  return (
    <div
      className={`flex w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border ${tokens.cardChrome} ${tokens.cardShadow}`}
    >
      <div className="flex flex-col p-8">{children}</div>
    </div>
  );
}
