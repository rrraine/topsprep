import type { SessionResultItem } from '@topsprep/types';
import { ChevronDownIcon } from '@topsprep/ui';
import { LIBRARY_QUESTION_TYPE_LABEL } from '../../../../constants/library.constant';

export interface QuestionRowProps {
  item: SessionResultItem;
  onOpen: () => void;
}

const STATUS_TILE: Record<SessionResultItem['status'], string> = {
  right: 'bg-pb-green-100 text-pb-green-700',
  wrong: 'bg-pb-red-50 text-pb-red-700',
  self: 'bg-pb-surface-3 text-pb-ink',
};

/**
 * @description One row of the Results Questions card (Standards §6.18): a status-colored number
 * tile, the question preview with its domain/type line, the points (or "Self-check"), and a
 * chevron that opens the read-only view. Wrong rows get the your-answer/correct/why detail block
 * underneath.
 */
export function QuestionRow({ item, onOpen }: QuestionRowProps): React.JSX.Element {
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
          <p className="truncate text-[13px] font-semibold text-pb-ink">{item.questionText}</p>
          <p className="truncate text-[11px] text-pb-muted">
            {item.domain} {item.domainName} · {LIBRARY_QUESTION_TYPE_LABEL[item.type]}
          </p>
        </span>
        <span
          className={`text-[12px] font-bold ${
            item.status === 'right'
              ? 'text-pb-green-700'
              : item.status === 'wrong'
                ? 'text-pb-red-700'
                : 'text-pb-muted'
          }`}
        >
          {item.status === 'self' ? 'Self-check' : `${item.points} / ${item.maxPoints} pts`}
        </span>
        <ChevronDownIcon className="size-3.5 -rotate-90 text-pb-faint" />
      </div>

      {item.status === 'wrong' ? (
        <div className="mt-3 ml-12 grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2 border-t border-pb-divider pt-3 text-[12px] leading-[1.5]">
          <span className="font-semibold text-pb-red-700">Your answer</span>
          <span className="text-pb-ink">{item.yourAnswer}</span>
          <span className="font-semibold text-pb-green-700">Correct</span>
          <span className="text-pb-ink">{item.correctAnswer}</span>
          <span className="font-semibold text-pb-ink">Why</span>
          <span className="text-pb-ink">{item.why}</span>
        </div>
      ) : null}
    </button>
  );
}
