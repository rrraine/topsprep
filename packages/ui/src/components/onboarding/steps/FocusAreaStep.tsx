import { ListIcon } from '../../icons/ListIcon';
import { FocusAreaOptionCard, type FocusAreaColor } from '../FocusAreaOptionCard';
import { OnboardingStepHeader } from '../OnboardingStepHeader';

export interface FocusAreaOption {
  id: string;
  /** Short module code shown in the leading badge, e.g. "M1". */
  code: string;
  name: string;
  description: string;
  color: FocusAreaColor;
}

export interface FocusAreaStepProps {
  heading?: string;
  subheading?: string;
  options: FocusAreaOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onCreateRoadmap: () => void;
  isCompleting?: boolean;
  ctaLabel?: string;
}

/**
 * @description Reached only via "Skip for Now" on the Starting Point step: lets the student
 * manually multi-select the TOPCIT modules (M1–M4) to prioritize instead of taking the
 * diagnostic pre-test. Shows a running "N areas selected" count once at least one is chosen, and
 * the closing CTA stays disabled until a selection is made. Purely presentational/controlled —
 * selection state lives in the parent wizard.
 * @param props - Module options, current multi-selection, and event callbacks.
 */
export function FocusAreaStep({
  heading = 'What would you like to focus on?',
  subheading = "Choose the TOPCIT areas you'd like to prioritize for now. You can take the pre-test later to make your roadmap more personalized.",
  options,
  selectedIds,
  onToggle,
  onCreateRoadmap,
  isCompleting = false,
  ctaLabel = 'Create My Roadmap',
}: FocusAreaStepProps): React.JSX.Element {
  const selectedCount = selectedIds.length;
  const disabled = selectedCount === 0 || isCompleting;

  return (
    <div className="flex flex-col">
      <OnboardingStepHeader
        icon={<ListIcon className="size-6" />}
        heading={heading}
        subheading={subheading}
      />

      <div className="flex flex-col gap-3">
        {options.map((option) => (
          <FocusAreaOptionCard
            key={option.id}
            selected={selectedIds.includes(option.id)}
            onClick={() => onToggle(option.id)}
            code={option.code}
            color={option.color}
            name={option.name}
            description={option.description}
          />
        ))}
      </div>

      <div className="flex flex-col items-center gap-3 pt-4 pb-2">
        {selectedCount > 0 ? (
          <p className="text-xs text-[#6a7282]">
            {selectedCount} {selectedCount === 1 ? 'area' : 'areas'} selected
          </p>
        ) : null}

        <button
          type="button"
          disabled={disabled}
          onClick={onCreateRoadmap}
          className={`h-11 w-full rounded-full text-sm font-semibold transition-colors duration-150 ${
            disabled
              ? 'cursor-not-allowed bg-gold/40 text-[#101828]/40'
              : 'bg-gold text-[#101828] hover:bg-gold/90'
          }`}
        >
          {isCompleting ? 'Saving…' : ctaLabel}
        </button>
      </div>
    </div>
  );
}
