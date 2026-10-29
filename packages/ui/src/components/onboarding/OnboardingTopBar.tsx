import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';
import { PbBrandMark } from '../pebble/PbBrand';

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
    <div className="w-full shrink-0 bg-pb-surface">
      <div className="flex h-14 items-center justify-between px-6">
        <div className="flex w-20 items-center">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1 text-sm text-pb-faint transition-colors hover:text-pb-ink"
            >
              <ChevronLeftIcon className="size-4" />
              Back
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <PbBrandMark size={24} />
          <p className="text-sm font-bold tracking-tight text-pb-ink">{logoLabel}</p>
        </div>

        <div className="flex w-20 items-center justify-end text-sm text-pb-faint">
          <span className="font-semibold text-pb-ink">{currentStep}</span>
          {`/${totalSteps}`}
        </div>
      </div>

      <div className="h-[3px] w-full bg-pb-divider">
        <div
          className="h-full bg-pb-green-700 transition-[width] duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );
}
