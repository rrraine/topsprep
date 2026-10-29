'use client';

import type { LibraryQuestionType, LibrarySection, LibrarySubtopic } from '@topsprep/types';
import { CheckIcon, PbButton, PbIconButton, PebbleStudentShell, PlayIcon } from '@topsprep/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import {
  LIBRARY_QUESTION_TYPE_LABEL,
  LIBRARY_TYPE_FILTER_OPTIONS,
} from '../../constants/library.constant';
import { useLibraryOverview } from '../../../lib/hooks/use-library-overview';
import { useStudentShellProps } from '../../../lib/hooks/use-student-shell';
import { writePendingTargetedConfig } from '../../../lib/targeted-practice-config';
import { SetupCell, SetupChip } from './_components/SetupOption';

const QUESTION_TYPES: LibraryQuestionType[] = LIBRARY_TYPE_FILTER_OPTIONS.slice(1).map(
  (option) => option.value as LibraryQuestionType,
);
const COUNT_OPTIONS = [5, 10, 20, 50] as const;
const TIME_LIMIT_OPTIONS = [5, 10, 20, 30, 60] as const;
type TimeLimitMinutes = 0 | (typeof TIME_LIMIT_OPTIONS)[number];
type CheckMode = 'each' | 'end';

function questionCountForTypes(subtopic: LibrarySubtopic, types: LibraryQuestionType[]): number {
  if (types.length === 0) return subtopic.questions.length;
  return subtopic.questions.filter((question) => types.includes(question.type)).length;
}

function SetupChipLabel({
  subtopic,
  count,
}: {
  subtopic: LibrarySubtopic;
  count: number;
}): React.JSX.Element {
  return (
    <>
      {subtopic.num} {subtopic.name} · {count}
    </>
  );
}

/**
 * @description Practice setup (Standards §6.17). Reached from the Library's Practice buttons via
 * `?domain=&section=&subtopics=&type=` — see `handlePracticeSection`/`handlePracticeSubtopic` in
 * `app/library/page.tsx`. Builds a `PracticeConfig` the same way the handoff describes; "Start
 * practice" hands it to `/practice/targeted` (via `writePendingTargetedConfig`), which starts the
 * real TARGETED session on `AdaptivePracticeHost` — see that page's own TODO(design) note for
 * what isn't wired yet (the time limit bar, check:'end').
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

  const [selectedSubtopicIds, setSelectedSubtopicIds] = useState<Set<string>>(
    new Set(initialSubtopicIds),
  );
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

  if (!section || !domain) {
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

  const selectedSubtopics = section.subtopics.filter((subtopic) =>
    selectedSubtopicIds.has(subtopic.id),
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

  function toggleSubtopic(subtopicId: string): void {
    setLastSubtopicAlert(false);
    setSelectedSubtopicIds((prev) => {
      if (prev.has(subtopicId)) {
        if (prev.size === 1) {
          setLastSubtopicAlert(true);
          return prev;
        }
        const next = new Set(prev);
        next.delete(subtopicId);
        return next;
      }
      return new Set(prev).add(subtopicId);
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
      subtopicIds: [...selectedSubtopicIds],
      types: selectedTypes,
      count: effectiveCount,
      timeLimitMin,
      check,
    });
    router.push('/practice/targeted');
  }

  return (
    <PebbleStudentShell {...shellProps}>
      <div className="mx-auto flex max-w-[880px] flex-col gap-6 pb-28 pt-4">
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
            <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">Practice setup</h1>
            <p className="ml-12 mt-1 text-[13px] text-pb-muted">
              {domain.name} · {section.name}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-[30px] rounded-[22px] border border-pb-border bg-pb-surface p-[26px]">
          <section>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[15px] font-bold text-pb-ink">Subtopics</h2>
              <span className="text-[12px] text-pb-muted">
                {selectedSubtopics.length} subtopics · {pool.length} questions
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {section.subtopics.map((subtopic) => {
                const selected = selectedSubtopicIds.has(subtopic.id);
                return (
                  <SetupChip
                    key={subtopic.id}
                    selected={selected}
                    onClick={() => toggleSubtopic(subtopic.id)}
                  >
                    {selected ? <CheckIcon className="size-3.5" /> : null}
                    <SetupChipLabel
                      subtopic={subtopic}
                      count={questionCountForTypes(subtopic, selectedTypes)}
                    />
                  </SetupChip>
                );
              })}
            </div>
            {lastSubtopicAlert ? (
              <p className="mt-2 text-[12px] text-pb-red-600">
                Keep at least one subtopic in the queue.
              </p>
            ) : null}
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-pb-ink">Question type</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <SetupChip selected={selectedTypes.length === 0} onClick={() => setSelectedTypes([])}>
                All types
              </SetupChip>
              {QUESTION_TYPES.map((type) => (
                <SetupChip
                  key={type}
                  selected={selectedTypes.includes(type)}
                  disabled={!availableTypesInSelection.has(type)}
                  onClick={() => toggleType(type)}
                >
                  {LIBRARY_QUESTION_TYPE_LABEL[type]}
                </SetupChip>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-pb-ink">Number of questions</h2>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {COUNT_OPTIONS.map((option) => (
                <SetupCell
                  key={option}
                  selected={count !== 'all' && count === option && option <= pool.length}
                  disabled={option > pool.length}
                  onClick={() => setCount(option)}
                >
                  {option}
                </SetupCell>
              ))}
              <SetupCell
                selected={count === 'all' || effectiveCount === pool.length}
                onClick={() => setCount('all')}
              >
                All ({pool.length})
              </SetupCell>
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-pb-ink">Time limit</h2>
            <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(88px,1fr))] gap-2">
              <SetupCell selected={timeLimitMin === 0} onClick={() => setTimeLimitMin(0)}>
                No limit
              </SetupCell>
              {TIME_LIMIT_OPTIONS.map((option) => (
                <SetupCell
                  key={option}
                  selected={timeLimitMin === option}
                  onClick={() => setTimeLimitMin(option)}
                >
                  {option} min
                </SetupCell>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-[15px] font-bold text-pb-ink">Check answers</h2>
            <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-2">
              <button
                type="button"
                onClick={() => setCheck('each')}
                className={`flex flex-col gap-1.5 rounded-2xl border p-4 text-left transition-[background,border-color] duration-200 ${
                  check === 'each'
                    ? 'border-pb-ink bg-pb-surface-2'
                    : 'border-pb-border bg-pb-surface hover:border-pb-ink'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${
                      check === 'each' ? 'border-pb-ink' : 'border-pb-border-strong'
                    }`}
                  >
                    {check === 'each' ? <span className="size-2 rounded-full bg-pb-ink" /> : null}
                  </span>
                  <span className="text-[14px] font-bold text-pb-ink">After each question</span>
                </span>
                <span className="pl-[26px] text-[12px] leading-[1.5] text-pb-muted">
                  See the answer and explanation right away, like Zen Mode.
                </span>
              </button>
              <button
                type="button"
                onClick={() => setCheck('end')}
                className={`flex flex-col gap-1.5 rounded-2xl border p-4 text-left transition-[background,border-color] duration-200 ${
                  check === 'end'
                    ? 'border-pb-ink bg-pb-surface-2'
                    : 'border-pb-border bg-pb-surface hover:border-pb-ink'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${
                      check === 'end' ? 'border-pb-ink' : 'border-pb-border-strong'
                    }`}
                  >
                    {check === 'end' ? <span className="size-2 rounded-full bg-pb-ink" /> : null}
                  </span>
                  <span className="text-[14px] font-bold text-pb-ink">At the end</span>
                </span>
                <span className="pl-[26px] text-[12px] leading-[1.5] text-pb-muted">
                  Answer everything first, then review your results, like a Mock Exam.
                </span>
              </button>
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
