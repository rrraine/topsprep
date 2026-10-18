'use client';

import type { PracticeSessionReview } from '@topsprep/types';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchPracticeSessionReview } from '../../../../../lib/practice-api';

function answerText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.filter((entry): entry is string => typeof entry === 'string').join(', ');
  }
  if (!value || typeof value !== 'object') return 'No answer recorded';

  const answer = value as Record<string, unknown>;
  if (typeof answer.selectedOptionId === 'string') return answer.selectedOptionId;
  if (Array.isArray(answer.answers)) {
    return answer.answers.filter((entry): entry is string => typeof entry === 'string').join(', ');
  }
  if (typeof answer.text === 'string') return answer.text;
  if (typeof answer.sourceCode === 'string') {
    return `${typeof answer.language === 'string' ? `${answer.language}\n` : ''}${answer.sourceCode}`;
  }
  if (typeof answer.diagramXml === 'string') return 'Diagram response saved';
  return 'No answer recorded';
}

export default function PracticeSessionReviewPage(): React.JSX.Element {
  const { sessionId } = useParams<{ sessionId: string }>();
  const router = useRouter();
  const [review, setReview] = useState<PracticeSessionReview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchPracticeSessionReview(sessionId, controller.signal)
      .then(setReview)
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught.message : 'Could not load this session review.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [sessionId]);

  return (
    <main className="min-h-screen bg-cream px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <button
          type="button"
          onClick={() => router.push('/practice')}
          className="w-fit text-sm font-semibold text-[#6a7282] hover:text-[#101828]"
        >
          ← Back to Practice
        </button>

        <header className="rounded-2xl bg-white p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#99a1af]">
            {review?.mode === 'STUDY_AREA' ? 'Study Area' : 'Zen Mode'} · Session review
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold text-[#101828]">Practice Results</h1>
          {review ? (
            <p className="mt-2 text-sm text-[#6a7282]">
              {review.scorePercent === null
                ? 'No items were scored'
                : `${review.scorePercent}% · ${review.pointsEarned} / ${review.pointsPossible} points`}
            </p>
          ) : null}
        </header>

        {isLoading ? (
          <p className="rounded-2xl bg-white p-6 text-sm text-[#6a7282]">Loading your review…</p>
        ) : null}
        {!isLoading && error ? (
          <p role="alert" className="rounded-2xl bg-white p-6 text-sm text-[#b42318]">
            {error}
          </p>
        ) : null}
        {!isLoading && review?.items.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-sm text-[#6a7282]">
            No answers were saved for this session.
          </p>
        ) : null}

        {review?.items.map((item, index) => {
          const isPartialCredit =
            item.pointsAwarded !== null &&
            item.maxPoints !== null &&
            item.pointsAwarded > 0 &&
            item.pointsAwarded < item.maxPoints;
          const statusLabel = item.isCorrect
            ? 'Correct'
            : isPartialCredit
              ? 'Partial credit'
              : item.isCorrect === false
                ? 'Incorrect'
                : 'Not scored';

          return (
            <article key={item.itemId} className="rounded-2xl bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#6a7282]">
                  Question {index + 1} · {item.topicName}
                </p>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    item.isCorrect === true
                      ? 'bg-[#e3f5e6] text-[#1f7a3d]'
                      : isPartialCredit
                        ? 'bg-[#fff7e6] text-[#946200]'
                        : item.isCorrect === false
                          ? 'bg-[#fff0ef] text-[#c43225]'
                          : 'bg-[#f3f4f6] text-[#6a7282]'
                  }`}
                >
                  {statusLabel}
                </span>
              </div>
              {item.scenario ? (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#6a7282]">
                  {item.scenario}
                </p>
              ) : null}
              <h2 className="mt-3 text-base font-semibold leading-relaxed text-[#101828]">
                {item.question}
              </h2>
              <div className="mt-4 rounded-xl bg-[#f9fafb] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#99a1af]">
                  Your answer
                </p>
                <pre className="mt-1 whitespace-pre-wrap break-words font-sans text-sm text-[#364153]">
                  {answerText(item.answer)}
                </pre>
              </div>
              {item.isCorrect === false && item.correctAnswer ? (
                <div className="mt-3 rounded-xl bg-[#eff8f1] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#1f7a3d]">
                    Correct answer
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-[#364153]">
                    {item.correctAnswer}
                  </p>
                </div>
              ) : null}
              {item.explanation ? (
                <p className="mt-4 text-sm leading-relaxed text-[#6a7282]">{item.explanation}</p>
              ) : null}
              {item.pointsAwarded !== null && item.maxPoints !== null ? (
                <p className="mt-3 text-xs text-[#99a1af]">
                  {item.pointsAwarded} / {item.maxPoints} points
                </p>
              ) : null}
            </article>
          );
        })}
      </div>
    </main>
  );
}
