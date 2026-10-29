export interface OnboardingStepDotsProps {
  currentStep: number;
  totalSteps: number;
}

/**
 * @description Centered row of step indicators: the active step renders as an elongated green
 * pill, completed and upcoming steps render as small gray dots.
 * @param props - 1-indexed current step and the total step count.
 */
export function OnboardingStepDots({
  currentStep,
  totalSteps,
}: OnboardingStepDotsProps): React.JSX.Element {
  return (
    <div className="flex items-center justify-center gap-1.5 pt-6">
      {Array.from({ length: totalSteps }, (_, index) => {
        const isActive = index === currentStep - 1;
        return (
          <span
            key={index}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              isActive ? 'w-6 bg-pb-green-700' : 'w-1.5 bg-pb-border-strong'
            }`}
          />
        );
      })}
    </div>
  );
}
