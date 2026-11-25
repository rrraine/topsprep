'use client';

import {
  MOCK_EXAM_SUBJECTS,
  type PreAssessmentDomainScore,
  type PreAssessmentReviewQuestion,
} from '@topsprep/types';
import {
  CheckIcon,
  ExamCodeBlock,
  MarkdownText,
  MermaidDiagram,
  PbButton,
  PbPageLoader,
  PbScoreRing,
  PbSegmented,
  PebbleMinimalTopBar,
} from '@topsprep/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { fetchPreAssessmentReview, PreAssessmentApiError } from '../../../lib/pre-assessment-api';

type ReviewFilter = 'all' | 'correct' | 'missed';

const DOMAIN_NAME = new Map(MOCK_EXAM_SUBJECTS.map((subject) => [subject.code, subject.name]));

const OUTCOME_LABEL: Record<PreAssessmentReviewQuestion['outcome'], string> = {
  correct: 'Correct',
  wrong: 'Wrong',
  idk: "Answered “I don't know”",
  skipped: 'Skipped',
};

const OUTCOME_TONE: Record<PreAssessmentReviewQuestion['outcome'], string> = {
  correct: 'bg-pb-green-100 text-pb-green-700',
  wrong: 'bg-pb-red-50 text-pb-red-700',
  idk: 'bg-pb-surface-3 text-pb-muted',
  skipped: 'bg-pb-surface-3 text-pb-muted',
};

/** `①②③④` markers, matching how the pre-assessment numbered the options. */
const OPTION_MARKS = ['①', '②', '③', '④', '⑤', '⑥'];

/**
 * @description Pre-assessment review: the score ring (shared with the other result screens), the
 * per-domain breakdown, and every question in the order the student saw it, with their answer,
 * the correct answer, and the explanation. Opened from the roadmap's Focus areas card.
 */
export default function PreAssessmentReviewPage(): React.JSX.Element {
  const router = useRouter();
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const reviewQuery = useQuery({
    queryKey: ['pre-assessment', 'review'],
    queryFn: ({ signal }) => fetchPreAssessmentReview(signal),
    retry: (failureCount, error) =>
      !(error instanceof PreAssessmentApiError && error.status === 404) && failureCount < 2,
  });
  const review = reviewQuery.data;

  const questions = useMemo(() => review?.questions ?? [], [review]);
  const correctCount = questions.filter((question) => question.outcome === 'correct').length;
  const missedCount = questions.length - correctCount;
  const visible = questions.filter(
    (question) =>
      filter === 'all' ||
      (filter === 'correct' ? question.outcome === 'correct' : question.outcome !== 'correct'),
  );

  if (reviewQuery.isPending) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar
          label="Pre-assessment"
          className="sticky top-0 z-20"
          onClose={() => router.push('/roadmap')}
          closeLabel="Back to roadmap"
        />
        <PbPageLoader label="Loading your results…" />
      </div>
    );
  }

  if (!review) {
    const notTaken =
      reviewQuery.error instanceof PreAssessmentApiError && reviewQuery.error.status === 404;
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar
          label="Pre-assessment"
          className="sticky top-0 z-20"
          onClose={() => router.push('/roadmap')}
          closeLabel="Back to roadmap"
        />
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center" role="alert">
          <p className="text-[15px] font-bold text-pb-ink">
            {notTaken
              ? "You haven't taken the pre-assessment yet."
              : "Couldn't load your pre-assessment results."}
          </p>
          <div className="flex gap-2.5">
            {notTaken ? null : (
              <PbButton variant="secondary" onClick={() => void reviewQuery.refetch()}>
                Try again
              </PbButton>
            )}
            <PbButton onClick={() => router.push('/roadmap')}>Back to roadmap</PbButton>
          </div>
        </div>
      </div>
    );
  }

  const { result } = review;

  return (
    <div className="flex min-h-screen w-full flex-col bg-pb-surface">
      <PebbleMinimalTopBar
        label="Pre-assessment"
        className="sticky top-0 z-20"
        onClose={() => router.push('/roadmap')}
        closeLabel="Back to roadmap"
      />
      {/* One column up to laptop widths. From `2xl` (1536px) up the page widens to use the screen:
       * the score and By domain cards stay pinned on the left (below the sticky top bar, 56px)
       * while the questions scroll past on the right. */}
      <div className="mx-auto grid w-full max-w-[820px] grid-cols-1 gap-4 px-6 pt-6 pb-10 2xl:max-w-[1680px] 2xl:grid-cols-[minmax(0,480px)_minmax(0,1fr)] 2xl:gap-x-8 2xl:px-10">
        <aside className="flex flex-col gap-4 2xl:sticky 2xl:top-20 2xl:max-h-[calc(100vh-6.5rem)] 2xl:self-start 2xl:overflow-y-auto">
          <div className="flex flex-col gap-6 rounded-[24px] border border-pb-border bg-pb-surface p-7 sm:flex-row sm:items-center">
            <PbScoreRing
              fraction={result.totalPossible > 0 ? result.totalEarned / result.totalPossible : 0}
              value={`${result.totalEarned}/${result.totalPossible}`}
              caption="points"
              ariaLabel={`${result.totalEarned} of ${result.totalPossible} points`}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <h1 className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">
                Pre-assessment results
              </h1>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
                  {correctCount} correct
                </span>
                {missedCount > 0 ? (
                  <span className="rounded-full bg-pb-red-50 px-2.5 py-1 text-[11px] font-semibold text-pb-red-700">
                    {missedCount} missed
                  </span>
                ) : null}
              </div>
              <p className="text-[12px] text-pb-muted">
                Taken{' '}
                {new Date(result.submittedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
                . Your scores set your starting point in each domain.
              </p>
              {/* Same pairing as the session Results hero: a primary button, then an underlined
               * text link for the secondary way out. */}
              <div className="mt-1.5 flex flex-wrap items-center gap-4">
                <PbButton size="md" onClick={() => router.push('/dashboard')}>
                  Go to dashboard
                </PbButton>
                <button
                  type="button"
                  onClick={() => router.push('/roadmap')}
                  className="text-[13px] font-semibold text-pb-ink underline decoration-[0.5px] underline-offset-[3px] hover:text-pb-green-700"
                >
                  Back to roadmap
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1 rounded-[20px] border border-pb-border bg-pb-surface px-6 py-4">
            <h2 className="pb-1 text-[15px] font-bold text-pb-ink">By domain</h2>
            {result.domains.map((domain) => (
              <DomainScoreRow key={domain.code} domain={domain} />
            ))}
          </div>
        </aside>

        <section className="flex min-w-0 flex-col gap-4" aria-label="Your answers">
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 2xl:pt-0">
            <h2 className="text-[15px] font-bold text-pb-ink">Your answers</h2>
            <PbSegmented
              aria-label="Filter questions"
              activeId={filter}
              onChange={(id) => setFilter(id as ReviewFilter)}
              options={[
                { id: 'all', label: 'All', count: questions.length },
                { id: 'correct', label: 'Correct', count: correctCount },
                { id: 'missed', label: 'Missed', count: missedCount },
              ]}
            />
          </div>

          <div className="flex flex-col gap-3">
            {visible.map((question) => (
              <ReviewQuestionCard key={question.id} question={question} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function DomainScoreRow({ domain }: { domain: PreAssessmentDomainScore }): React.JSX.Element {
  const percent = domain.possible > 0 ? Math.round((domain.earned / domain.possible) * 100) : 0;
  const name = DOMAIN_NAME.get(domain.code) ?? domain.code;
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pb-surface-2 text-[11px] font-bold text-pb-ink">
        {domain.code}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold text-pb-ink">{name}</p>
        <p className="text-[12px] text-pb-muted">
          {domain.earned}/{domain.possible} points
        </p>
      </div>
      <div
        className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-pb-surface-3"
        role="meter"
        aria-label={`${name} score`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div
          className={`h-full rounded-full ${percent < 50 ? 'bg-pb-red-300' : 'bg-pb-green-500'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="w-10 shrink-0 text-right text-[12px] font-bold text-pb-ink tabular-nums">
        {percent}%
      </span>
    </div>
  );
}

function ReviewQuestionCard({
  question,
}: {
  question: PreAssessmentReviewQuestion;
}): React.JSX.Element {
  return (
    <article className="flex flex-col gap-4 rounded-[20px] border border-pb-border bg-pb-surface p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl border border-pb-border text-[13px] font-bold text-pb-ink">
            {question.number}
          </span>
          <span className="text-[12px] text-pb-muted">
            {question.domain} · {question.earned}/{question.points} pts
          </span>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${OUTCOME_TONE[question.outcome]}`}
        >
          {OUTCOME_LABEL[question.outcome]}
        </span>
      </header>

      <MarkdownText
        questionText
        text={question.stem}
        className="text-[15px] leading-[1.55] text-pb-ink [&_p]:whitespace-pre-line"
      />
      {question.code ? (
        <ExamCodeBlock language={question.code.language} text={question.code.text} zoomLevel={1} />
      ) : null}
      {question.diagram ? (
        <MermaidDiagram
          source={question.diagram.source}
          label={`Diagram for question ${question.number}`}
        />
      ) : null}

      <ul className="flex flex-col gap-2" aria-label="Options">
        {question.options.map((option, index) => {
          const isCorrect = option.id === question.correctOptionId;
          const isWrongPick = option.id === question.chosenOptionId && !isCorrect;
          return (
            <li
              key={option.id}
              className={`flex items-start gap-3 rounded-[14px] border px-4 py-2.5 text-[13px] ${
                isCorrect
                  ? 'border-pb-green-300 bg-pb-choice'
                  : isWrongPick
                    ? 'border-pb-red-300 bg-pb-red-50'
                    : 'border-pb-border'
              }`}
            >
              <span className="font-bold text-pb-muted">{OPTION_MARKS[index] ?? index + 1}</span>
              <span
                className={`min-w-0 flex-1 whitespace-pre-wrap ${
                  isCorrect
                    ? 'font-medium text-pb-green-700'
                    : isWrongPick
                      ? 'font-medium text-pb-red-700'
                      : 'text-pb-ink'
                }`}
              >
                {option.text}
              </span>
              {isCorrect ? (
                <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-pb-green-700">
                  <CheckIcon className="size-2.5" />
                  Correct answer
                </span>
              ) : isWrongPick ? (
                <span className="shrink-0 text-[11px] font-semibold text-pb-red-700">
                  Your answer
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="rounded-[14px] bg-pb-surface-2 px-4 py-3">
        <p className="text-[11px] font-bold tracking-wider text-pb-muted uppercase">Explanation</p>
        <p className="mt-1 text-[13px] leading-relaxed text-pb-ink">{question.explanation}</p>
      </div>
    </article>
  );
}
