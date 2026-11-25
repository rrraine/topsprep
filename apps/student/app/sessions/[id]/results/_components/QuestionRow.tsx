import type { SessionResultItem } from '@topsprep/types';
import { ChevronDownIcon, splitSubQuestionPrompt, toStudentQuestionText } from '@topsprep/ui';
import {
  LIBRARY_QUESTION_TYPE_LABEL,
  PRACTICAL_QUESTION_TYPE_LABEL,
} from '../../../../constants/library.constant';

export interface QuestionRowProps {
  item: SessionResultItem;
  onOpen: () => void;
}

const STATUS_TILE: Record<SessionResultItem['status'], string> = {
  right: 'bg-pb-green-100 text-pb-green-700',
  wrong: 'bg-pb-red-50 text-pb-red-700',
  self: 'bg-pb-surface-3 text-pb-ink',
  unanswered: 'bg-pb-surface-3 text-pb-muted',
};

const POINTS_TONE: Record<SessionResultItem['status'], string> = {
  right: 'text-pb-green-700',
  wrong: 'text-pb-red-700',
  self: 'text-pb-muted',
  unanswered: 'text-pb-muted',
};

/**
 * @description One row of the Results Questions card (Standards §6.18): a status-colored number
 * tile, the domain/type line above the question preview, the points ("Not answered" for a skipped
 * question), and a chevron that opens the review. Missed and skipped rows add the correct answer
 * with the student's own answer on the line below it — plain ink, no color highlights.
 */
export function QuestionRow({ item, onOpen }: QuestionRowProps): React.JSX.Element {
  const showAnswers = item.status === 'wrong' || item.status === 'unanswered';

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full rounded-2xl border border-pb-border p-3 text-left transition-[background,border-color] duration-200 hover:border-pb-ink hover:bg-pb-surface-2"
    >
      <div className="grid grid-cols-[36px_minmax(0,1fr)_auto_14px] items-center gap-3">
        <span
          className={`flex size-9 shrink-0 items-center justify-center rounded-xl text-[12px] font-bold ${STATUS_TILE[item.status]}`}
        >
          {item.index}
        </span>
        <span className="min-w-0">
          <p className="truncate text-[11px] text-pb-muted">
            {item.domain} {item.domainName} ·{' '}
            {item.type === 'diagram' || item.type === 'code'
              ? PRACTICAL_QUESTION_TYPE_LABEL[item.type]
              : LIBRARY_QUESTION_TYPE_LABEL[item.type]}
          </p>
          <p className="truncate text-[13px] font-semibold text-pb-ink">
            {toStudentQuestionText(splitSubQuestionPrompt(item.questionText).stem)}
          </p>
        </span>
        <span className={`text-[12px] font-bold whitespace-nowrap ${POINTS_TONE[item.status]}`}>
          {item.status === 'unanswered' ? 'Not answered' : `${item.points} / ${item.maxPoints} pts`}
        </span>
        <ChevronDownIcon className="size-3.5 -rotate-90 text-pb-faint" />
      </div>

      {showAnswers ? (
        <div className="mt-3 ml-12 flex flex-col gap-1 border-t border-pb-divider pt-3 text-[12px] leading-[1.5] text-pb-ink">
          <p>
            <span className="font-semibold text-pb-green-700">Correct answer</span>{' '}
            {item.correctAnswer}
          </p>
          <p>
            <span className="font-semibold text-pb-ink">Your answer</span> {item.yourAnswer}
          </p>
        </div>
      ) : null}
    </button>
  );
}
