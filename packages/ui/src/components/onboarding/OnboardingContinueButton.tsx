export interface OnboardingContinueButtonProps {
  label?: string;
  disabled: boolean;
  onClick: () => void;
}

/**
 * @description Full-width 48px pill CTA shared by the onboarding steps (prototype `obNext`): solid
 * green once enabled, an inert `surface-3`/muted fill while `disabled` (no selection made yet).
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
      className={`h-12 w-full rounded-full text-[14px] font-semibold transition-colors duration-150 ${
        disabled
          ? 'cursor-not-allowed bg-pb-surface-3 text-pb-muted'
          : 'bg-pb-action text-pb-surface hover:bg-pb-action-hover'
      }`}
    >
      {label}
    </button>
  );
}
