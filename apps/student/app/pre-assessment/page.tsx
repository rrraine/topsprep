'use client';

import { useQuery } from '@tanstack/react-query';
import type { PracticeMcqQuestion, PracticeQuestionNavItem } from '@topsprep/types';
import { McqPractice, type QuestionDotStatus } from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { fetchDiagnosticItems, submitDiagnosticResponses } from '../../lib/diagnostic-api';
import { startPracticeSession } from '../../lib/practice-session-api';
import { toPracticeQuestion } from '../../lib/practice-routing-api';

/** Typed stand-in while nothing is loaded — `McqPractice` renders its skeleton/error state
 *  before reading `question` (same pattern as `AdaptivePracticeHost`'s `EMPTY_MCQ_QUESTION`). */
const EMPTY_MCQ_QUESTION: PracticeMcqQuestion = {
  id: '',
  type: 'mcq',
  topic: '',
  isNewTopic: false,
  isTeacherReviewed: false,
  prompt: '',
  options: [],
  correctOptionId: '',
  explanation: '',
  wrongOptionReasons: {},
  reviewer: null,
  referenceLessonUrl: null,
  exampleCode: null,
};

/**
 * Diagnostic (Pre-Assessment) — SCREEN_SPECS.md §S7b: the same shared Zen question template as
 * live practice (`McqPractice`), not a one-off quiz card. Starts a real `DIAGNOSTIC` session,
 * fetches a stratified MCQ sample from the Content Bank, and submits answers for server-side
 * grading on exit — the Initial Knowledge Graph Calculation (SRS UC-2.1). The Diagnostic never
 * reveals feedback, so `revealFeedback` stays `false` throughout.
 */
export default function PreAssessmentPage(): React.JSX.Element {
  const router = useRouter();
  const sessionIdRef = useRef<string | null>(null);

  const sessionQuery = useQuery({
    queryKey: ['pre-assessment', 'session'],
    queryFn: async () => {
      const session = await startPracticeSession('DIAGNOSTIC');
      sessionIdRef.current = session.id;
      return session;
    },
  });
  const itemsQuery = useQuery({
    queryKey: ['pre-assessment', 'items'],
    queryFn: ({ signal }) => fetchDiagnosticItems(signal),
  });

  const questions: PracticeMcqQuestion[] = (itemsQuery.data ?? [])
    .map(toPracticeQuestion)
    .filter((question): question is PracticeMcqQuestion => question.type === 'mcq');

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<Record<string, string>>({});

  const status: 'pending' | 'error' | 'success' =
    sessionQuery.isPending || itemsQuery.isPending
      ? 'pending'
      : sessionQuery.isError || itemsQuery.isError
        ? 'error'
        : 'success';

  const question = questions[currentIndex] ?? questions[0] ?? EMPTY_MCQ_QUESTION;
  const navQuestions: PracticeQuestionNavItem[] = questions.map((item) => ({
    id: item.id,
    type: item.type,
  }));
  // The Diagnostic never reveals correctness (SCREEN_SPECS.md §S7b), so an answered question is
  // always the neutral "ungraded" dot — never green/red.
  const questionStatuses: QuestionDotStatus[] = questions.map((item) =>
    answers[item.id] ? 'ungraded' : 'unanswered',
  );

  function jumpTo(index: number): void {
    setCurrentIndex(Math.max(0, Math.min(questions.length - 1, index)));
  }

  function toggleFlag(): void {
    setFlaggedIds((previous) => {
      const next = new Set(previous);
      if (next.has(question.id)) next.delete(question.id);
      else next.add(question.id);
      return next;
    });
  }

  /** Submits every answered item for server-side grading, then hands off to the Study Roadmap —
   *  best-effort, same as `practice-session-api.ts`'s session writes: a failed submission
   *  shouldn't trap the student on this screen. */
  async function finish(): Promise<void> {
    const sessionId = sessionIdRef.current;
    const responses = Object.entries(answers).map(([itemId, optionId]) => ({ itemId, optionId }));
    if (sessionId && responses.length > 0) {
      await submitDiagnosticResponses(sessionId, responses).catch(() => undefined);
    }
    router.push('/roadmap');
  }

  if (status === 'success' && questions.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm font-semibold text-pb-ink">
          The Diagnostic isn&apos;t ready yet — check back soon.
        </p>
        <button
          type="button"
          onClick={() => router.push('/roadmap')}
          className="pb-link text-[12px] font-semibold text-pb-green-700"
        >
          Continue to Study Roadmap
        </button>
      </div>
    );
  }

  return (
    <McqPractice
      status={status}
      error={(sessionQuery.error ?? itemsQuery.error) as Error | null}
      onRetry={() => {
        void sessionQuery.refetch();
        void itemsQuery.refetch();
      }}
      sessionTitle="Diagnostic assessment"
      modeLabel="Diagnostic assessment"
      sessionNumber={1}
      questions={navQuestions}
      questionStatuses={questionStatuses}
      currentMaxPoints={0}
      currentIndex={currentIndex}
      answeredQuestionIds={Object.keys(answers)}
      flaggedQuestionIds={[...flaggedIds]}
      question={question}
      selectedOptionId={answers[question.id] ?? null}
      onSelectOption={(optionId) =>
        setAnswers((previous) => ({ ...previous, [question.id]: optionId }))
      }
      answerSaveState={answers[question.id] ? 'saved' : 'idle'}
      revealFeedback={false}
      notesValue={notes[question.id] ?? ''}
      onNotesChange={(value) => setNotes((previous) => ({ ...previous, [question.id]: value }))}
      notesSaveState="idle"
      flagged={flaggedIds.has(question.id)}
      onToggleFlag={toggleFlag}
      selfAssessment={null}
      onSelfAssessmentChange={() => undefined}
      onExplainAnswer={async () => ({ succeeded: false, explanation: '' })}
      onJumpTo={jumpTo}
      onPrevious={() => jumpTo(currentIndex - 1)}
      onNext={() => jumpTo(currentIndex + 1)}
      onExitConfirmed={() => void finish()}
    />
  );
}
