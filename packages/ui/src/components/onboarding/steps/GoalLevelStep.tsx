import { OnboardingContinueButton } from '../OnboardingContinueButton';
import { OnboardingOptionCard, OnboardingOptionTile } from '../OnboardingOptionCard';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';

export interface GoalLevelOption {
  id: string;
  level: number;
  name: string;
  pointsRange: string;
  description: string;
  /** Trailing chip, e.g. "Common goal" for Level 3. */
  tag?: string;
}

export interface GoalLevelStepProps {
  heading?: React.ReactNode;
  subheading?: string;
  options: GoalLevelOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onContinue: () => void;
}

/**
 * @description Onboarding step 2 (prototype `obIs2`): pick the TOPCIT level the student is aiming
 * for, which seeds the initial Study Roadmap target. Purely presentational and controlled by the
 * parent wizard.
 * @param props - Level options, current selection, and event callbacks.
 */
export function GoalLevelStep({
  heading = (
    <>
      What <OnboardingHighlight>level</OnboardingHighlight> are you aiming for?
    </>
  ),
  subheading = 'You can change this any time.',
  options,
  selectedId,
  onSelect,
  onContinue,
}: GoalLevelStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-9">
      <div className="flex flex-col gap-7">
        <OnboardingStepHeader heading={heading} subheading={subheading} />

        <div className="flex flex-col gap-2.5">
          {options.map((option) => (
            <OnboardingOptionCard
              key={option.id}
              selected={selectedId === option.id}
              onClick={() => onSelect(option.id)}
              title={option.name}
              description={option.description}
              chip={option.tag ? { label: option.tag, tone: 'success' } : undefined}
              leading={<OnboardingOptionTile eyebrow="LVL" value={String(option.level)} />}
            />
          ))}
        </div>
      </div>

      <OnboardingContinueButton disabled={selectedId === null} onClick={onContinue} />
    </div>
  );
}
