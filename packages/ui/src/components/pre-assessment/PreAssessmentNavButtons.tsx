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
 * first question) and a gold pill Next button, disabled until the current question has a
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
          canGoPrevious ? 'text-[#6a7282] hover:text-navy' : 'cursor-not-allowed text-[#d1d5dc]'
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
            ? 'cursor-not-allowed bg-gold/40 text-[#101828]/40'
            : 'bg-gold text-[#101828] hover:bg-gold/90'
        }`}
      >
        {nextLabel}
        <ArrowRightIcon className="size-4" />
      </button>
    </div>
  );
}
