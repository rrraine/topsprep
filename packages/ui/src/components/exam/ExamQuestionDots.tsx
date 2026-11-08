'use client';

export interface ExamQuestionDotsProps {
  total: number;
  currentIndex: number;
  /** Indices with a saved answer. */
  answered: ReadonlySet<number>;
  /** Indices flagged for review. */
  flagged: ReadonlySet<number>;
  onJumpTo: (index: number) => void;
}

/**
 * @description The exam footer's question indicator — the same dot row that used to sit between
 * Previous and Next: the current question is a wide pill, every other question a small dot. Fill
 * says whether it's answered (grey = not yet, light mint = answered); a red outline marks a
 * flagged question, on top of whichever fill applies. Each dot jumps to its question.
 * @param props - Question count, current position, answered/flagged sets, and the jump handler.
 */
export function ExamQuestionDots({
  total,
  currentIndex,
  answered,
  flagged,
  onJumpTo,
}: ExamQuestionDotsProps): React.JSX.Element {
  return (
    <div
      role="group"
      aria-label="Questions"
      className="flex flex-wrap items-center justify-center gap-1.5"
    >
      {Array.from({ length: total }, (_, index) => {
        const current = index === currentIndex;
        const isAnswered = answered.has(index);
        const isFlagged = flagged.has(index);
        const fill = current
          ? 'bg-pb-track-current'
          : isAnswered
            ? 'bg-pb-track-answered-dot'
            : 'bg-pb-border-strong';
        return (
          <button
            key={index}
            type="button"
            onClick={() => onJumpTo(index)}
            aria-current={current ? 'step' : undefined}
            aria-label={`Question ${index + 1}${isAnswered ? ', answered' : ', not answered'}${
              isFlagged ? ', flagged' : ''
            }`}
            className={`h-2.5 rounded-full transition-all duration-200 motion-reduce:transition-none ${
              current ? 'w-6' : 'w-2.5'
            } ${fill} ${isFlagged ? 'ring-1 ring-pb-red-600' : ''}`}
          />
        );
      })}
    </div>
  );
}
