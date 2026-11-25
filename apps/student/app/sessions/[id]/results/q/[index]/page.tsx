'use client';

import type {
  PracticeItemAnswer,
  PracticeQuestion,
  SessionResultItemDetail,
} from '@topsprep/types';
import {
  CodePractice,
  DiagramPractice,
  McqPractice,
  PbBrandMark,
  PbButton,
  PbPageLoader,
  PbSegmented,
  PebbleMinimalTopBar,
  ShortAnswerPractice,
  type QuestionReport,
} from '@topsprep/ui';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyGradedResult,
  gradeFeedbackOf,
  gradeScoreOf,
  toPracticalLanguage,
  toPracticalResult,
  toPracticeQuestion,
} from '../../../../../../lib/practice-routing-api';
import { useSessionResult } from '../../../../../../lib/hooks/use-session-result';
import { useSessionResultItems } from '../../../../../../lib/hooks/use-session-result-items';
import { reportQuestion } from '../../../../../../lib/report-question';
import {
  filterResultRowsByNumber,
  numberPosition,
  partLabel,
  resultTileLabel,
} from '../../../../../../lib/simulation-exam-numbers';

type ReviewView = 'all' | 'single';

const VIEW_OPTIONS = [
  { id: 'all', label: 'All questions' },
  { id: 'single', label: 'One at a time' },
];

/** The submitted answer's native draft value for whichever template renders this question —
 *  the reverse of `toFreeTextAnswer`/the host's own `onSelectOption`/`submitCode` mappings. */
function shortAnswerValueOf(answer: PracticeItemAnswer | null): string {
  if (!answer) return '';
  if (answer.type === 'short-answer') return answer.answers.join('\n');
  if (answer.type === 'description' || answer.type === 'critical-thinking') return answer.text;
  return '';
}

const noop = (): void => undefined;

const NAV_BUTTON_CLASS =
  'h-9 rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-[18px] text-[12px] font-semibold whitespace-nowrap text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-pb-surface';

/**
 * @description The Results page's review (Standards §6.18 read-only question view). Opens on the
 * full run — every question in the Results list's current filter, stacked in one scroll, each in
 * the same practice template it was answered in (read-only, answer and explanation shown;
 * skipped questions marked "Not answered") — with a toggle to step through them one at a time
 * with Previous/Next instead. The header only says "Review"; the footer carries the position and
 * Back to results.
 */
export default function SessionResultReviewPage(): React.JSX.Element {
  const router = useRouter();
  const params = useParams<{ id: string; index: string }>();
  const searchParams = useSearchParams();
  const sessionId = params.id;
  const openedIndex = Number(params.index);
  const filter = searchParams.get('filter') ?? 'all';
  const page = searchParams.get('page') ?? '1';
  const backHref = `/sessions/${sessionId}/results?filter=${filter}&page=${page}`;

  const { data: session, error: sessionError, isLoading } = useSessionResult(sessionId);

  // v4.1: nav order always follows question order, narrowed by the Results list's filter. The
  // filter works on whole original numbers (a Simulation Exam's parts stay together, see
  // `resultNumberStatus`); Wrong also includes unanswered questions, like the Results page.
  const navRows = useMemo(
    () => filterResultRowsByNumber(session?.items ?? [], filter),
    [session, filter],
  );
  const navOrder = useMemo(() => navRows.map((item) => item.index), [navRows]);

  const { detailsByIndex, error: detailError } = useSessionResultItems(sessionId, navOrder);
  const [view, setView] = useState<ReviewView>('all');
  const [currentIndex, setCurrentIndex] = useState(openedIndex);

  const sectionRefs = useRef(new Map<number, HTMLElement>());
  /** Question to bring into view once the full run renders: the one clicked to open the review,
   *  then whichever was showing when switching back from one-at-a-time. */
  const pendingScroll = useRef<number | null>(openedIndex);

  useEffect(() => {
    const target = pendingScroll.current;
    if (view !== 'all' || target === null || !detailsByIndex.has(target)) return;
    pendingScroll.current = null;
    sectionRefs.current.get(target)?.scrollIntoView({ block: 'start' });
  }, [view, detailsByIndex]);

  // In the full run, the footer follows whichever question is on screen.
  useEffect(() => {
    if (view !== 'all') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        const index = Number((visible?.target as HTMLElement | undefined)?.dataset.index);
        if (Number.isFinite(index) && index > 0) setCurrentIndex(index);
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    sectionRefs.current.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [view, navOrder, detailsByIndex.size]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar label="Review" />
        <PbPageLoader label="Loading question…" />
      </div>
    );
  }

  if (sessionError || detailError || !session || !navOrder.includes(openedIndex)) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar label="Review" />
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[15px] font-bold text-pb-ink">
            {session && !navOrder.includes(openedIndex)
              ? "That question isn't in this session."
              : "Couldn't load this question."}
          </p>
          <PbButton variant="secondary" onClick={() => router.push(backHref)}>
            Back to results
          </PbButton>
        </div>
      </div>
    );
  }

  const position = Math.max(0, navOrder.indexOf(currentIndex));
  // Simulation Exam: "of N" counts original numbers, not stored parts.
  const numbered = numberPosition(navRows, currentIndex);
  const currentDetail = detailsByIndex.get(currentIndex);
  const currentRow = session.items.find((item) => item.index === currentIndex);

  function step(offset: number): void {
    const next = navOrder[position + offset];
    if (next !== undefined) setCurrentIndex(next);
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface text-pb-ink">
      <header className="flex h-16 shrink-0 items-center gap-3.5 border-b border-pb-border bg-pb-surface px-5">
        <PbBrandMark size={26} />
        <span className="text-[15px] font-bold tracking-[-0.01em]">Review</span>
        <span className="hidden min-w-0 truncate text-[12px] text-pb-muted sm:inline">
          {session.title}
        </span>
        <div className="flex-1" />
        <PbSegmented
          aria-label="How to show answers"
          activeId={view}
          onChange={(id) => {
            if (id === 'all') pendingScroll.current = currentIndex;
            setView(id as ReviewView);
          }}
          options={VIEW_OPTIONS}
        />
      </header>

      <main className="min-h-0 flex-1 overflow-auto bg-pb-surface-2 bg-[radial-gradient(rgba(53,53,53,0.1)_1px,transparent_1px)] bg-size-[16px_16px] px-[22px] py-5">
        <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-4">
          {view === 'all' ? (
            navOrder.map((index) => (
              <section
                key={index}
                data-index={index}
                ref={(element) => {
                  if (element) sectionRefs.current.set(index, element);
                  else sectionRefs.current.delete(index);
                }}
                className="scroll-mt-5 rounded-[20px] border border-pb-border bg-pb-surface px-6 pt-[22px] pb-6"
              >
                <ReviewQuestionCard detail={detailsByIndex.get(index)} />
              </section>
            ))
          ) : (
            <section className="rounded-[20px] border border-pb-border bg-pb-surface px-6 pt-[22px] pb-6">
              <ReviewQuestionCard key={currentIndex} detail={currentDetail} />
            </section>
          )}
        </div>
      </main>

      <footer className="flex h-16 shrink-0 items-center gap-2.5 border-t border-pb-border bg-pb-surface px-5">
        <span className="text-[12px] font-semibold text-pb-muted tabular-nums">
          {currentRow?.displayNumber !== undefined
            ? `Question ${resultTileLabel(currentRow)} · ${numbered.position} of ${numbered.total}`
            : `Question ${position + 1} of ${navOrder.length}`}
        </span>
        <div className="flex-1" />
        {view === 'single' ? (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              disabled={position === 0}
              className={NAV_BUTTON_CLASS}
            >
              ‹ Previous
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              disabled={position >= navOrder.length - 1}
              className={NAV_BUTTON_CLASS}
            >
              Next ›
            </button>
            <span className="mx-1 h-[22px] w-px bg-pb-border" />
          </>
        ) : null}
        <button
          type="button"
          onClick={() => router.push(backHref)}
          className="h-9 rounded-full border-[1.5px] border-pb-green-700 bg-pb-green-700 px-5 text-[12px] font-semibold whitespace-nowrap text-pb-surface transition-colors duration-200 hover:border-pb-green-800 hover:bg-pb-green-800"
        >
          Back to results
        </button>
      </footer>
    </div>
  );
}

/** One question in its practice template, read-only — or a placeholder while it loads. */
function ReviewQuestionCard({
  detail,
}: {
  detail: SessionResultItemDetail | undefined;
}): React.JSX.Element {
  if (!detail) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <div className="h-5 w-1/3 animate-pulse rounded bg-pb-surface-3" />
        <div className="h-5 w-3/4 animate-pulse rounded bg-pb-surface-3" />
        <div className="h-24 animate-pulse rounded-[14px] bg-pb-surface-2" />
      </div>
    );
  }

  const partNumber = detail.item.partNumber;
  return (
    <>
      {partNumber || !detail.answered ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {partNumber && detail.item.displayNumber !== undefined ? (
            <p className="inline-flex rounded-full bg-pb-surface-3 px-2.5 py-1 text-[11px] font-semibold text-pb-ink">
              Question {detail.item.displayNumber} · {partLabel(partNumber)}
            </p>
          ) : null}
          {detail.answered ? null : (
            <p className="inline-flex rounded-full bg-pb-surface-3 px-2.5 py-1 text-[11px] font-semibold text-pb-muted">
              Not answered
            </p>
          )}
        </div>
      ) : null}
      <ReviewQuestion detail={detail} />
    </>
  );
}

function ReviewQuestion({ detail }: { detail: SessionResultItemDetail }): React.JSX.Element {
  const graded: PracticeQuestion = applyGradedResult(
    toPracticeQuestion(detail.item),
    detail.result,
  );
  // No domain/section trail is available in review — only the bare topic name, shown under
  // "Question N" (never above it, which is why the question object's own `topic` is cleared).
  const question: PracticeQuestion = { ...graded, topic: '' };

  const sharedProps = {
    status: 'success' as const,
    error: null,
    onRetry: noop,
    sessionTitle: '',
    modeLabel: 'Review',
    sessionNumber: 1,
    topicName: graded.topic,
    questions: [{ id: question.id, type: question.type }],
    questionStatuses: [],
    currentMaxPoints: detail.item.maxPoints,
    // The template's "Question N" — the question's own number in the Results list (a Simulation
    // Exam: the original TOPCIT number, shared by a number's parts).
    currentIndex: (detail.item.displayNumber ?? detail.index) - 1,
    answeredQuestionIds: [],
    flaggedQuestionIds: [],
    onReportQuestion: (report: QuestionReport) =>
      reportQuestion('Session results', detail.item.id, detail.index, report),
    flagged: false,
    onToggleFlag: noop,
    selfAssessment: null,
    onSelfAssessmentChange: noop,
    onJumpTo: noop,
    onPrevious: noop,
    onNext: noop,
    onExitConfirmed: noop,
    readOnly: true as const,
    embedded: true as const,
  };

  if (
    question.type === 'short-answer' ||
    question.type === 'description' ||
    question.type === 'critical-thinking'
  ) {
    return (
      <ShortAnswerPractice
        {...sharedProps}
        question={question}
        answerValue={shortAnswerValueOf(detail.submittedAnswer)}
        onAnswerChange={noop}
        answerSaveState="saved"
        answerLocked
        gradeScore={gradeScoreOf(detail.result)}
        gradeFeedback={gradeFeedbackOf(detail.result)}
        isCorrect={detail.result.grading.isCorrect}
        matchedByIndex={detail.result.grading.matchedByIndex}
      />
    );
  }

  if (question.type === 'diagram' || question.type === 'code') {
    // Practical Playground items: the student's own answer beside the model, both read-only.
    const submitted = detail.submittedAnswer;
    const practicalProps = {
      submitted: true,
      readOnly: true,
      result: { ...toPracticalResult(detail.result), answered: detail.answered },
      questionNumber: detail.item.displayNumber ?? detail.index,
      topicName: graded.topic,
      maxPoints: detail.item.maxPoints,
      onReportQuestion: sharedProps.onReportQuestion,
      onSubmit: noop,
      onAnswerChange: noop,
    };
    if (question.type === 'diagram') {
      return (
        <DiagramPractice
          {...practicalProps}
          question={question}
          answer={submitted?.type === 'diagram' ? submitted.xml : ''}
        />
      );
    }
    return (
      <CodePractice
        {...practicalProps}
        question={question}
        answer={submitted?.type === 'code' ? submitted.code : ''}
        language={toPracticalLanguage(submitted?.type === 'code' ? submitted.language : undefined)}
        onLanguageChange={noop}
      />
    );
  }

  if (question.type !== 'mcq') {
    // Unreachable — every `PracticeQuestion` variant is handled above. Satisfies the type
    // narrowing for `McqPractice` below.
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar label="Review" />
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[15px] font-bold text-pb-ink">Couldn&apos;t load this question.</p>
        </div>
      </div>
    );
  }

  return (
    <McqPractice
      {...sharedProps}
      question={question}
      selectedOptionId={
        detail.submittedAnswer?.type === 'multiple-choice'
          ? detail.submittedAnswer.selectedOptionId
          : null
      }
      onSelectOption={noop}
      answerSaveState="saved"
    />
  );
}
