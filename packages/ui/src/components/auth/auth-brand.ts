/**
 * Visual variant for every shared auth screen (sign-in, forgot/reset password). Admin never loads
 * `pebble.css`, so any `pb-*`/`var(--pb-*)` class leaking into the `'topsprep'` branch would
 * silently render unstyled there — every token below is a full, pre-built class string per
 * brand rather than a composable atom, so each call site swaps a whole string and never mixes
 * brands within one class list. Default is `'topsprep'` (Admin's existing look, byte-for-byte
 * unchanged); the Student app passes `'pebble'` explicitly.
 */
export type AuthBrand = 'topsprep' | 'pebble';

export interface AuthBrandTokens {
  pageBg: string;
  panelGradient: string;
  panelLogoBadge: string;
  panelLogoText: string;
  panelHeading: string;
  panelSubheading: string;
  panelFeatureBadge: string;
  panelFeatureTitle: string;
  panelFeatureDesc: string;
  cardChrome: string;
  /** Cards are static content, not a floating layer — Pebble's "no shadow except floating
   * layers" rule means this is empty for `'pebble'` even though TOPSPREP's card keeps `shadow`. */
  cardShadow: string;
  tabBorder: string;
  tabActive: string;
  tabInactive: string;
  tabButtonHoverBg: string;
  heading: string;
  subheading: string;
  /** Plain secondary body copy — same color as `label` but without its uppercase/tracking. */
  bodyText: string;
  label: string;
  input: string;
  /** Same as `input`, with the border/focus-ring swapped to the error color — field-level
   * validation (blur or submit), Standards §6.2. */
  errorInput: string;
  toggle: string;
  link: string;
  primaryButton: string;
  divider: string;
  dividerText: string;
  googleButton: string;
  /** Standalone muted caption text (no padding) — e.g. "Don't have an account?". */
  mutedText: string;
  errorText: string;
  /** "This requirement is met" green, e.g. in the sign-up/reset password rule checklist. */
  requirementMetText: string;
  /** Neutral success note (forgot-password "sent", reset-password "updated") background/text. */
  successNote: string;
}

export const AUTH_BRAND_TOKENS: Record<AuthBrand, AuthBrandTokens> = {
  topsprep: {
    pageBg: 'bg-cream',
    panelGradient:
      'bg-[linear-gradient(123deg,var(--color-gold)_6%,var(--color-navy)_59%,var(--color-navy-dark)_94%)]',
    panelLogoBadge: 'bg-white/20',
    panelLogoText: 'font-heading text-lg font-bold tracking-tight text-white',
    panelHeading: 'font-heading text-[30px] leading-[1.25] font-bold text-white',
    panelSubheading: 'text-sm leading-relaxed text-white/80',
    panelFeatureBadge: 'bg-white/20 text-white',
    panelFeatureTitle: 'text-sm font-medium text-white',
    panelFeatureDesc: 'text-xs text-white/60',
    cardChrome: 'border-[#f3f4f6] bg-white',
    cardShadow: 'shadow',
    tabBorder: 'border-[#f3f4f6]',
    tabActive: 'border-gold text-navy',
    tabInactive: 'border-transparent text-[#99a1af] hover:text-navy',
    tabButtonHoverBg: 'hover:bg-gray-50',
    heading: 'font-heading text-xl font-bold text-[#101828]',
    subheading: 'pt-1 text-sm text-[#99a1af]',
    bodyText: 'text-[#4a5565]',
    label: 'text-xs font-semibold tracking-[0.3px] text-[#4a5565] uppercase',
    input:
      'h-[42px] rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-navy',
    errorInput:
      'h-[42px] rounded-lg border border-[#ef4444] px-3.5 py-2.5 text-sm text-[#101828] placeholder-[#d1d5dc] outline-none focus:border-[#ef4444]',
    toggle:
      'absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#99a1af] hover:text-[#4a5565]',
    link: 'font-medium text-navy hover:underline',
    primaryButton:
      'h-10 rounded-lg bg-gold text-sm font-semibold text-white hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-60',
    divider: 'bg-[#f3f4f6]',
    dividerText: 'text-[#d1d5dc]',
    googleButton:
      'flex h-[42px] items-center justify-center gap-2 rounded-lg border border-[#e5e7eb] text-sm font-medium text-[#4a5565] hover:bg-gray-50',
    mutedText: 'text-[#99a1af]',
    errorText: 'text-[#ef4444]',
    requirementMetText: 'text-[#16a34a]',
    successNote: 'bg-[#f0fdf4] text-[#166534]',
  },
  pebble: {
    pageBg: 'bg-pb-surface',
    panelGradient: 'bg-[linear-gradient(123deg,var(--pb-green-700)_6%,var(--pb-ink)_70%)]',
    panelLogoBadge: 'bg-pb-surface/20 text-pb-surface',
    panelLogoText: 'text-lg font-bold tracking-tight text-pb-surface',
    panelHeading: 'text-[30px] leading-[1.25] font-bold text-pb-surface',
    panelSubheading: 'text-sm leading-relaxed text-pb-surface/80',
    panelFeatureBadge: 'bg-pb-surface/20 text-pb-surface',
    panelFeatureTitle: 'text-sm font-medium text-pb-surface',
    panelFeatureDesc: 'text-xs text-pb-surface/60',
    cardChrome: 'border-pb-border bg-pb-surface',
    cardShadow: '',
    tabBorder: 'border-pb-border',
    tabActive: 'border-pb-green-700 text-pb-ink',
    tabInactive: 'border-transparent text-pb-faint hover:text-pb-ink',
    tabButtonHoverBg: 'hover:bg-pb-surface-2',
    heading: 'text-xl font-bold text-pb-ink',
    subheading: 'pt-1 text-sm text-pb-faint',
    bodyText: 'text-pb-muted',
    label: 'text-xs font-semibold tracking-[0.3px] text-pb-muted uppercase',
    input:
      'h-[42px] rounded-lg border border-pb-border bg-pb-surface px-3.5 py-2.5 text-sm text-pb-ink placeholder:text-pb-faint outline-none focus:border-pb-ink',
    errorInput:
      'h-[42px] rounded-lg border border-pb-red-600 bg-pb-surface px-3.5 py-2.5 text-sm text-pb-ink placeholder:text-pb-faint outline-none focus:border-pb-red-600',
    toggle:
      'absolute inset-y-0 right-0 flex w-11 items-center justify-center text-pb-faint hover:text-pb-muted',
    link: 'font-medium text-pb-green-700 hover:underline',
    primaryButton:
      'h-10 rounded-lg bg-pb-green-700 text-sm font-semibold text-pb-surface hover:bg-pb-green-800 disabled:cursor-not-allowed disabled:opacity-60',
    divider: 'bg-pb-divider',
    dividerText: 'text-pb-faint',
    googleButton:
      'flex h-[42px] items-center justify-center gap-2 rounded-lg border border-pb-border text-sm font-medium text-pb-muted hover:bg-pb-surface-2',
    mutedText: 'text-pb-faint',
    errorText: 'text-pb-red-700',
    requirementMetText: 'text-pb-green-700',
    successNote: 'bg-pb-green-50 text-pb-green-700',
  },
};
