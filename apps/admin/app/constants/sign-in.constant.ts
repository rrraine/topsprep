import type { SignInFeatureItem } from '@topsprep/ui';

export const ADMIN_SIGN_IN_FEATURES: SignInFeatureItem[] = [
  { title: 'Content & Item Authoring', description: 'Draft and manage the practice item bank' },
  { title: 'Review Queue', description: 'Approve AI-drafted items before they go live' },
  { title: 'Program Analytics', description: 'Track aggregate student progress trends' },
];

export const ADMIN_SIGN_IN_LOGO_LABEL = 'TOPSPREP Admin';
export const ADMIN_SIGN_IN_HEADING = 'Admin Panel for TOPSPREP';
export const ADMIN_SIGN_IN_SUBHEADING =
  'Manage the content bank, review AI-drafted items, and oversee student progress analytics for TOPCIT exam prep.';

/** Brand-panel copy shared by the Admin app's sign-in, forgot-password, and reset-password pages. */
export const ADMIN_AUTH_BRAND = {
  logoLabel: ADMIN_SIGN_IN_LOGO_LABEL,
  heading: ADMIN_SIGN_IN_HEADING,
  subheading: ADMIN_SIGN_IN_SUBHEADING,
  features: ADMIN_SIGN_IN_FEATURES,
};
