export interface OnboardingContinueButtonProps {
  label?: string;
  disabled: boolean;
  onClick: () => void;
}

/**
 * @description Full-width pill CTA shared by the exam-date and goal-level steps. Renders a pale,
 * inert green fill while `disabled` (no selection made yet) and a solid green fill once enabled.
 * @param props - Button label, disabled state, and click handler.
 */
export function OnboardingContinueButton({
  label = 'Continue',
  disabled,
  onClick,
}: OnboardingContinueButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`h-11 w-full rounded-full text-sm font-semibold transition-colors duration-150 ${
        disabled
          ? 'cursor-not-allowed bg-pb-green-100 text-pb-faint'
          : 'bg-pb-green-700 text-pb-surface hover:bg-pb-green-800'
      }`}
    >
      {label}
    </button>
  );
}
