'use client';

import type { LibraryQuestion, LibrarySubtopic } from '@topsprep/types';
import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDownIcon, ChevronLeftIcon, PbBadge, PbIconButton, PlayIcon } from '@topsprep/ui';
import { LIBRARY_QUESTION_TYPE_LABEL } from '../../constants/library.constant';
import { useLibraryTopicQuestionsPage } from '../../../lib/hooks/use-library-topic-questions-page';
import { LibraryHighlightedText } from './LibraryHighlightedText';

/** Questions shown before the filtered (in-memory) list scrolls — the server-paginated list
 *  below doesn't need this, since each page is already this size. */
const VISIBLE_QUESTION_COUNT = 10;

/** `question.num` is `<topicNum>-<index>` (e.g. "1.1.1-01"); the list only shows the trailing
 *  index since the topic code is redundant inside its own topic's question list. */
function questionIndexLabel(num: string): string {
  const dashIndex = num.lastIndexOf('-');
  return dashIndex === -1 ? num : num.slice(dashIndex + 1);
}

const LAST_RESULT_DOT: Record<LibraryQuestion['lastResult'], { className: string; label: string }> =
  {
    none: { className: 'bg-pb-border-strong', label: 'Not tried' },
    correct: { className: 'bg-pb-green-500', label: 'Correct' },
    wrong: { className: 'bg-pb-red-300', label: 'Wrong' },
  };

export interface SubtopicCardProps {
  subtopic: LibrarySubtopic;
  questions: LibraryQuestion[];
  questionsOpen: boolean;
  /** A search keyword or type filter is active — the caller has already reduced `questions`
   *  in-memory to the matches, and this card shows that reduced list in full (with its own
   *  scroll cap) rather than paging it from the server. */
  filtering: boolean;
  onToggleQuestions: () => void;
  keyword: string;
  onPracticeSubtopic: () => void;
  onStartQuestion: (questionId: string) => void;
}

/**
 * @description One Subtopic card inside an open Section (Standards §6.16): number, name + (when
 * present) a plain-text preview of its description, a "Questions" toggle and an icon-only round
 * Practice button (v4.1 — unlike the Section row's labeled pill, the subtopic level drops the
 * text), and — when expanded — the full description (its parent Subsection's `description`,
 * rendered as Markdown) below a thin divider, then the inline question list below its own
 * divider. While filtering, `questions` (already filtered/counted by the caller) is shown in
 * full; otherwise the list is fetched from the server a page at a time
 * (`useLibraryTopicQuestionsPage`), with a "Showing X of Y" + Previous/Next footer mirroring the
 * Admin Content Bank table's.
 */
export function SubtopicCard({
  subtopic,
  questions,
  questionsOpen,
  filtering,
  onToggleQuestions,
  keyword,
  onPracticeSubtopic,
  onStartQuestion,
}: SubtopicCardProps): React.JSX.Element {
  const filtered = questions.length !== subtopic.questions.length;

  const paged = useLibraryTopicQuestionsPage(questionsOpen && !filtering ? subtopic.id : null);
  const rows = filtering ? questions : (paged.items ?? []);
  const canPaginate = !filtering && paged.totalPages > 1;

  // While filtering, the in-memory match list can still be long — show its first 10 and scroll
  // for the rest. Rows are one or two lines tall, so the cap is measured: the list stops where
  // the 11th question starts. Not needed server-side: each paginated page is already this size.
  const listRef = useRef<HTMLDivElement>(null);
  const [listMaxHeight, setListMaxHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!questionsOpen || !filtering || !list || questions.length <= VISIBLE_QUESTION_COUNT) {
      setListMaxHeight(null);
      return;
    }
    const eleventh = list.children[VISIBLE_QUESTION_COUNT] as HTMLElement | undefined;
    // The list is `relative`, so `offsetTop` is measured from its padding edge; add its 1px top
    // border back in (the height cap is border-box).
    setListMaxHeight(eleventh ? eleventh.offsetTop + list.clientTop : null);
  }, [questionsOpen, filtering, questions]);

  return (
    <div className="ml-12 overflow-hidden rounded-2xl border border-pb-border bg-pb-surface">
      <div
        role="button"
        tabIndex={0}
        aria-expanded={questionsOpen}
        onClick={onToggleQuestions}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onToggleQuestions();
          }
        }}
        className={`flex flex-wrap items-center gap-3 rounded-2xl py-2.5 pl-5 pr-5 transition-colors duration-200 ${questionsOpen ? '' : 'hover:bg-pb-surface-2'}`}
      >
        <span
          className={`min-w-10 text-[12px] font-bold ${questionsOpen ? 'rounded bg-pb-green-100 px-1.5 text-pb-green-700' : 'text-pb-muted'}`}
        >
          {subtopic.num}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-pb-ink">
            <span
              className={questionsOpen ? 'rounded bg-pb-green-100 px-1.5 text-pb-green-700' : ''}
            >
              <LibraryHighlightedText text={subtopic.name} keyword={keyword} />
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-pb-ink">
            {filtered
              ? `${questions.length} of ${subtopic.questions.length} questions`
              : `${subtopic.questions.length} questions`}
            <ChevronDownIcon
              className={`size-3.5 transition-transform duration-200 ${questionsOpen ? 'rotate-180' : ''}`}
            />
          </span>
          <PbIconButton
            variant="round-action-outline"
            size={36}
            aria-label={`Practice ${subtopic.name}`}
            onClick={(event) => {
              event.stopPropagation();
              onPracticeSubtopic();
            }}
            disabled={questions.length === 0}
            title={questions.length === 0 ? 'No matching questions' : undefined}
          >
            <PlayIcon className="size-3.5" />
          </PbIconButton>
        </div>
      </div>

      {questionsOpen ? (
        <>
          <div
            ref={listRef}
            className="relative flex flex-col gap-1 overflow-y-auto border-t border-pb-divider p-1.5"
            style={listMaxHeight === null ? undefined : { maxHeight: listMaxHeight }}
          >
            {!filtering && paged.isLoading ? (
              <p className="px-3 py-3 text-[12px] text-pb-muted">Loading questions…</p>
            ) : rows.length === 0 ? (
              <p className="px-3 py-3 text-[12px] text-pb-muted">No questions here.</p>
            ) : (
              rows.map((question, index) => {
                const dot = LAST_RESULT_DOT[question.lastResult];
                return (
                  <button
                    key={question.id}
                    type="button"
                    onClick={() => onStartQuestion(question.id)}
                    className={`grid grid-cols-[72px_minmax(0,1fr)_200px] items-center gap-3 rounded-xl p-2.5 text-left transition-colors duration-200 ${index % 2 === 1 ? 'bg-pb-surface-2 hover:bg-pb-surface-3' : 'hover:bg-pb-surface-2'}`}
                  >
                    <span className="text-center text-[12px] font-bold tabular-nums text-pb-muted">
                      {questionIndexLabel(question.num)}
                    </span>
                    <span className="line-clamp-2 text-[13px] leading-[1.5] text-pb-ink">
                      <LibraryHighlightedText text={question.text} keyword={keyword} />
                    </span>
                    <span className="flex items-center gap-3 justify-self-end">
                      <PbBadge
                        size="chip"
                        tone="neutral"
                        className={index % 2 === 1 ? 'bg-pb-surface text-pb-ink' : ''}
                      >
                        {LIBRARY_QUESTION_TYPE_LABEL[question.type]}
                      </PbBadge>
                      <span className="flex items-center gap-1.5">
                        <span className={`size-[7px] shrink-0 rounded-full ${dot.className}`} />
                        <span className="text-[11px] text-pb-muted">{dot.label}</span>
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {canPaginate ? (
            <div className="flex items-center justify-between border-t border-pb-divider bg-pb-surface px-3 py-2">
              <p className="text-[11px] text-pb-muted">
                Showing <span className="font-semibold text-pb-ink">{rows.length}</span> out of{' '}
                <span className="font-semibold text-pb-ink">{paged.total}</span> questions
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => paged.goToPage(paged.page - 1)}
                  disabled={paged.isLoading || paged.page <= 1}
                  aria-label="Previous page"
                  className="pb-hit flex items-center gap-1 text-[11px] font-semibold text-pb-ink transition-colors hover:text-pb-green-700 disabled:cursor-not-allowed disabled:text-pb-muted disabled:opacity-50 disabled:hover:text-pb-muted"
                >
                  <ChevronLeftIcon className="size-3" />
                  Previous
                </button>
                <span className="text-[11px] text-pb-muted">
                  Page <span className="font-semibold text-pb-ink">{paged.page}</span> of{' '}
                  <span className="font-semibold text-pb-ink">{paged.totalPages}</span>
                </span>
                <button
                  type="button"
                  onClick={() => paged.goToPage(paged.page + 1)}
                  disabled={paged.isLoading || paged.page >= paged.totalPages}
                  aria-label="Next page"
                  className="pb-hit flex items-center gap-1 text-[11px] font-semibold text-pb-ink transition-colors hover:text-pb-green-700 disabled:cursor-not-allowed disabled:text-pb-muted disabled:opacity-50 disabled:hover:text-pb-muted"
                >
                  Next
                  <ChevronLeftIcon className="size-3 rotate-180" />
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
