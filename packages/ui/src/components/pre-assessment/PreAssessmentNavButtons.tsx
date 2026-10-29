import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';
import { ArrowRightIcon } from '../icons/ArrowRightIcon';

export interface PreAssessmentNavButtonsProps {
  canGoPrevious: boolean;
  onPrevious: () => void;
  nextDisabled: boolean;
  onNext: () => void;
  nextLabel?: string;
}

/**
 * @description Bottom navigation row for the quiz: a text-style Previous link (inert on the
 * first question) and a green pill Next button, disabled until the current question has a
 * selected option. The Next label swaps on the final question via `nextLabel`.
 * @param props - Navigation state and handlers for both directions.
 */
export function PreAssessmentNavButtons({
  canGoPrevious,
  onPrevious,
  nextDisabled,
  onNext,
  nextLabel = 'Next',
}: PreAssessmentNavButtonsProps): React.JSX.Element {
  return (
    <div className="flex items-center justify-between pt-5">
      <button
        type="button"
        onClick={onPrevious}
        disabled={!canGoPrevious}
        className={`flex items-center gap-1 text-sm transition-colors ${
          canGoPrevious ? 'text-pb-muted hover:text-pb-ink' : 'cursor-not-allowed text-pb-disabled'
        }`}
      >
        <ChevronLeftIcon className="size-4" />
        Previous
      </button>

      <button
        type="button"
        onClick={onNext}
        disabled={nextDisabled}
        className={`flex h-10 items-center gap-1.5 rounded-full px-5 text-sm font-semibold transition-colors duration-150 ${
          nextDisabled
            ? 'cursor-not-allowed bg-pb-green-100 text-pb-faint'
            : 'bg-pb-green-700 text-pb-surface hover:bg-pb-green-800'
        }`}
      >
        {nextLabel}
        <ArrowRightIcon className="size-4" />
      </button>
    </div>
  );
}
