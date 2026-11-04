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
    <div className="border-b border-pb-divider py-3.5 last:border-b-0">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          className="grid min-w-0 flex-1 grid-cols-[36px_minmax(0,1fr)_16px] items-center gap-3 text-left"
        >
          <span className="text-[12px] font-bold text-pb-muted">{section.num}</span>
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="flex flex-wrap items-baseline gap-2">
              <span className="text-[15px] font-bold text-pb-ink">
                <LibraryHighlightedText text={section.name} keyword={keyword} />
              </span>
              <span className="text-[12px] text-pb-muted">
                {filtering
                  ? `${matchCount} of ${totalQuestions} questions`
                  : `${totalQuestions} questions`}{' '}
                · {section.subtopics.length} subtopics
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
        <ExpandableDescription text={section.desc} className="mt-3 ml-12 max-w-[760px]" />
      ) : null}

      {open ? (
        <div className="mt-3 flex flex-col gap-2">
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
