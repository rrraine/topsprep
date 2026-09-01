export interface OnboardingContinueButtonProps {
  label?: string;
  disabled: boolean;
  onClick: () => void;
}

/**
 * @description Full-width pill CTA shared by the exam-date and goal-level steps. Renders a pale,
 * inert gold fill while `disabled` (no selection made yet) and a solid gold fill once enabled.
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
          ? 'cursor-not-allowed bg-gold/40 text-[#101828]/40'
          : 'bg-gold text-[#101828] hover:bg-gold/90'
      }`}
    >
      {label}
    </button>
  );
}
