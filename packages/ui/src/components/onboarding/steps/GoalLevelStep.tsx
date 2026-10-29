import { StarIcon } from '../../icons/StarIcon';
import { OnboardingContinueButton } from '../OnboardingContinueButton';
import { OnboardingOptionCard } from '../OnboardingOptionCard';
import { OnboardingStepHeader } from '../OnboardingStepHeader';

export interface GoalLevelOption {
  id: string;
  level: number;
  name: string;
  pointsRange: string;
  description: string;
  /** Small pill next to the name, e.g. "Common goal" for Level 3. */
  tag?: string;
}

export interface GoalLevelStepProps {
  heading?: string;
  subheading?: string;
  options: GoalLevelOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onContinue: () => void;
}

/**
 * @description Onboarding step 2: pick the TOPCIT level the student is aiming for, which seeds
 * the initial Study Roadmap target. Purely presentational and controlled by the parent wizard.
 * @param props - Level options, current selection, and event callbacks.
 */
export function GoalLevelStep({
  heading = 'What level are you aiming for?',
  subheading = 'Choose the TOPCIT level you want to achieve.',
  options,
  selectedId,
  onSelect,
  onContinue,
}: GoalLevelStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col">
      <OnboardingStepHeader
        icon={<StarIcon className="size-6" />}
        heading={heading}
        subheading={subheading}
      />

      <div className="flex flex-col gap-3">
        {options.map((option) => {
          const selected = selectedId === option.id;
          return (
            <OnboardingOptionCard
              key={option.id}
              selected={selected}
              onClick={() => onSelect(option.id)}
              title={option.name}
              tag={option.tag}
              subtitleLines={[option.pointsRange, option.description]}
              leading={
                <span
                  className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-base font-bold transition-colors duration-150 ${
                    selected ? 'bg-pb-green-700 text-pb-surface' : 'bg-pb-surface-3 text-pb-ink'
                  }`}
                >
                  {option.level}
                </span>
              }
            />
          );
        })}
      </div>

      <div className="pt-6" />

      <OnboardingContinueButton disabled={selectedId === null} onClick={onContinue} />
    </div>
  );
}
