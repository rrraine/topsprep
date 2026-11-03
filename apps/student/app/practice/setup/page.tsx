'use client';

import type { LibraryQuestionType, LibrarySection, LibrarySubtopic } from '@topsprep/types';
import {
  CheckIcon,
  PbButton,
  PbChoiceGridCell,
  PbChoiceChip,
  PbIconButton,
  PbRadioCard,
  PebbleStudentShell,
  PlayIcon,
} from '@topsprep/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import {
  LIBRARY_QUESTION_TYPE_LABEL,
  LIBRARY_TYPE_FILTER_OPTIONS,
} from '../../constants/library.constant';
import { useLibraryOverview } from '../../../lib/hooks/use-library-overview';
import { useStudentShellProps } from '../../../lib/hooks/use-student-shell';
import { writePendingTargetedConfig } from '../../../lib/targeted-practice-config';

const QUESTION_TYPES: LibraryQuestionType[] = LIBRARY_TYPE_FILTER_OPTIONS.slice(1).map(
  (option) => option.value as LibraryQuestionType,
);
/** How many choice chips show before the "Show more" button — a Section can hold dozens of
 *  subtopics, so the rest stay collapsed (all of them are still selected). */
const COLLAPSED_CHIP_COUNT = 8;
const COUNT_OPTIONS = [5, 10, 20, 50] as const;
const TIME_LIMIT_OPTIONS = [5, 10, 20, 30, 60] as const;
type TimeLimitMinutes = 0 | (typeof TIME_LIMIT_OPTIONS)[number];
type CheckMode = 'each' | 'end';

/** Compact sizes for this page's choice controls, so the whole setup fits without scrolling on a
 *  laptop screen (the shared defaults are 44–48px tall). */
const CHIP_CLASS = 'h-9! px-3.5! text-[12px]!';
const CELL_CLASS = 'h-10! text-[13px]!';
const RADIO_CARD_CLASS = 'py-3!';

/** One choice chip: a single subtopic (Section/Subtopic Practice) or a whole Section's worth of
 *  subtopics (Domain Practice, which lists topics only, never their subtopics). */
interface SetupGroup {
  id: string;
  num: string;
  name: string;
  subtopics: LibrarySubtopic[];
}

function questionCountForTypes(group: SetupGroup, types: LibraryQuestionType[]): number {
  const questions = group.subtopics.flatMap((subtopic) => subtopic.questions);
  if (types.length === 0) return questions.length;
  return questions.filter((question) => types.includes(question.type)).length;
}

/**
 * @description Practice setup (Standards §6.17). Reached from the Library's Practice buttons via
 * `?domain=&section=&subtopics=&type=` — without `section` it is Domain Practice: every Section
 * of the domain is listed (and pre-selected) as one chip each, with no subtopics shown. See `handlePracticeSection`/`handlePracticeSubtopic` in
 * `app/library/page.tsx`. Builds a `PracticeConfig` the same way the handoff describes; "Start
 * practice" hands it to `/practice/targeted` (via `writePendingTargetedConfig`), which starts the
 * real TARGETED session on `AdaptivePracticeHost` — `timeLimitMin` (the countdown bar) and
 * `check === 'end'` (withholding feedback until the results review) are both honored there.
 */
function PracticeSetupContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shellProps = useStudentShellProps('library');
  const { data } = useLibraryOverview();

  const domainCode = searchParams.get('domain') ?? '';
  const sectionId = searchParams.get('section') ?? '';
  const initialSubtopicIds = (searchParams.get('subtopics') ?? '').split(',').filter(Boolean);
  const initialType = searchParams.get('type');

  const domain = data.domains.find((candidate) => candidate.code === domainCode);
  const section: LibrarySection | undefined = domain?.sections.find(
    (candidate) => candidate.id === sectionId,
  );

  // Domain Practice (no `section`): one chip per Section. Otherwise one chip per subtopic.
  const groups: SetupGroup[] = !domain
    ? []
    : sectionId
      ? (section?.subtopics ?? []).map((subtopic) => ({
          id: subtopic.id,
          num: subtopic.num,
          name: subtopic.name,
          subtopics: [subtopic],
        }))
      : domain.sections.map((candidate) => ({
          id: candidate.id,
          num: candidate.num,
          name: candidate.name,
          subtopics: candidate.subtopics,
        }));
  const groupNoun = sectionId ? 'subtopics' : 'topics';

  // Everything starts selected unless the link names specific subtopics (Subtopic Practice).
  const [selectedGroupIds, setSelectedGroupIds] = useState<Set<string>>(
    () =>
      new Set(
        initialSubtopicIds.length > 0 && sectionId
          ? initialSubtopicIds
          : groups.map((group) => group.id),
      ),
  );
  const [showAllGroups, setShowAllGroups] = useState(false);
  const [selectedTypes, setSelectedTypes] = useState<LibraryQuestionType[]>(
    initialType &&
      initialType !== 'all' &&
      QUESTION_TYPES.includes(initialType as LibraryQuestionType)
      ? [initialType as LibraryQuestionType]
      : [],
  );
  const [lastSubtopicAlert, setLastSubtopicAlert] = useState(false);
  const [count, setCount] = useState<number | 'all'>(10);
  const [timeLimitMin, setTimeLimitMin] = useState<TimeLimitMinutes>(0);
  const [check, setCheck] = useState<CheckMode>('each');

  if (!domain || (sectionId && !section)) {
    return (
      <PebbleStudentShell {...shellProps}>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[15px] font-bold text-pb-ink">
            This practice setup link isn&apos;t valid anymore.
          </p>
          <PbButton variant="secondary" onClick={() => router.push('/library')}>
            Back to Library
          </PbButton>
        </div>
      </PebbleStudentShell>
    );
  }

  const selectedSubtopics = groups
    .filter((group) => selectedGroupIds.has(group.id))
    .flatMap((group) => group.subtopics);
  const selectedGroupCount = groups.filter((group) => selectedGroupIds.has(group.id)).length;
  const allInitiallySelected = initialSubtopicIds.length === 0 || !sectionId;
  const visibleGroups =
    showAllGroups || groups.length <= COLLAPSED_CHIP_COUNT
      ? groups
      : groups.filter(
          (group, index) =>
            index < COLLAPSED_CHIP_COUNT ||
            (!allInitiallySelected && initialSubtopicIds.includes(group.id)),
        );
  const pool = selectedSubtopics.flatMap((subtopic) =>
    selectedTypes.length === 0
      ? subtopic.questions
      : subtopic.questions.filter((question) => selectedTypes.includes(question.type)),
  );

  const availableTypesInSelection = new Set(
    selectedSubtopics.flatMap((subtopic) => subtopic.questions.map((question) => question.type)),
  );

  const effectiveCount = count === 'all' || count > pool.length ? pool.length : count;
  const checkLabel = check === 'each' ? 'Check after each' : 'Check at the end';
  const timeLabel = timeLimitMin === 0 ? 'No limit' : `${timeLimitMin} min`;

  function toggleGroup(groupId: string): void {
    setLastSubtopicAlert(false);
    setSelectedGroupIds((prev) => {
      if (prev.has(groupId)) {
        if (prev.size === 1) {
          setLastSubtopicAlert(true);
          return prev;
        }
        const next = new Set(prev);
        next.delete(groupId);
        return next;
      }
      return new Set(prev).add(groupId);
    });
  }

  function toggleType(type: LibraryQuestionType): void {
    setSelectedTypes((prev) => {
      const next = prev.includes(type)
        ? prev.filter((candidate) => candidate !== type)
        : [...prev, type];
      // README: picking all four, or clearing the last one, both mean "All types".
      if (next.length === 0 || next.length === QUESTION_TYPES.length) return [];
      return next;
    });
  }

  function handleStartPractice(): void {
    if (pool.length === 0 || !domain) return;
    writePendingTargetedConfig({
      domain: domain.code,
      subtopicIds: selectedSubtopics.map((subtopic) => subtopic.id),
      types: selectedTypes,
      count: effectiveCount,
      timeLimitMin,
      check,
    });
    router.push('/practice/targeted');
  }

  return (
    <PebbleStudentShell {...shellProps}>
      <div className="mx-auto flex max-w-[880px] flex-col gap-4 pb-24">
        <div className="flex items-start gap-3">
          <PbIconButton aria-label="Back to Library" onClick={() => router.back()}>
            <svg viewBox="0 0 24 24" className="size-3.5">
              <path
                d="M15 5l-7 7 7 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </PbIconButton>
          <div className="pt-1.5">
            <h1 className="text-[24px] font-bold tracking-[-0.02em] text-pb-ink">Practice setup</h1>
            <p className="ml-12 mt-0.5 text-[13px] text-pb-muted">
              {domain.name} · {section ? section.name : 'All topics'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-[18px] rounded-[22px] border border-pb-border bg-pb-surface p-5">
          <section>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[14px] font-bold text-pb-ink">
                {section ? 'Subtopics' : 'Topics'}
              </h2>
              <span className="text-[12px] text-pb-muted">
                {selectedGroupCount} {groupNoun} · {pool.length} questions
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {visibleGroups.map((group) => {
                const selected = selectedGroupIds.has(group.id);
                return (
                  <PbChoiceChip
                    className={CHIP_CLASS}
                    key={group.id}
                    selected={selected}
                    onClick={() => toggleGroup(group.id)}
                  >
                    {selected ? <CheckIcon className="size-3.5" /> : null}
                    {group.num} {group.name} · {questionCountForTypes(group, selectedTypes)}
                  </PbChoiceChip>
                );
              })}
              {groups.length > COLLAPSED_CHIP_COUNT ? (
                <PbChoiceChip
                  className={CHIP_CLASS}
                  selected={false}
                  onClick={() => setShowAllGroups((prev) => !prev)}
                >
                  {showAllGroups
                    ? 'Show less'
                    : `Show ${groups.length - visibleGroups.length} more`}
                </PbChoiceChip>
              ) : null}
            </div>
            {lastSubtopicAlert ? (
              <p className="mt-2 text-[12px] text-pb-red-600">
                Keep at least one {section ? 'subtopic' : 'topic'} in the queue.
              </p>
            ) : null}
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-pb-ink">Question type</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <PbChoiceChip
                className={CHIP_CLASS}
                selected={selectedTypes.length === 0}
                onClick={() => setSelectedTypes([])}
              >
                All types
              </PbChoiceChip>
              {QUESTION_TYPES.map((type) => (
                <PbChoiceChip
                  className={CHIP_CLASS}
                  key={type}
                  selected={selectedTypes.includes(type)}
                  disabled={!availableTypesInSelection.has(type)}
                  onClick={() => toggleType(type)}
                >
                  {LIBRARY_QUESTION_TYPE_LABEL[type]}
                </PbChoiceChip>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-pb-ink">Number of questions</h2>
            <div className="mt-2 grid grid-cols-5 gap-2">
              {COUNT_OPTIONS.map((option) => (
                <PbChoiceGridCell
                  className={CELL_CLASS}
                  key={option}
                  selected={count !== 'all' && count === option && option <= pool.length}
                  disabled={option > pool.length}
                  onClick={() => setCount(option)}
                >
                  {option}
                </PbChoiceGridCell>
              ))}
              <PbChoiceGridCell
                className={CELL_CLASS}
                selected={count === 'all' || effectiveCount === pool.length}
                onClick={() => setCount('all')}
              >
                All ({pool.length})
              </PbChoiceGridCell>
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-pb-ink">Time limit</h2>
            <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(88px,1fr))] gap-2">
              <PbChoiceGridCell
                className={CELL_CLASS}
                selected={timeLimitMin === 0}
                onClick={() => setTimeLimitMin(0)}
              >
                No limit
              </PbChoiceGridCell>
              {TIME_LIMIT_OPTIONS.map((option) => (
                <PbChoiceGridCell
                  className={CELL_CLASS}
                  key={option}
                  selected={timeLimitMin === option}
                  onClick={() => setTimeLimitMin(option)}
                >
                  {option} min
                </PbChoiceGridCell>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-pb-ink">Check answers</h2>
            <div
              role="radiogroup"
              aria-label="Check answers"
              className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-2"
            >
              <PbRadioCard
                className={RADIO_CARD_CLASS}
                selected={check === 'each'}
                onClick={() => setCheck('each')}
                title="After each question"
                description="See the answer and explanation right away, like Zen Mode."
              />
              <PbRadioCard
                className={RADIO_CARD_CLASS}
                selected={check === 'end'}
                onClick={() => setCheck('end')}
                title="At the end"
                description="Answer everything first, then review your results, like a Mock Exam."
              />
            </div>
          </section>
        </div>

        <div className="fixed bottom-4 left-1/2 z-[2] w-[min(880px,calc(100vw-64px))] -translate-x-1/2">
          <div
            className="flex items-center justify-between gap-4 rounded-full border border-pb-border bg-pb-surface p-2.5 pl-[22px]"
            style={{ boxShadow: 'var(--pb-shadow-pop)' }}
          >
            <span className="text-[13px] font-semibold text-pb-ink">
              {effectiveCount} questions · {timeLabel} · {checkLabel}
            </span>
            <PbButton
              size="lg"
              onClick={handleStartPractice}
              disabled={pool.length === 0}
              iconLeft={<PlayIcon className="size-4" />}
            >
              Start practice
            </PbButton>
          </div>
        </div>
      </div>
    </PebbleStudentShell>
  );
}

export default function PracticeSetupPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <PracticeSetupContent />
    </Suspense>
  );
}
