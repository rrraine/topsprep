import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';
import { TopsPrepMark } from '../icons/TopsPrepMark';

export interface OnboardingTopBarProps {
  logoLabel: string;
  currentStep: number;
  totalSteps: number;
  /** Hidden on the first step — there's nothing to go back to. */
  onBack?: () => void;
}

/**
 * @description Sticky header shared by every onboarding step: a Back button (omitted on step 1),
 * the TOPSPREP mark, and a "current / total" step counter, sitting above a full-width progress
 * line whose fill grows with `currentStep / totalSteps`.
 * @param props - Step position and the back handler.
 */
export function OnboardingTopBar({
  logoLabel,
  currentStep,
  totalSteps,
  onBack,
}: OnboardingTopBarProps): React.JSX.Element {
  const progressPercent = (currentStep / totalSteps) * 100;

  return (
    <div className="w-full shrink-0 bg-white">
      <div className="flex h-14 items-center justify-between px-6">
        <div className="flex w-20 items-center">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1 text-sm text-[#99a1af] transition-colors hover:text-navy"
            >
              <ChevronLeftIcon className="size-4" />
              Back
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-md bg-gold/15">
            <TopsPrepMark className="size-4" />
          </span>
          <p className="font-heading text-sm font-bold tracking-tight text-[#101828]">
            {logoLabel}
          </p>
        </div>

        <div className="flex w-20 items-center justify-end text-sm text-[#99a1af]">
          <span className="font-semibold text-[#101828]">{currentStep}</span>
          {`/${totalSteps}`}
        </div>
      </div>

      <div className="h-[3px] w-full bg-[#f3f4f6]">
        <div
          className="h-full bg-gold transition-[width] duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );
}
