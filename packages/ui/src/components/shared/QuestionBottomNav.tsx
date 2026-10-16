import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';

const MAX_VISIBLE_DOTS = 11;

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
  const visibleDotCount = Math.min(totalQuestions, MAX_VISIBLE_DOTS);
  const firstVisibleIndex = Math.max(
    0,
    Math.min(currentIndex - Math.floor(MAX_VISIBLE_DOTS / 2), totalQuestions - visibleDotCount),
  );
  const lastVisibleIndex = firstVisibleIndex + visibleDotCount - 1;

  return (
    <div className="flex w-full min-w-0 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-4">
      <button
        type="button"
        onClick={onPrevious}
        disabled={isFirst}
        className={`group flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors duration-150 active:scale-95 disabled:pointer-events-none ${
          isFirst
            ? 'border-[#f3f4f6] text-[#d1d5dc]'
            : 'border-[#e5e7eb] text-[#4a5565] hover:bg-[#f9fafb]'
        }`}
      >
        <ChevronLeftIcon className="size-3.5 transition-transform duration-150 group-hover:-translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
        Previous
      </button>

      <div
        role="img"
        aria-label={`Question ${currentIndex + 1} of ${totalQuestions}`}
        className="order-3 flex w-full min-w-0 items-center justify-center gap-1.5 overflow-hidden sm:order-none sm:w-auto sm:flex-1"
      >
        {firstVisibleIndex > 0 ? (
          <span aria-hidden="true" className="text-xs text-[#99a1af]">
            …
          </span>
        ) : null}
        {Array.from({ length: visibleDotCount }, (_, offset) => {
          const index = firstVisibleIndex + offset;
          return (
            <span
              key={index}
              aria-hidden="true"
              className={`h-2 rounded-full transition-all duration-200 motion-reduce:transition-none ${
                index === currentIndex ? 'w-5 bg-gold' : 'w-2 bg-[#e5e7eb]'
              }`}
            />
          );
        })}
        {lastVisibleIndex < totalQuestions - 1 ? (
          <span aria-hidden="true" className="text-xs text-[#99a1af]">
            …
          </span>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onNext}
        disabled={isLast}
        className={`group flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors duration-150 active:scale-95 disabled:pointer-events-none ${
          isLast ? 'bg-gold/40 text-white/70' : 'bg-gold text-navy hover:bg-gold/90'
        }`}
      >
        Next
        <ArrowRightIcon className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0" />
      </button>
    </div>
  );
}
