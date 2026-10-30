import { FocusAreaOptionCard } from '../FocusAreaOptionCard';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';
import { PbButton } from '../../pebble/PbButton';

export interface FocusAreaOption {
  id: string;
  /** Short module code shown in the leading badge, e.g. "M1". */
  code: string;
  name: string;
  /** Comma-separated keyword list, rendered as tag chips — see `FocusAreaOptionCard`. */
  description: string;
}

export interface FocusAreaStepProps {
  heading?: React.ReactNode;
  subheading?: string;
  options: FocusAreaOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onCreateRoadmap: () => void;
  ctaLabel?: string;
}

/**
 * @description Reached only via "Skip for Now" on the Starting Point step: lets the student
 * manually multi-select the TOPCIT modules (M1–M4) to prioritize instead of taking the
 * diagnostic pre-test. The closing CTA stays disabled until a selection is made. Purely
 * presentational/controlled — selection state lives in the parent wizard.
 * @param props - Module options, current multi-selection, and event callbacks.
 */
export function FocusAreaStep({
  heading = (
    <>
      What would you like to <OnboardingHighlight>focus</OnboardingHighlight> on?
    </>
  ),
  subheading = 'Pick one or more areas to prioritize.',
  options,
  selectedIds,
  onToggle,
  onCreateRoadmap,
  ctaLabel = 'Create My Roadmap',
}: FocusAreaStepProps): React.JSX.Element {
  const disabled = selectedIds.length === 0;

  return (
    <div className="flex flex-col">
      <OnboardingStepHeader heading={heading} subheading={subheading} />

      <div className="flex flex-col gap-3 pb-7">
        {options.map((option) => (
          <FocusAreaOptionCard
            key={option.id}
            selected={selectedIds.includes(option.id)}
            onClick={() => onToggle(option.id)}
            code={option.code}
            name={option.name}
            description={option.description}
          />
        ))}
      </div>

      <PbButton variant="primary" size="lg" fullWidth disabled={disabled} onClick={onCreateRoadmap}>
        {ctaLabel}
      </PbButton>
    </div>
  );
}
