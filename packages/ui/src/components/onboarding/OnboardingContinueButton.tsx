import { PbButton } from '../pebble/PbButton';

export interface OnboardingContinueButtonProps {
  label?: string;
  disabled: boolean;
  onClick: () => void;
}

/**
 * @description Full-width pill CTA shared by the exam-date and goal-level steps. Ink-filled, the
 * same primary treatment as the Starting Point step's "Start assessment" button
 * (`screenshots/05-onboarding-3-diagnostic.jpg`) — disabled styling comes from `PbButton`'s shared
 * `button:disabled` rule, not a separate pale-fill state.
 * @param props - Button label, disabled state, and click handler.
 */
export function OnboardingContinueButton({
  label = 'Continue',
  disabled,
  onClick,
}: OnboardingContinueButtonProps): React.JSX.Element {
  return (
    <PbButton variant="primary" size="lg" fullWidth disabled={disabled} onClick={onClick}>
      {label}
    </PbButton>
  );
}
