import { OnboardingContinueButton } from '../OnboardingContinueButton';
import { OnboardingOptionCard } from '../OnboardingOptionCard';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';

export interface GoalLevelOption {
  id: string;
  level: number;
  name: string;
  pointsRange: string;
  description: string;
  /** Shown as a trailing status pill, next to the radio — e.g. "Common goal" for Level 3
   * (`screenshots/04-onboarding-2-target-level.jpg`). */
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
 * @description Onboarding step 2: pick the TOPCIT level the student is aiming for, which seeds
 * the initial Study Roadmap target. Purely presentational and controlled by the parent wizard.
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
    <div className="flex flex-col">
      <OnboardingStepHeader heading={heading} subheading={subheading} />

      <div className="flex flex-col gap-3 pb-9">
        {options.map((option) => {
          const selected = selectedId === option.id;
          return (
            <OnboardingOptionCard
              key={option.id}
              selected={selected}
              onClick={() => onSelect(option.id)}
              title={option.name}
              subtitleLines={[option.description]}
              trailingStatus={option.tag ? { label: option.tag, tone: 'success' } : undefined}
              leading={
                <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border border-pb-border bg-pb-surface text-center">
                  <span className="text-[10px] leading-none font-semibold tracking-wide text-pb-green-700 uppercase">
                    LVL
                  </span>
                  <span className="mt-[3px] text-[17px] leading-none font-bold text-pb-ink">
                    {option.level}
                  </span>
                </span>
              }
            />
          );
        })}
      </div>

      <OnboardingContinueButton disabled={selectedId === null} onClick={onContinue} />
    </div>
  );
}
