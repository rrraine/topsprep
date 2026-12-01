import type { SessionResultItem } from '@topsprep/types';
import { ChevronDownIcon, splitSubQuestionPrompt, toStudentQuestionText } from '@topsprep/ui';
import {
  LIBRARY_QUESTION_TYPE_LABEL,
  PRACTICAL_QUESTION_TYPE_LABEL,
} from '../../../../constants/library.constant';

export interface QuestionRowProps {
  item: SessionResultItem;
  onOpen: () => void;
  /** The number tile's text; defaults to the row's index (Simulation Exam: "19.2" for a part). */
  tileLabel?: string;
  /** Shown before the domain/type line, e.g. "Subquestion 2". */
  partLabel?: string;
  /** Always show the correct/model answer under the row, not only for a miss (a Simulation Exam
   *  part, so each part of a number carries its own key). */
  alwaysShowAnswers?: boolean;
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
export function QuestionRow({
  item,
  onOpen,
  tileLabel,
  partLabel,
  alwaysShowAnswers = false,
}: QuestionRowProps): React.JSX.Element {
  const showAnswers = alwaysShowAnswers || item.status === 'wrong' || item.status === 'unanswered';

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
          {tileLabel ?? item.index}
        </span>
        <span className="min-w-0">
          <p className="truncate text-[11px] text-pb-muted">
            {partLabel ? <span className="font-semibold text-pb-ink">{partLabel} · </span> : null}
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
            {item.correctAnswer.trim()
              ? item.correctAnswer
              : item.type === 'diagram'
                ? 'Open the question to see the model diagram.'
                : 'Open the question to see the model answer.'}
          </p>
          <p>
            <span className="font-semibold text-pb-ink">Your answer</span> {item.yourAnswer}
          </p>
        </div>
      ) : null}
    </button>
  );
}
