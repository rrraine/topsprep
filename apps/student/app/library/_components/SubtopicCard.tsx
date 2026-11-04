'use client';

import type { LibraryQuestion, LibrarySubtopic } from '@topsprep/types';
import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDownIcon, MarkdownText, PbBadge, PbIconButton, PlayIcon } from '@topsprep/ui';
import { LIBRARY_QUESTION_TYPE_LABEL } from '../../constants/library.constant';
import { LibraryHighlightedText } from './LibraryHighlightedText';

/** Questions shown before the list scrolls. */
const VISIBLE_QUESTION_COUNT = 10;

/** A cheap plain-text preview of Markdown source — strips the common inline markers (bold,
 *  italic, code, headings) rather than fully parsing it, since this only ever feeds a
 *  single-line `truncate`d teaser (the full text renders properly through `MarkdownText` once
 *  the card is expanded, below). */
function stripMarkdownForPreview(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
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
 * divider. `questions` is already filtered/counted by the caller (search + type filter); this
 * component only renders what it's given.
 */
export function SubtopicCard({
  subtopic,
  questions,
  questionsOpen,
  onToggleQuestions,
  keyword,
  onPracticeSubtopic,
  onStartQuestion,
}: SubtopicCardProps): React.JSX.Element {
  const filtered = questions.length !== subtopic.questions.length;

  // Long topics show their first 10 questions and scroll for the rest. Rows are one or two lines
  // tall, so the cap is measured: the list stops where the 11th question starts.
  const listRef = useRef<HTMLDivElement>(null);
  const [listMaxHeight, setListMaxHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!questionsOpen || !list || questions.length <= VISIBLE_QUESTION_COUNT) {
      setListMaxHeight(null);
      return;
    }
    const eleventh = list.children[VISIBLE_QUESTION_COUNT] as HTMLElement | undefined;
    // The list is `relative`, so `offsetTop` is measured from its padding edge; add its 1px top
    // border back in (the height cap is border-box).
    setListMaxHeight(eleventh ? eleventh.offsetTop + list.clientTop : null);
  }, [questionsOpen, questions]);

  return (
    <div className="ml-12 rounded-2xl border border-pb-border bg-pb-surface">
      <div className="flex flex-wrap items-center gap-3 p-3 pl-4">
        <span className="min-w-10 text-[12px] font-bold text-pb-muted">{subtopic.num}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-pb-ink">
            <LibraryHighlightedText text={subtopic.name} keyword={keyword} />
          </p>
          {subtopic.desc ? (
            <p className="truncate text-[12px] text-pb-muted">
              {stripMarkdownForPreview(subtopic.desc)}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleQuestions}
            aria-expanded={questionsOpen}
            className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3"
          >
            {filtered
              ? `${questions.length} of ${subtopic.questions.length} questions`
              : `${subtopic.questions.length} questions`}
            <ChevronDownIcon
              className={`size-3.5 transition-transform duration-200 ${questionsOpen ? 'rotate-180' : ''}`}
            />
          </button>
          <PbIconButton
            variant="round"
            size={36}
            aria-label={`Practice ${subtopic.name}`}
            onClick={onPracticeSubtopic}
            disabled={questions.length === 0}
            title={questions.length === 0 ? 'No matching questions' : undefined}
          >
            <PlayIcon className="size-3.5" />
          </PbIconButton>
        </div>
      </div>

      {questionsOpen && subtopic.desc ? (
        <div className="border-t border-pb-divider px-4 py-3">
          <MarkdownText
            text={subtopic.desc}
            className="text-[12px] leading-relaxed text-pb-muted"
          />
        </div>
      ) : null}

      {questionsOpen ? (
        <div
          ref={listRef}
          className="relative flex flex-col gap-1 overflow-y-auto border-t border-pb-divider p-1.5"
          style={listMaxHeight === null ? undefined : { maxHeight: listMaxHeight }}
        >
          {questions.length === 0 ? (
            <p className="px-3 py-3 text-[12px] text-pb-muted">No questions here.</p>
          ) : (
            questions.map((question) => {
              const dot = LAST_RESULT_DOT[question.lastResult];
              return (
                <button
                  key={question.id}
                  type="button"
                  onClick={() => onStartQuestion(question.id)}
                  className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl p-2.5 text-left transition-colors duration-200 hover:bg-pb-surface-2"
                >
                  <span className="text-[12px] font-bold tabular-nums text-pb-muted">
                    {question.num}
                  </span>
                  <span className="line-clamp-2 text-[13px] leading-[1.5] text-pb-ink">
                    <LibraryHighlightedText text={question.text} keyword={keyword} />
                  </span>
                  <span className="flex items-center gap-3 justify-self-end">
                    <PbBadge size="chip" tone="neutral">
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
      ) : null}
    </div>
  );
}
