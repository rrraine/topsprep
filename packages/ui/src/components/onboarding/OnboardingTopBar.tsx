import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';

export interface OnboardingTopBarProps {
  /** 1-indexed, already mapped to the *displayed* step (steps 3 and 4 both show "3 of 3" — see
   * `OnboardingWizard`'s `displayStep`). */
  currentStep: number;
  totalSteps: number;
  /** Hidden on the first step — there's nothing to go back to. */
  onBack?: () => void;
}

/**
 * @description Shared onboarding header (`screenshots/03-06-onboarding-*.jpg`): a "← Back" link
 * (omitted on step 1) and a "Step N of {totalSteps}" counter on one row, then a row of discrete
 * segment bars — one per step, filled ink up to and including the current step. No logo/wordmark
 * here; none of the reference screenshots show one in the onboarding flow.
 * @param props - The displayed step position and the back handler.
 */
export function OnboardingTopBar({
  currentStep,
  totalSteps,
  onBack,
}: OnboardingTopBarProps): React.JSX.Element {
  return (
    <div className="flex w-full flex-col gap-2 pt-16">
      <div className="flex items-center justify-between">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 text-[13px] font-medium text-pb-muted transition-colors duration-200 hover:text-pb-ink"
          >
            <ChevronLeftIcon className="size-3.5" />
            Back
          </button>
        ) : (
          // Same markup as the Back button, hidden rather than omitted — keeps this row's height
          // identical on step 1, so the progress bar and heading below don't shift between steps.
          <span
            aria-hidden="true"
            className="invisible flex items-center gap-1 text-[13px] font-medium"
          >
            <ChevronLeftIcon className="size-3.5" />
            Back
          </span>
        )}
        <span className="text-[12px] text-pb-muted">
          Step {currentStep} of {totalSteps}
        </span>
      </div>

      <div className="flex gap-2">
        {Array.from({ length: totalSteps }, (_, index) => (
          <div
            key={index}
            className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
              index < currentStep ? 'bg-pb-ink' : 'bg-pb-border-strong'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
