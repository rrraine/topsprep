import { FocusAreaOptionCard } from '../FocusAreaOptionCard';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';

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
 * diagnostic pre-test. Shows a running "N areas selected" count once at least one is chosen, and
 * the closing CTA stays disabled until a selection is made. Purely presentational/controlled —
 * selection state lives in the parent wizard.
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
  const selectedCount = selectedIds.length;
  const disabled = selectedCount === 0;

  return (
    <div className="flex flex-col">
      <OnboardingStepHeader heading={heading} subheading={subheading} />

      <div className="flex flex-col gap-3">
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

      <div className="flex flex-col items-center gap-3 pt-4 pb-2">
        {selectedCount > 0 ? (
          <p className="text-xs text-pb-muted">
            {selectedCount} {selectedCount === 1 ? 'area' : 'areas'} selected
          </p>
        ) : null}

        <button
          type="button"
          disabled={disabled}
          onClick={onCreateRoadmap}
          className={`h-11 w-full rounded-full text-sm font-semibold transition-colors duration-150 ${
            disabled
              ? 'cursor-not-allowed bg-pb-green-100 text-pb-faint'
              : 'bg-pb-green-700 text-pb-surface hover:bg-pb-green-800'
          }`}
        >
          {ctaLabel}
        </button>
      </div>
    </div>
  );
}
