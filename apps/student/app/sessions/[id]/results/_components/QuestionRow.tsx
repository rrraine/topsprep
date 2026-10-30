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
 * @description One row of the Results Questions card (Standards §6.18, v4.1 changes): a
 * status-colored number tile, the domain/type line above the question preview, the points (or
 * "Self-check"), and a chevron that opens the read-only view. Wrong rows get a single plain-ink
 * "Your answer · Correct" line underneath — no color highlights and no "Why" (v4.1 dropped both).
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
          <p className="truncate text-[11px] text-pb-muted">
            {item.domain} {item.domainName} · {LIBRARY_QUESTION_TYPE_LABEL[item.type]}
          </p>
          <p className="truncate text-[13px] font-semibold text-pb-ink">{item.questionText}</p>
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
        <p className="mt-3 ml-12 border-t border-pb-divider pt-3 text-[12px] leading-[1.5] text-pb-ink">
          <span className="text-pb-muted">Your answer</span> {item.yourAnswer} ·{' '}
          <span className="text-pb-muted">Correct</span> {item.correctAnswer}
        </p>
      ) : null}
    </button>
  );
}
