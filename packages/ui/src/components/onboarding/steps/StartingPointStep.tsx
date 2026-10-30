import { DiagnosticIcon } from '../../icons/DiagnosticIcon';
import { PbButton } from '../../pebble/PbButton';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';

export interface StartingPointStepProps {
  heading?: React.ReactNode;
  subheading?: string;
  preTestTitle?: string;
  preTestBadge?: string;
  preTestCountLabel?: string;
  preTestDescription?: string;
  preTestCta?: string;
  skipLabel?: string;
  footerNote?: string;
  onTakePreTest: () => void;
  onSkip: () => void;
}

/**
 * @description Onboarding step 3, the final screen: offers the diagnostic pre-test as the
 * recommended path, with a manual-setup fallback. Matches
 * `screenshots/05-onboarding-3-diagnostic.jpg`: a single green-tinted card (icon tile, title,
 * "Recommended"/count chips, description, and an ink "Start assessment" button) plus a plain text
 * link below it for the manual path — no Continue button, each exits the wizard directly.
 * @param props - Copy and the two exit callbacks.
 */
export function StartingPointStep({
  heading = (
    <>
      Let&apos;s find your <OnboardingHighlight>weak areas</OnboardingHighlight>
    </>
  ),
  subheading = 'A quick diagnostic tells Pebble exactly where to focus first.',
  preTestTitle = 'Take a Diagnostic Assessment',
  preTestBadge = 'Recommended',
  preTestCountLabel = '20 questions',
  preTestDescription = 'Questions covering all four TOPCIT domains. Your results build your first study plan.',
  preTestCta = 'Start assessment',
  skipLabel = "I'll choose my own plan instead",
  footerNote,
  onTakePreTest,
  onSkip,
}: StartingPointStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col">
      <OnboardingStepHeader heading={heading} subheading={subheading} />

      <div className="flex flex-col gap-4 rounded-[24px] border border-pb-green-200 bg-pb-green-50 p-6">
        <div className="flex items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-[18px] border border-pb-green-200 bg-pb-surface text-pb-ink">
            <DiagnosticIcon className="size-9" />
          </span>

          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="text-base font-bold text-pb-ink">{preTestTitle}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-pb-green-100 px-2 py-0.5 text-[11px] font-semibold text-pb-green-700">
                {preTestBadge}
              </span>
              <span className="rounded-full border border-pb-border bg-pb-surface px-2 py-0.5 text-[11px] font-semibold text-pb-muted">
                {preTestCountLabel}
              </span>
            </div>
          </div>
        </div>

        <p className="text-[13px] leading-relaxed text-pb-muted">{preTestDescription}</p>

        <PbButton variant="primary" size="lg" fullWidth onClick={onTakePreTest}>
          {preTestCta}
        </PbButton>
      </div>

      <button
        type="button"
        onClick={onSkip}
        className="pt-5 pb-2 text-center text-xs text-pb-muted underline decoration-pb-border-strong underline-offset-2 hover:text-pb-ink"
      >
        {skipLabel}
      </button>

      {footerNote ? <p className="pt-1 text-center text-xs text-pb-faint">{footerNote}</p> : null}
    </div>
  );
}
