'use client';

import type { LibrarySection } from '@topsprep/types';
import { ChevronDownIcon, PbButton, PbMasteryBar, PlayIcon } from '@topsprep/ui';
import type { LibraryTypeFilter } from '../../../lib/library-filter';
import {
  matchingQuestionsInSection,
  matchingQuestionsInSubtopic,
} from '../../../lib/library-filter';
import { ExpandableDescription } from './ExpandableDescription';
import { LibraryHighlightedText } from './LibraryHighlightedText';
import { SubtopicCard } from './SubtopicCard';

export interface SectionRowProps {
  section: LibrarySection;
  /** Zebra-stripes the row's shade against its neighbors (odd-indexed sections in the list). */
  alternate: boolean;
  open: boolean;
  onToggleOpen: () => void;
  keyword: string;
  typeFilter: LibraryTypeFilter;
  openSubtopicIds: Set<string>;
  onToggleSubtopic: (subtopicId: string) => void;
  onPracticeSection: (sectionId: string) => void;
  onPracticeSubtopic: (sectionId: string, subtopicId: string) => void;
  onStartQuestion: (questionId: string) => void;
}

/**
 * @description One Section row (Standards §6.16): number/name/progress-bar toggle on the left and
 * an ink "Practice" button on the right, expanding into its Subtopic cards. The filtering is
 * resolved here (not passed pre-filtered), since a Section needs both its own total count and
 * its filtered count side by side ("6 of 24 questions · 2 subtopics").
 */
export function SectionRow({
  section,
  alternate,
  open,
  onToggleOpen,
  keyword,
  typeFilter,
  openSubtopicIds,
  onToggleSubtopic,
  onPracticeSection,
  onPracticeSubtopic,
  onStartQuestion,
}: SectionRowProps): React.JSX.Element {
  const totalQuestions = section.subtopics.reduce(
    (sum, subtopic) => sum + subtopic.questions.length,
    0,
  );
  const filtering = keyword.trim().length > 0 || typeFilter !== 'all';
  const matchCount = filtering
    ? matchingQuestionsInSection(section, keyword, typeFilter).length
    : totalQuestions;

  return (
    <div
      className={`-mx-8 border-b border-pb-divider px-8 py-3.5 transition-colors duration-200 last:border-b-0 ${open ? '' : alternate ? 'hover:bg-pb-surface-3' : 'hover:bg-pb-surface-2'} ${alternate ? 'bg-pb-surface-2' : ''}`}
    >
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          className="-m-2 grid min-w-0 flex-1 grid-cols-[48px_minmax(0,1fr)_16px] items-center gap-x-8 gap-y-3 rounded-2xl p-2 text-left"
        >
          <span className="flex size-12 shrink-0 items-center justify-center justify-self-start rounded-xl border border-pb-border-strong bg-pb-surface text-[12px] font-bold text-pb-ink">
            {section.num}
          </span>
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="flex flex-wrap items-baseline gap-2">
              <span
                className={`text-[15px] font-bold ${open ? 'rounded bg-pb-green-100 px-1.5 text-pb-green-700' : 'text-pb-ink'}`}
              >
                <LibraryHighlightedText text={section.name} keyword={keyword} />
              </span>
              <span className="text-[12px] text-pb-muted">
                {filtering
                  ? `${matchCount} of ${totalQuestions} questions`
                  : `${totalQuestions} questions`}{' '}
                · {section.subtopics.length} topics
              </span>
            </span>
            {/* `pct` is the share of this section's questions answered. */}
            <span className="flex items-center gap-2">
              <PbMasteryBar pct={section.pct} maxWidthPx={320} />
              <span className="min-w-8 text-[12px] font-bold text-pb-ink">
                {section.pct === null ? '—' : `${section.pct}%`}
              </span>
            </span>
          </span>
          <ChevronDownIcon
            className={`size-3.5 shrink-0 text-pb-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>

        <PbButton
          variant="primary"
          size="sm"
          onClick={() => onPracticeSection(section.id)}
          disabled={matchCount === 0}
          iconLeft={<PlayIcon className="size-3.5" />}
          title={matchCount === 0 ? 'No matching questions' : undefined}
        >
          {filtering ? `Practice ${matchCount}` : 'Practice'}
        </PbButton>
      </div>

      {open && section.desc ? (
        <>
          <div className="mt-3 ml-12 h-[2px] bg-pb-divider" />
          <ExpandableDescription text={section.desc} className="ml-12 py-3" />
        </>
      ) : null}

      {open ? (
        <div className="mt-3 mb-5 flex flex-col gap-2">
          {section.subtopics.map((subtopic) => (
            <SubtopicCard
              key={subtopic.id}
              subtopic={subtopic}
              questions={
                filtering
                  ? matchingQuestionsInSubtopic(section, subtopic, keyword, typeFilter)
                  : subtopic.questions
              }
              questionsOpen={openSubtopicIds.has(subtopic.id)}
              onToggleQuestions={() => onToggleSubtopic(subtopic.id)}
              keyword={keyword}
              onPracticeSubtopic={() => onPracticeSubtopic(section.id, subtopic.id)}
              onStartQuestion={onStartQuestion}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
