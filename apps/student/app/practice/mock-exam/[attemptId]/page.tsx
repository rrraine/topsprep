'use client';

import { MockExamShell, type AnswerSaveState } from '@topsprep/ui';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { UnsavedAnswersError, useMockExamAttempt } from '../../../../lib/hooks/use-mock-exam';
import type { MockExamMeta } from '@topsprep/types';
import { MockExamClosedError, runScratchCode } from '../../../../lib/mock-exam-api';
import { reportQuestion } from '../../../../lib/report-question';

const EXIT_DESTINATION = '/practice';

/** Placeholder meta while the attempt loads — the shell shows its skeleton until then. */
const EMPTY_META: MockExamMeta = {
  title: '—',
  subtitle: '—',
  durationSeconds: 0,
  startedAt: '',
  sessionNumber: 0,
  totalSeconds: 0,
};

const SAVE_STATUS_MAP: Record<'idle' | 'pending' | 'error' | 'success', AnswerSaveState> = {
  idle: 'idle',
  pending: 'saving',
  error: 'error',
  success: 'saved',
};

/**
 * The Mock Exam attempt — `<MockExamShell />` over the real attempt (`/student/mock-exam/...`).
 * Reached from `/practice/mock-exam` after the student confirms. The countdown is seeded from the
 * server's time-left and submits automatically at zero; the server enforces the same deadline (and
 * auto-submits on its side), so a closed tab never loses an attempt. No feedback is shown until
 * the result page (design rule #5).
 */
export default function MockExamAttemptPage(): React.JSX.Element {
  const router = useRouter();
  const attemptId = String(useParams<{ attemptId: string }>().attemptId);
  const {
    query,
    saveAnswer,
    saveStatus,
    failedSaveCount,
    retryFailedSaves,
    toggleFlag,
    submit,
    submitting,
  } = useMockExamAttempt(attemptId);

  const attempt = query.data;

  // Seeds the countdown from the loaded attempt's time-left, once per attempt id — React's
  // sanctioned "derive state from a prop/query result" pattern rather than an extra effect pass.
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [seededAttemptId, setSeededAttemptId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<'failed' | 'unsaved' | null>(null);
  const autoSubmitted = useRef(false);
  if (attempt && seededAttemptId !== attempt.id) {
    setSeededAttemptId(attempt.id);
    setRemainingSeconds(attempt.meta.durationSeconds);
  }

  // Already submitted (or auto-submitted at the deadline) — go to the result.
  useEffect(() => {
    if (query.error instanceof MockExamClosedError) {
      router.replace(`/practice/mock-exam/${attemptId}/result`);
    }
  }, [query.error, attemptId, router]);

  useEffect(() => {
    if (!attempt?.id) return;
    const interval = setInterval(() => {
      setRemainingSeconds((seconds) => (seconds === null ? null : Math.max(0, seconds - 1)));
    }, 1000);
    return () => clearInterval(interval);
  }, [attempt?.id]);

  async function handleSubmitExam(force = false): Promise<void> {
    setSubmitError(null);
    try {
      await submit({ force });
      router.push(`/practice/mock-exam/${attemptId}/result`);
    } catch (error) {
      if (error instanceof MockExamClosedError) {
        router.push(`/practice/mock-exam/${attemptId}/result`);
        return;
      }
      setSubmitError(error instanceof UnsavedAnswersError ? 'unsaved' : 'failed');
    }
  }

  // Time's up — submit what was saved (forced: the clock can't wait on a failing save), once.
  useEffect(() => {
    if (remainingSeconds === 0 && attempt && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void handleSubmitExam(true);
    }
  });

  return (
    <>
      {failedSaveCount > 0 && !submitting ? (
        <div
          className="fixed top-32 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-pb-red-300 bg-pb-red-50 px-5 py-2.5 text-[13px] font-semibold text-pb-red-700 shadow-[var(--pb-shadow-pop)]"
          role="alert"
        >
          {failedSaveCount === 1
            ? "1 answer isn't saved yet."
            : `${failedSaveCount} answers aren't saved yet.`}
          <button type="button" className="underline" onClick={retryFailedSaves}>
            Retry now
          </button>
        </div>
      ) : null}
      {submitError ? (
        <p
          className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-full border border-pb-red-300 bg-pb-red-50 px-5 py-2.5 text-[13px] font-semibold text-pb-red-700 shadow-[var(--pb-shadow-pop)]"
          role="alert"
        >
          {submitError === 'unsaved'
            ? "Some answers couldn't be saved, so your exam wasn't submitted. Check your connection and press Retry now, then submit again."
            : 'Your exam could not be submitted. Please try again.'}
        </p>
      ) : null}
      {submitting ? (
        <p
          className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-pb-ink px-5 py-2.5 text-[13px] font-semibold text-pb-surface shadow-[var(--pb-shadow-pop)]"
          role="status"
        >
          Grading your exam — this can take a minute…
        </p>
      ) : null}
      <MockExamShell
        status={query.status}
        error={query.error}
        onRetry={() => void query.refetch()}
        meta={attempt?.meta ?? EMPTY_META}
        questions={attempt?.questions ?? []}
        answers={attempt?.answers ?? {}}
        flaggedQuestionIds={attempt?.flaggedQuestionIds ?? []}
        remainingSeconds={remainingSeconds ?? attempt?.meta.durationSeconds ?? 0}
        onAnswerChange={saveAnswer}
        answerSaveState={SAVE_STATUS_MAP[saveStatus]}
        onToggleFlag={toggleFlag}
        onExitConfirmed={() => router.push(EXIT_DESTINATION)}
        onSubmitExam={() => void handleSubmitExam()}
        submitting={submitting}
        runScratchCode={runScratchCode}
        onReportQuestion={(questionId, questionNumber, report) =>
          reportQuestion('Mock Exam', questionId, questionNumber, report)
        }
      />
    </>
  );
}
