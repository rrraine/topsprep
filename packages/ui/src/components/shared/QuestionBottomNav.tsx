import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';

export interface QuestionBottomNavProps {
  readonly currentIndex: number;
  readonly totalQuestions: number;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

/**
 * @description Previous/Next footer (Figma 520:3573 and equivalents across Mock Exam and
 * Practice/Zen) with a dot-style page indicator between them. Previous disables on the first
 * question; Next disables on the last, since there's nothing further to advance to (Mock Exam's
 * Submit Exam and Practice/Zen's own session-end both live elsewhere, in the sidebar).
 */
export function QuestionBottomNav({
  currentIndex,
  totalQuestions,
  onPrevious,
  onNext,
}: QuestionBottomNavProps): React.JSX.Element {
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === totalQuestions - 1;

  return (
    <div className="flex w-full shrink-0 items-center justify-between gap-3 py-4">
      <button
        type="button"
        onClick={onPrevious}
        disabled={isFirst}
        className={`group flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors duration-150 active:scale-95 disabled:pointer-events-none ${
          isFirst
            ? 'border-pb-border text-pb-disabled'
            : 'border-pb-border text-pb-muted hover:bg-pb-surface-2'
        }`}
      >
        <ChevronLeftIcon className="size-3.5 transition-transform duration-150 group-hover:-translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
        Previous
      </button>

      <div className="flex items-center gap-1.5">
        {Array.from({ length: totalQuestions }, (_, index) => (
          <span
            key={index}
            className={`h-2 rounded-full transition-all duration-200 motion-reduce:transition-none ${
              index === currentIndex ? 'w-5 bg-pb-track-current' : 'w-2 bg-pb-border-strong'
            }`}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={onNext}
        disabled={isLast}
        className={`group flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors duration-150 active:scale-95 disabled:pointer-events-none ${
          isLast
            ? 'bg-pb-track-fill text-pb-faint'
            : 'bg-pb-action text-pb-surface hover:bg-pb-action-hover'
        }`}
      >
        Next
        <ArrowRightIcon className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
      </button>
    </div>
  );
}
