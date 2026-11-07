import { DiagnosticIcon } from '../../icons/DiagnosticIcon';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';

export interface StartingPointStepProps {
  heading?: React.ReactNode;
  subheading?: string;
  onTakePreTest: () => void;
  onSkip: () => void;
}

/**
 * @description Onboarding step 3 (prototype `obIs3`): the diagnostic assessment as one
 * recommended card with its own "Start assessment" button, and an "I'll choose my own plan
 * instead" link below that leads to the manual focus-area step. Both are exit points from this
 * step — there's no Continue button here.
 * @param props - Heading copy and the two exit callbacks.
 */
export function StartingPointStep({
  heading = (
    <>
      Let’s find your <OnboardingHighlight>weak areas</OnboardingHighlight>
    </>
  ),
  subheading = 'A quick diagnostic tells Pebble exactly where to focus first.',
  onTakePreTest,
  onSkip,
}: StartingPointStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-7">
      <OnboardingStepHeader heading={heading} subheading={subheading} />

      <div className="flex flex-col gap-4 rounded-[24px] border border-pb-ink bg-pb-green-50 p-6">
        <div className="flex items-center gap-3.5">
          <span className="flex size-[52px] shrink-0 items-center justify-center rounded-2xl border border-pb-border-strong bg-pb-surface text-pb-ink">
            <DiagnosticIcon className="size-8" />
          </span>
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-[18px] font-bold tracking-[-0.01em] text-pb-ink">
              Take a Diagnostic Assessment
            </p>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-pb-green-700">
                Recommended
              </span>
              <span className="rounded-full bg-pb-surface px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-pb-muted">
                20 questions
              </span>
            </div>
          </div>
        </div>

        <p className="text-[13px] leading-[1.6] text-pb-muted">
          Questions covering all four TOPCIT domains. Your results build your first study plan.
        </p>

        <button
          type="button"
          onClick={onTakePreTest}
          className="h-12 w-full rounded-full bg-pb-action text-[14px] font-semibold text-pb-surface transition-colors duration-150 hover:bg-pb-action-hover"
        >
          Start assessment
        </button>
      </div>

      <button
        type="button"
        onClick={onSkip}
        className="self-center p-1.5 text-[13px] font-medium text-pb-muted underline underline-offset-[3px] transition-colors duration-200 hover:text-pb-ink"
      >
        I&apos;ll choose my own plan instead
      </button>
    </div>
  );
}
