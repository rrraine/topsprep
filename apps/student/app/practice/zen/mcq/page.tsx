'use client';

import { McqPractice, type AnswerSaveState } from '@topsprep/ui';
import type { PracticeMcqQuestion } from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { explainItem } from '../../../../lib/explain-item-api';
import { usePracticeMcqSession } from '../../../../lib/hooks/use-practice-mcq';

/**
 * Fixed placeholder session id — there's no real "start a Zen session" flow yet (that would hand
 * back a session id from `progress-sync/`'s adaptive item routing). Swap this for a route param
 * once that flow exists; `<McqPractice />` and the hook underneath it don't care where the id
 * came from.
 */
const SESSION_ID = 'demo-zen-mcq-session';
const EXIT_DESTINATION = '/practice';

const SAVE_STATUS_MAP: Record<'idle' | 'pending' | 'error' | 'success', AnswerSaveState> = {
  idle: 'idle',
  pending: 'saving',
  error: 'error',
  success: 'saved',
};

/** Never actually rendered — `<McqPractice />` shows its own skeleton/error state before touching
 *  `question` unless `status === 'success'`, at which point real session data exists. */
const EMPTY_QUESTION: PracticeMcqQuestion = {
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
};

/**
 * Host page for the Study Area/Zen Mode MCQ template — wires `<McqPractice />` to
 * `usePracticeMcqSession` (TanStack Query over the stub functions in `lib/practice-mcq-api.ts`).
 * This page owns `currentIndex`, same as the Short Answer host page and for the same reason: Zen
 * Mode picks the next item in real time via `progress-sync/`'s adaptive routing, so "what's next"
 * is the caller's concern, not the template's.
 */
export default function ZenMcqPage(): React.JSX.Element {
  const router = useRouter();
  const {
    query,
    selectOption,
    answerSaveStatus,
    saveNotes,
    notesSaveStatus,
    toggleFlag,
    setSelfAssessment,
  } = usePracticeMcqSession(SESSION_ID);

  const [currentIndex, setCurrentIndex] = useState(0);

  const session = query.data;
  const totalQuestions = session?.questions.length ?? 0;
  const currentQuestion = session?.questions[currentIndex];

  function jumpTo(index: number): void {
    setCurrentIndex(Math.max(0, Math.min(totalQuestions - 1, index)));
  }

  const answeredQuestionIds = session
    ? Object.entries(session.answers)
        .filter(([, answer]) => answer.value.trim().length > 0)
        .map(([questionId]) => questionId)
    : [];

  return (
    <McqPractice
      status={query.status}
      error={query.error}
      onRetry={() => void query.refetch()}
      sessionTitle={session?.sessionTitle ?? '—'}
      modeLabel={session?.modeLabel ?? '—'}
      sessionNumber={session?.sessionNumber ?? 1}
      questions={
        session?.questions.map((question) => ({ id: question.id, type: question.type })) ?? []
      }
      currentIndex={currentIndex}
      answeredQuestionIds={answeredQuestionIds}
      flaggedQuestionIds={session?.flaggedQuestionIds ?? []}
      question={currentQuestion ?? EMPTY_QUESTION}
      selectedOptionId={
        currentQuestion ? (session?.answers[currentQuestion.id]?.value ?? null) : null
      }
      onSelectOption={(optionId) => {
        if (currentQuestion) selectOption(currentQuestion.id, optionId);
      }}
      answerSaveState={SAVE_STATUS_MAP[answerSaveStatus]}
      notesValue={currentQuestion ? (session?.notes[currentQuestion.id]?.value ?? '') : ''}
      onNotesChange={(value) => {
        if (currentQuestion) saveNotes(currentQuestion.id, value);
      }}
      notesSaveState={SAVE_STATUS_MAP[notesSaveStatus]}
      flagged={
        currentQuestion
          ? (session?.flaggedQuestionIds.includes(currentQuestion.id) ?? false)
          : false
      }
      onToggleFlag={() => {
        if (currentQuestion) toggleFlag(currentQuestion.id);
      }}
      selfAssessment={
        currentQuestion ? (session?.selfAssessments[currentQuestion.id] ?? null) : null
      }
      onSelfAssessmentChange={(value) => {
        if (currentQuestion) setSelfAssessment(currentQuestion.id, value);
      }}
      onExplainAnswer={explainItem}
      onJumpTo={jumpTo}
      onPrevious={() => jumpTo(currentIndex - 1)}
      onNext={() => jumpTo(currentIndex + 1)}
      onExitConfirmed={() => router.push(EXIT_DESTINATION)}
    />
  );
}
