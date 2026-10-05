'use client';

import { MockExamShell, type AnswerSaveState } from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useMockExamAttempt } from '../../../lib/hooks/use-mock-exam';
import { runCode, submitCode } from '../../../lib/mock-exam-api';

/**
 * Fixed placeholder attempt id — there's no real "start a Mock Exam attempt" flow yet (that would
 * hand back a fresh attempt id from the backend). Swap this for a route param
 * (`/practice/mock-exam/[attemptId]`) once that flow exists; `<MockExamShell />` and the hooks
 * underneath it don't care where the id came from.
 */
const ATTEMPT_ID = 'demo-attempt';
const EXIT_DESTINATION = '/practice';

const SAVE_STATUS_MAP: Record<'idle' | 'pending' | 'error' | 'success', AnswerSaveState> = {
  idle: 'idle',
  pending: 'saving',
  error: 'error',
  success: 'saved',
};

/**
 * Host page for the Mock Exam UI templates — wires `<MockExamShell />` to `useMockExamAttempt`
 * (TanStack Query over the stub functions in `lib/mock-exam-api.ts`) and runs its own countdown
 * off `meta.durationSeconds`. Reached from the Practice Area's "Start Mock Exam" card once that
 * button is pointed here instead of `/practice/coming-soon`.
 */
export default function MockExamPage(): React.JSX.Element {
  const router = useRouter();
  const { query, saveAnswer, saveStatus, toggleFlag, submit, submitting } =
    useMockExamAttempt(ATTEMPT_ID);

  const attempt = query.data;

  // Seeds the countdown from the loaded attempt's duration, re-seeding if a different attempt id
  // ever loads. Calling `setState` during render like this (guarded so it only fires once per
  // attempt id) is React's own sanctioned way to derive state from a prop/query result — see
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders — rather
  // than a `useEffect` that would run an extra commit after the one that loaded the attempt. The
  // timer is purely client-side UI state; there's no server-authoritative exam-clock endpoint yet.
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [seededAttemptId, setSeededAttemptId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState(false);
  if (attempt && seededAttemptId !== attempt.id) {
    setSeededAttemptId(attempt.id);
    setRemainingSeconds(attempt.meta.durationSeconds);
  }

  useEffect(() => {
    if (!attempt?.id) return;
    const interval = setInterval(() => {
      setRemainingSeconds((seconds) => (seconds === null ? null : Math.max(0, seconds - 1)));
    }, 1000);
    return () => clearInterval(interval);
  }, [attempt?.id]);

  async function handleSubmitExam(): Promise<void> {
    try {
      await submit();
      router.push(`/practice/mock-exam/${ATTEMPT_ID}/result`);
    } catch {
      setSubmitError(true);
    }
  }

  return (
    <>
      {submitError ? (
        <p
          className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-md bg-[#b42318] px-4 py-3 text-sm font-semibold text-white"
          role="alert"
        >
          Your result could not be saved. Please try submitting again.
        </p>
      ) : null}
      <MockExamShell
        status={query.status}
        error={query.error}
        onRetry={() => void query.refetch()}
        meta={attempt?.meta ?? { title: '—', subtitle: '—', durationSeconds: 0 }}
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
        runCode={(questionId, language, source) =>
          runCode(ATTEMPT_ID, questionId, language, source)
        }
        submitCode={(questionId, language, source) =>
          submitCode(ATTEMPT_ID, questionId, language, source)
        }
      />
    </>
  );
}
