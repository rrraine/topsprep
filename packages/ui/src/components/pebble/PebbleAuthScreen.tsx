'use client';

import { useState } from 'react';
import { PASSWORD_REQUIREMENTS } from '../../constants/security.constant';
import { AdaptiveReviewIcon } from '../icons/AdaptiveReviewIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { DiagnosticIcon } from '../icons/DiagnosticIcon';
import { GoogleIcon } from '../icons/GoogleIcon';
import type { IconProps } from '../icons/icon-props';
import { PebbleMarkIcon } from '../icons/PebbleMarkIcon';
import { RoadmapIcon } from '../icons/RoadmapIcon';
import type { SignInCredentials } from '../auth/SignInForm';
import type { SignUpDetails } from '../auth/SignUpForm';
import { PbButton } from './PbButton';
import { PbInput } from './PbInput';
import { PbPasswordField } from './PbPasswordField';
import { PbWordmark } from './PbBrand';

export type { SignInCredentials, SignUpDetails };

export interface PebbleAuthScreenProps {
  /** Picks the `-dark` illustration variant. The page owns the theme toggle itself (Standards
   * §S1: pinned top-left, 40px) — this only controls the brand-panel illustration swap. */
  dark?: boolean;
  signInError?: string | null;
  signUpError?: string | null;
  signInSubmitting?: boolean;
  signUpSubmitting?: boolean;
  onSignIn?: (credentials: SignInCredentials) => void;
  onGoogleSignIn?: () => void;
  onForgotPasswordClick?: () => void;
  onSignUp?: (details: SignUpDetails) => void;
}

type AuthTab = 'sign-in' | 'create-account';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FeatureCardData {
  id: string;
  title: string;
  description: string;
  detail: string;
  Icon: (props: IconProps) => React.JSX.Element;
  /** Absolute position matching `Pebble v4.dc.html`'s fixed pixel offsets within the 580×440
   * illustration wrapper. */
  positionClassName: string;
}

/** Copy, icon and floating position per `Pebble v4.dc.html`'s brand-panel feature cards
 * (lines 124-146): each card sits `position:absolute` over the illustration at a fixed offset. */
const FEATURE_CARDS: FeatureCardData[] = [
  {
    id: 'diagnostic',
    title: 'Diagnostic Assessment',
    description: 'Establish your knowledge baseline',
    detail: 'A short check across all 4 domains that finds where you stand.',
    Icon: DiagnosticIcon,
    positionClassName: 'left-[-12px] bottom-[14px]',
  },
  {
    id: 'roadmap',
    title: 'Personalized Roadmap',
    description: 'AI-generated study sequence',
    detail: 'A day-by-day plan weighted to your weakest sections.',
    Icon: RoadmapIcon,
    positionClassName: 'right-[-28px] top-[42%]',
  },
  {
    id: 'review',
    title: 'Adaptive Review',
    description: 'Content that adjusts to your level',
    detail: 'Questions get harder or easier as you answer them.',
    Icon: AdaptiveReviewIcon,
    positionClassName: 'left-[-28px] top-[30px]',
  },
];

interface SignInFieldErrors {
  email?: string;
  password?: string;
}

function validateSignIn(email: string, password: string): SignInFieldErrors {
  const errors: SignInFieldErrors = {};
  if (!email.trim()) errors.email = 'Enter your email address.';
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

interface SignUpFieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

/** Exact copy per SCREEN_SPECS.md §S1 "Error messages". */
function validateSignUp(details: SignUpDetails): SignUpFieldErrors {
  const errors: SignUpFieldErrors = {};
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
 * @description The Pebble student app's S1 Log in / Register screen (SCREEN_SPECS.md §S1),
 * pixel-matched to `screenshots/01-login.jpg` and `Pebble v4.dc.html`'s login/register markup —
 * centered single-column form (max-width 380px) over a dotted-grid background, with a green
 * brand panel beside it. Replaces the shared `AuthPageLayout`/`AuthCard`/`SignInForm`/
 * `SignUpForm` stack for the `'pebble'` brand, which only ever re-themed that admin-shaped
 * two-tab-card layout rather than building this screen's actual structure. `SignInScreen`
 * delegates to this component when `brand === 'pebble'`; the `'topsprep'` (Admin) path is
 * untouched.
 * @param props - Error/busy state and auth callbacks — the host app owns actual authentication.
 */
export function PebbleAuthScreen({
  dark = false,
  signInError,
  signUpError,
  signInSubmitting = false,
  signUpSubmitting = false,
  onSignIn,
  onGoogleSignIn,
  onForgotPasswordClick,
  onSignUp,
}: PebbleAuthScreenProps): React.JSX.Element {
  const [tab, setTab] = useState<AuthTab>('sign-in');

  return (
    <PebbleAuthShell dark={dark}>
      {tab === 'sign-in' ? (
        <PebbleSignInFormBody
          errorMessage={signInError}
          isSubmitting={signInSubmitting}
          onSignIn={onSignIn}
          onGoogleSignIn={onGoogleSignIn}
          onForgotPasswordClick={onForgotPasswordClick}
          onRegisterLinkClick={() => setTab('create-account')}
        />
      ) : (
        <PebbleSignUpFormBody
          errorMessage={signUpError}
          isSubmitting={signUpSubmitting}
          onSignUp={onSignUp}
          onSignInLinkClick={() => setTab('sign-in')}
        />
      )}
    </PebbleAuthShell>
  );
}

export interface PebbleAuthShellProps {
  /** Picks the brand panel's `-dark` illustration. */
  dark?: boolean;
  /** The form column's content, under the Pebble mark and wordmark. */
  children: React.ReactNode;
}

/**
 * @description The S1 auth layout shared by log in / register, forgot password and reset
 * password: a dotted-grid background, a centered 380px form column topped by the Pebble mark and
 * wordmark, and the green brand panel beside it (stacking below at narrow widths).
 * @param props - Illustration theme and the form column's content.
 */
export function PebbleAuthShell({
  dark = false,
  children,
}: PebbleAuthShellProps): React.JSX.Element {
  return (
    <div
      className="relative grid min-h-screen gap-6 overflow-hidden bg-pb-surface p-6"
      style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 440px), 1fr))' }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-10"
        style={{
          backgroundImage: 'radial-gradient(var(--pb-ink) 1.2px, transparent 1.7px)',
          backgroundSize: '26px 26px',
          backgroundPosition: '13px 13px',
        }}
      />

      <div className="relative flex items-center justify-center px-6 py-8">
        <div className="flex w-full max-w-[380px] flex-col items-stretch">
          <div className="mb-6 flex items-center justify-center gap-2.5">
            <PebbleMarkIcon className="h-[34px] w-[30px] text-pb-ink" />
            <PbWordmark className="text-[19px] tracking-[-0.02em]" />
          </div>
          {children}
        </div>
      </div>

      <PebbleAuthBrandPanel dark={dark} />
    </div>
  );
}

function PebbleSignInFormBody({
  errorMessage,
  isSubmitting,
  onSignIn,
  onGoogleSignIn,
  onForgotPasswordClick,
  onRegisterLinkClick,
}: {
  errorMessage?: string | null;
  isSubmitting: boolean;
  onSignIn?: (credentials: SignInCredentials) => void;
  onGoogleSignIn?: () => void;
  onForgotPasswordClick?: () => void;
  onRegisterLinkClick: () => void;
}): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean }>({});
  const [submitted, setSubmitted] = useState(false);

  const fieldErrors = validateSignIn(email, password);
  const showEmailError = (touched.email || submitted) && fieldErrors.email;
  const showPasswordError = (touched.password || submitted) && fieldErrors.password;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitted(true);
    if (Object.keys(validateSignIn(email, password)).length > 0) return;
    onSignIn?.({ email, password });
  }

  return (
    <>
      <h1 className="text-center text-[38px] leading-[1.2] font-bold tracking-[-0.02em] text-pb-ink">
        Welcome back!
      </h1>
      <p className="mx-auto mt-3 mb-6 max-w-[300px] text-center text-[13px] leading-relaxed text-pb-muted">
        Find your weak spots, study what matters, and beat your own TOPCIT score with{' '}
        <strong className="font-semibold text-pb-ink">Pebble</strong>.
      </p>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <PbInput
          id="email"
          type="email"
          label="Email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
          placeholder="minji@example.com"
          error={showEmailError ? fieldErrors.email : undefined}
        />

        <div>
          <PbPasswordField
            id="password"
            label="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
            placeholder="Your password"
            error={showPasswordError ? fieldErrors.password : undefined}
          />
          <div className="mt-2 flex min-h-4 items-center justify-end">
            <button
              type="button"
              onClick={onForgotPasswordClick}
              className="text-[12px] font-medium text-pb-ink hover:text-pb-green-700"
            >
              Forgot password?
            </button>
          </div>
        </div>

        {errorMessage ? (
          <p role="alert" className="text-center text-[12px] text-pb-red-600">
            {errorMessage}
          </p>
        ) : null}

        <PbButton type="submit" variant="primary" size="lg" fullWidth busy={isSubmitting}>
          {isSubmitting ? 'Logging in…' : 'Log in'}
        </PbButton>
      </form>

      <div className="mt-5 mb-4 flex items-center gap-3.5">
        <div className="h-px flex-1 bg-pb-border" />
        <span className="text-[12px] text-pb-muted">or</span>
        <div className="h-px flex-1 bg-pb-border" />
      </div>

      <PbButton
        type="button"
        onClick={onGoogleSignIn}
        variant="secondary"
        size="lg"
        fullWidth
        iconLeft={<GoogleIcon className="size-[18px]" />}
      >
        Continue with Google
      </PbButton>

      <p className="mt-8 text-center text-[13px] text-pb-ink">
        Not a member?{' '}
        <button
          type="button"
          onClick={onRegisterLinkClick}
          className="font-semibold text-pb-green-700 underline underline-offset-[3px]"
        >
          Register now
        </button>
      </p>
    </>
  );
}

function PebbleSignUpFormBody({
  errorMessage,
  isSubmitting,
  onSignUp,
  onSignInLinkClick,
}: {
  errorMessage?: string | null;
  isSubmitting: boolean;
  onSignUp?: (details: SignUpDetails) => void;
  onSignInLinkClick: () => void;
}): React.JSX.Element {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState<Partial<Record<keyof SignUpFieldErrors, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [hasFocusedPassword, setHasFocusedPassword] = useState(false);
  // One toggle shared by Password and Confirm password — matches Pebble v4.dc.html's register
  // form, which drives both fields off a single {{ pwType }} rather than independent toggles.
  const [passwordVisible, setPasswordVisible] = useState(false);

  const details: SignUpDetails = { firstName, lastName, email, password, confirmPassword };
  const fieldErrors = validateSignUp(details);
  const shows = (field: keyof SignUpFieldErrors): string | undefined =>
    (touched[field] || submitted) && fieldErrors[field] ? fieldErrors[field] : undefined;

  function markTouched(field: keyof SignUpFieldErrors): void {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitted(true);
    if (Object.keys(validateSignUp(details)).length > 0) return;
    onSignUp?.({ ...details, firstName: firstName.trim(), lastName: lastName.trim() });
  }

  return (
    <>
      <h1 className="text-center text-[38px] leading-[1.2] font-bold tracking-[-0.02em] text-pb-ink">
        Create your{' '}
        <span className="rounded bg-pb-green-100 px-1.5 text-pb-green-700">account</span>
      </h1>
      <p className="mx-auto mt-2 mb-5 max-w-[300px] text-center text-[13px] leading-relaxed text-pb-muted">
        Join Pebble and get a study plan built around your weak spots. Free to start.
      </p>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <PbInput
          id="firstName"
          label="First name"
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
          onBlur={() => markTouched('name')}
          placeholder="Minji"
          error={shows('name')}
        />
        <PbInput
          id="lastName"
          label="Last name"
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
          onBlur={() => markTouched('name')}
          placeholder="Kim"
        />

        <PbInput
          id="signUpEmail"
          type="email"
          label="Email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          onBlur={() => markTouched('email')}
          placeholder="minji@example.com"
          error={shows('email')}
        />

        <div onFocus={() => setHasFocusedPassword(true)}>
          <PbPasswordField
            id="signUpPassword"
            label="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onBlur={() => markTouched('password')}
            placeholder="At least 8 characters"
            error={shows('password')}
            visible={passwordVisible}
            onVisibleChange={setPasswordVisible}
          />
        </div>

        <PbInput
          id="confirmPassword"
          type={passwordVisible ? 'text' : 'password'}
          label="Confirm password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          onBlur={() => markTouched('confirmPassword')}
          placeholder="Repeat password"
          error={shows('confirmPassword')}
        />

        {/* Standards' register layout reserves this row for a single evolving password hint
         * (SCREEN_SPECS.md §S1); the backend's complexity policy needs more than length alone, so
         * this keeps the real per-requirement feedback but compacts it into that same row/slot
         * (right-aligned, same spot as the login form's "Forgot password?") instead of a bulky
         * grid wedged between the two password fields. */}
        {hasFocusedPassword ? (
          <ul
            className="-mt-2 flex flex-wrap justify-end gap-x-3 gap-y-1 px-4"
            aria-label="Password requirements"
          >
            {PASSWORD_REQUIREMENTS.map((requirement) => {
              const isMet = requirement.test(password);
              return (
                <li
                  key={requirement.id}
                  className={`flex items-center gap-1 text-[11px] ${
                    isMet ? 'text-pb-green-700' : 'text-pb-faint'
                  }`}
                >
                  <CheckCircleIcon className="size-3 shrink-0" />
                  {requirement.label}
                </li>
              );
            })}
          </ul>
        ) : null}

        {errorMessage ? (
          <p role="alert" className="text-center text-[12px] text-pb-red-600">
            {errorMessage}
          </p>
        ) : null}

        <PbButton
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          busy={isSubmitting}
          className="mt-1"
        >
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </PbButton>
      </form>

      <p className="mt-3 text-center text-[11px] leading-relaxed text-pb-muted">
        By creating an account you agree to the{' '}
        <a href="/terms" className="font-semibold text-pb-ink hover:text-pb-green-700">
          Terms
        </a>{' '}
        and Privacy Policy.
      </p>

      <p className="mt-6 text-center text-[13px] text-pb-ink">
        Already a member?{' '}
        <button
          type="button"
          onClick={onSignInLinkClick}
          className="font-semibold text-pb-green-700 underline underline-offset-[3px]"
        >
          Log in
        </button>
      </p>
    </>
  );
}

/**
 * @description The S1 brand panel: headline, subheading, illustration, and the three expandable
 * feature cards floating over it. Pixel-matched to `Pebble v4.dc.html` lines 116-146: each card
 * is `position:absolute` within the 580×440 illustration wrapper at a fixed offset
 * (`FEATURE_CARDS[].positionClassName`), with a hand-drawn icon and the `aria-expanded`/"only one
 * open at a time" behavior the prototype's `lc_diag`/`lc_plan`/`lc_practice` state implements.
 */
function PebbleAuthBrandPanel({ dark }: { dark: boolean }): React.JSX.Element {
  const [openCardId, setOpenCardId] = useState<string | null>(null);

  return (
    <div className="relative flex min-h-[580px] flex-col items-center justify-center gap-7 overflow-hidden rounded-[24px] bg-pb-green-50 px-9 py-11">
      <div className="flex max-w-[460px] flex-col items-center gap-3 text-center">
        <h2 className="text-[30px] leading-[1.2] font-bold tracking-[-0.02em] text-pb-ink text-balance">
          Your <span className="rounded bg-pb-green-100 px-1.5 text-pb-green-700">TOPCIT</span>{' '}
          reviewer, built around your weak spots
        </h2>
        <p className="text-[13px] leading-relaxed text-pb-muted">
          Find your weak spots. Study what matters. Beat your score.
        </p>
      </div>

      <div className="relative h-[440px] w-full max-w-[580px]">
        <img
          src={dark ? '/pebble/studying-bro-dark.svg' : '/pebble/studying-bro.svg'}
          alt="Student studying"
          className="block h-full w-full object-contain"
        />

        {FEATURE_CARDS.map((card) => {
          const open = openCardId === card.id;
          const Icon = card.Icon;
          return (
            <button
              key={card.id}
              type="button"
              aria-expanded={open}
              onClick={() => setOpenCardId((current) => (current === card.id ? null : card.id))}
              className={`absolute w-[220px] rounded-[18px] border px-4 py-3.5 text-left transition-[background-color,border-color,transform,box-shadow] duration-200 ${card.positionClassName} ${
                open
                  ? 'border-pb-ink bg-pb-surface-2'
                  : 'border-pb-border bg-pb-surface hover:-translate-y-[3px] hover:border-pb-ink hover:bg-pb-surface-2 hover:shadow-[0_10px_24px_rgba(0,0,0,0.08)]'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pb-green-50">
                  <Icon className="size-6 text-pb-ink" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] leading-[1.3] font-bold text-pb-ink">{card.title}</p>
                  <p className="mt-0.5 text-[11px] leading-[1.4] text-pb-muted">
                    {card.description}
                  </p>
                  {open ? (
                    <p className="mt-2 border-t border-pb-divider pt-2 text-[11px] leading-[1.5] text-pb-ink text-pretty">
                      {card.detail}
                    </p>
                  ) : null}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
