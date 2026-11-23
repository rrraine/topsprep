'use client';

import { useEffect, useState } from 'react';
import { PASSWORD_REQUIREMENTS } from '../../constants/security.constant';
import { AdaptiveReviewIcon } from '../icons/AdaptiveReviewIcon';
import { CheckCircleFilledIcon } from '../icons/CheckCircleFilledIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { DiagnosticIcon } from '../icons/DiagnosticIcon';
import { GoogleIcon } from '../icons/GoogleIcon';
import type { IconProps } from '../icons/icon-props';
import { Checkbox } from '../Checkbox';
import { PebbleMarkIcon } from '../icons/PebbleMarkIcon';
import { RoadmapIcon } from '../icons/RoadmapIcon';
import type { SignInCredentials } from '../auth/SignInForm';
import type { SignUpDetails } from '../auth/SignUpForm';
import { PbButton } from './PbButton';
import { PbDialog } from './PbDialog';
import { PbInput } from './PbInput';
import { PbPasswordField } from './PbPasswordField';
import { PbWordmark } from './PbBrand';

export type { SignInCredentials, SignUpDetails };

/** One section of the Terms & Conditions, shown in the sign-up form's terms dialog. */
export interface AuthTermsSection {
  heading: string;
  paragraphs: readonly string[];
}

export interface PebbleAuthScreenProps {
  /** No visual effect any more: the brand panel is off-white in both themes, so it always shows
   * the light illustration. Kept so host pages that pass it still compile. The page owns the
   * theme toggle itself (Standards §S1: pinned top-left, 40px). */
  dark?: boolean;
  signInError?: string | null;
  /** A positive message shown on the Log in form, e.g. "Check your email to verify your account". */
  signInNotice?: string | null;
  /** When set, a "Resend verification email" button shows under the Log in notice/error. */
  onResendVerification?: () => void;
  /** Bump this to switch to the Log in tab (e.g. after a successful sign-up). */
  switchToSignInSignal?: number;
  signUpError?: string | null;
  signInSubmitting?: boolean;
  signUpSubmitting?: boolean;
  onSignIn?: (credentials: SignInCredentials) => void;
  onGoogleSignIn?: () => void;
  onForgotPasswordClick?: () => void;
  onSignUp?: (details: SignUpDetails) => void;
  /** The Terms & Conditions text. When given, the sign-up form's "Terms" link opens it in a
   * dialog instead of leaving the half-filled form. */
  termsSections?: readonly AuthTermsSection[];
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
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

/** Field-level checks. `password` only gates submit — the live requirements checklist under the
 * Password field is its visible feedback, so no separate message is shown for it. */
function validateSignUp(details: SignUpDetails): SignUpFieldErrors {
  const errors: SignUpFieldErrors = {};
  if (!details.firstName.trim()) errors.firstName = 'Enter your first name.';
  if (!details.lastName.trim()) errors.lastName = 'Enter your last name.';
  if (!details.email.trim() || !EMAIL_PATTERN.test(details.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!PASSWORD_REQUIREMENTS.every((requirement) => requirement.test(details.password))) {
    errors.password = 'Password does not meet the requirements.';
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
  signInError,
  signInNotice,
  onResendVerification,
  switchToSignInSignal = 0,
  signUpError,
  signInSubmitting = false,
  signUpSubmitting = false,
  onSignIn,
  onGoogleSignIn,
  onForgotPasswordClick,
  onSignUp,
  termsSections,
}: PebbleAuthScreenProps): React.JSX.Element {
  const [tab, setTab] = useState<AuthTab>('sign-in');

  useEffect(() => {
    if (switchToSignInSignal > 0) setTab('sign-in');
  }, [switchToSignInSignal]);

  return (
    <PebbleAuthShell>
      {tab === 'sign-in' ? (
        <PebbleSignInFormBody
          errorMessage={signInError}
          noticeMessage={signInNotice}
          onResendVerification={onResendVerification}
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
          termsSections={termsSections}
        />
      )}
    </PebbleAuthShell>
  );
}

export interface PebbleAuthShellProps {
  /** No visual effect any more — see `PebbleAuthScreenProps.dark`. */
  dark?: boolean;
  /** The form column's content, under the Pebble mark and wordmark. */
  children: React.ReactNode;
}

/**
 * @description The S1 auth layout shared by log in / register, forgot password and reset
 * password: a dotted-grid background, a centered 380px form column topped by the Pebble mark and
 * wordmark, and the brand panel beside it (stacking below at narrow widths).
 * @param props - The form column's content.
 */
export function PebbleAuthShell({ children }: PebbleAuthShellProps): React.JSX.Element {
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

      <PebbleAuthBrandPanel />
    </div>
  );
}

function PebbleSignInFormBody({
  errorMessage,
  noticeMessage,
  onResendVerification,
  isSubmitting,
  onSignIn,
  onGoogleSignIn,
  onForgotPasswordClick,
  onRegisterLinkClick,
}: {
  errorMessage?: string | null;
  noticeMessage?: string | null;
  onResendVerification?: () => void;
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
  // On by default: it keeps the stay-signed-in behaviour, and unchecking is the opt-out for
  // shared computers.
  const [rememberMe, setRememberMe] = useState(true);

  const fieldErrors = validateSignIn(email, password);
  const showEmailError = (touched.email || submitted) && fieldErrors.email;
  const showPasswordError = (touched.password || submitted) && fieldErrors.password;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitted(true);
    if (Object.keys(validateSignIn(email, password)).length > 0) return;
    onSignIn?.({ email, password, rememberMe });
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
          <div className="mt-2 flex min-h-4 items-center justify-between">
            <Checkbox
              checked={rememberMe}
              onChange={() => setRememberMe((previous) => !previous)}
              label="Remember me"
            />
            <button
              type="button"
              onClick={onForgotPasswordClick}
              className="text-[12px] font-medium text-pb-ink hover:text-pb-green-700"
            >
              Forgot password?
            </button>
          </div>
        </div>

        {noticeMessage ? (
          <p role="status" className="text-center text-[12px] text-pb-green-700">
            {noticeMessage}
          </p>
        ) : null}
        {errorMessage ? (
          <p role="alert" className="text-center text-[12px] text-pb-red-600">
            {errorMessage}
          </p>
        ) : null}
        {onResendVerification && (noticeMessage || errorMessage) ? (
          <button
            type="button"
            onClick={onResendVerification}
            className="mx-auto text-[12px] font-medium text-pb-ink underline underline-offset-2 hover:text-pb-green-700"
          >
            Resend verification email
          </button>
        ) : null}

        <PbButton type="submit" variant="cta" size="lg" fullWidth busy={isSubmitting}>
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

/**
 * @description One password rule in the sign-up checklist: the outline check circle while unmet
 * (red if the form was submitted with it unmet), its filled version once met.
 */
function PasswordRequirementItem({
  label,
  isMet,
  showUnmetAsError,
}: {
  label: string;
  isMet: boolean;
  showUnmetAsError: boolean;
}): React.JSX.Element {
  const unmetColor = showUnmetAsError ? 'text-pb-red-600' : 'text-pb-faint';
  return (
    <li
      className={`flex items-center gap-1 text-[11px] ${isMet ? 'text-pb-green-700' : unmetColor}`}
    >
      {isMet ? (
        <CheckCircleFilledIcon className="size-3.5 shrink-0" />
      ) : (
        <CheckCircleIcon className="size-3.5 shrink-0" />
      )}
      <span>
        {label}
        <span className="sr-only">{isMet ? ' (met)' : ' (not met yet)'}</span>
      </span>
    </li>
  );
}

function PebbleSignUpFormBody({
  errorMessage,
  isSubmitting,
  onSignUp,
  onSignInLinkClick,
  termsSections,
}: {
  errorMessage?: string | null;
  isSubmitting: boolean;
  onSignUp?: (details: SignUpDetails) => void;
  onSignInLinkClick: () => void;
  termsSections?: readonly AuthTermsSection[];
}): React.JSX.Element {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState<Partial<Record<keyof SignUpFieldErrors, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  // One toggle shared by Password and Confirm password — matches Pebble v4.dc.html's register
  // form, which drives both fields off a single {{ pwType }} rather than independent toggles.
  const [passwordVisible, setPasswordVisible] = useState(false);

  const details: SignUpDetails = { firstName, lastName, email, password, confirmPassword };
  const fieldErrors = validateSignUp(details);
  const shows = (field: keyof SignUpFieldErrors): string | undefined =>
    (touched[field] || submitted) && fieldErrors[field] ? fieldErrors[field] : undefined;
  // Checked live while typing: a confirmation that's still a correct prefix of the password is
  // just unfinished, so the mismatch shows as soon as a wrong character is typed, or once it is
  // as long as the password. Submitting always shows it.
  const confirmGoneWrong =
    confirmPassword.length > 0 &&
    (!password.startsWith(confirmPassword) || confirmPassword.length >= password.length);
  const confirmPasswordError =
    submitted || confirmGoneWrong ? fieldErrors.confirmPassword : undefined;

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
          onBlur={() => markTouched('firstName')}
          placeholder="Minji"
          error={shows('firstName')}
        />
        <PbInput
          id="lastName"
          label="Last name"
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
          onBlur={() => markTouched('lastName')}
          placeholder="Kim"
          error={shows('lastName')}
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

        {/* The requirements checklist sits right under the Password field and is the only
         * password feedback — no separate error line under the field. */}
        <div>
          <PbPasswordField
            id="signUpPassword"
            label="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
            aria-describedby="signUpPasswordRequirements"
            visible={passwordVisible}
            onVisibleChange={setPasswordVisible}
          />
          <ul
            id="signUpPasswordRequirements"
            className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 pl-3.5"
            aria-label="Password requirements"
          >
            {PASSWORD_REQUIREMENTS.map((requirement) => (
              <PasswordRequirementItem
                key={requirement.id}
                label={requirement.label}
                isMet={requirement.test(password)}
                showUnmetAsError={submitted}
              />
            ))}
          </ul>
        </div>

        <PbInput
          id="confirmPassword"
          type={passwordVisible ? 'text' : 'password'}
          label="Confirm password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder="Repeat password"
          error={confirmPasswordError}
        />

        {errorMessage ? (
          <p role="alert" className="text-center text-[12px] text-pb-red-600">
            {errorMessage}
          </p>
        ) : null}

        <p className="text-center text-[11px] leading-relaxed text-pb-muted">
          By creating an account you agree to the{' '}
          {termsSections ? (
            <button
              type="button"
              onClick={() => setTermsOpen(true)}
              className="font-semibold text-pb-ink underline underline-offset-2 hover:text-pb-green-700"
            >
              Terms &amp; Conditions
            </button>
          ) : (
            <a href="/terms" className="font-semibold text-pb-ink hover:text-pb-green-700">
              Terms &amp; Conditions
            </a>
          )}
          .
        </p>

        <PbButton type="submit" variant="cta" size="lg" fullWidth busy={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </PbButton>
      </form>

      {termsSections ? (
        <PbDialog
          open={termsOpen}
          onClose={() => setTermsOpen(false)}
          title="Terms & Conditions"
          footer={
            <PbButton type="button" variant="cta" size="md" onClick={() => setTermsOpen(false)}>
              Close
            </PbButton>
          }
        >
          <div className="-mr-2 flex max-h-[55vh] flex-col gap-4 overflow-y-auto pr-2">
            {termsSections.map((section) => (
              <section key={section.heading} className="flex flex-col gap-1.5">
                <h3 className="text-[13px] font-bold text-pb-ink">{section.heading}</h3>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="text-[12px] leading-relaxed text-pb-muted">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </PbDialog>
      ) : null}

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
function PebbleAuthBrandPanel(): React.JSX.Element {
  const [openCardId, setOpenCardId] = useState<string | null>(null);

  return (
    <div className="pb-auth-panel relative flex min-h-[580px] flex-col items-center justify-center gap-7 overflow-hidden rounded-[24px] border border-pb-ink bg-pb-green-50 px-9 py-11">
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
          src="/pebble/Book lover-bro.svg"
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
                  : 'border-pb-ink bg-pb-surface hover:-translate-y-[3px] hover:border-pb-ink hover:bg-pb-surface-2 hover:shadow-[0_10px_24px_rgba(0,0,0,0.08)]'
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
                    <p className="mt-2 border-t border-pb-ink pt-2 text-[11px] leading-[1.5] text-pb-ink text-pretty">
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
