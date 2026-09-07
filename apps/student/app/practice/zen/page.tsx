'use client';

import { McqPractice, ShortAnswerPractice, type AnswerSaveState } from '@topsprep/ui';
import type { PracticeMcqQuestion } from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { usePracticeZenSession } from '../../../lib/hooks/use-practice-zen-session';

/**
 * Fixed placeholder session id — there's no real "start a Zen session" flow yet (that would hand
 * back a session id from `progress-sync/`'s adaptive item routing). Swap this for a route param
 * once that flow exists.
 */
const SESSION_ID = 'demo-zen-mixed-session';
const EXIT_DESTINATION = '/practice';

const SAVE_STATUS_MAP: Record<'idle' | 'pending' | 'error' | 'success', AnswerSaveState> = {
  idle: 'idle',
  pending: 'saving',
  error: 'error',
  success: 'saved',
};

/** Never actually rendered — both templates show their own skeleton/error state before touching
 *  `question` unless `status === 'success'`, at which point real session data exists. Used as the
 *  fallback while the loaded question is a Short Answer item (so the unrendered `<McqPractice />`
 *  branch below still has a validly-typed `question` prop). */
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
};

/**
 * Host page for a combined-type Zen Mode session — unlike the single-type demo pages
 * (`/practice/zen/mcq`, `/practice/zen/short-answer`), this mixes MCQ and Short Answer items in
 * one session (as a real Zen session would, per `progress-sync/`'s adaptive routing) and
 * dispatches to the matching template per question, the same way the two single-type pages each
 * wire their own template — just decided per-question here instead of fixed for the whole page.
 * Diagramming/Programming items join the rotation once those templates exist.
 *
 * Both templates render their own full shell (header/sidebar/bottom nav), so switching between an
 * MCQ and a Short Answer question remounts that shell rather than cross-fading it — a known,
 * acceptable tradeoff for reusing the two templates as-is rather than extracting a shared shell
 * the way Mock Exam's `<MockExamShell>` does; the shared header/sidebar are visually identical
 * either way, so the remount reads as an instant swap, not a flash of different content.
 */
export default function ZenMixedPracticePage(): React.JSX.Element {
  const router = useRouter();
  const {
    query,
    saveAnswer,
    answerSaveStatus,
    answerSaveTargetQuestionId,
    saveNotes,
    notesSaveStatus,
    notesSaveTargetQuestionId,
    toggleFlag,
    setSelfAssessment,
  } = usePracticeZenSession(SESSION_ID);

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

  // Gated by which question the last mutation actually targeted — see
  // `answerSaveTargetQuestionId`'s doc comment on the hook for why this can't just be
  // `SAVE_STATUS_MAP[answerSaveStatus]` directly on this particular page.
  const answerSaveState: AnswerSaveState =
    currentQuestion && answerSaveTargetQuestionId === currentQuestion.id
      ? SAVE_STATUS_MAP[answerSaveStatus]
      : 'idle';
  const notesSaveState: AnswerSaveState =
    currentQuestion && notesSaveTargetQuestionId === currentQuestion.id
      ? SAVE_STATUS_MAP[notesSaveStatus]
      : 'idle';

  const sharedProps = {
    status: query.status,
    error: query.error,
    onRetry: () => void query.refetch(),
    sessionTitle: session?.sessionTitle ?? '—',
    modeLabel: session?.modeLabel ?? '—',
    sessionNumber: session?.sessionNumber ?? 1,
    questions:
      session?.questions.map((question) => ({ id: question.id, type: question.type })) ?? [],
    currentIndex,
    answeredQuestionIds,
    flaggedQuestionIds: session?.flaggedQuestionIds ?? [],
    notesValue: currentQuestion ? (session?.notes[currentQuestion.id]?.value ?? '') : '',
    onNotesChange: (value: string) => {
      if (currentQuestion) saveNotes(currentQuestion.id, value);
    },
    notesSaveState,
    flagged: currentQuestion
      ? (session?.flaggedQuestionIds.includes(currentQuestion.id) ?? false)
      : false,
    onToggleFlag: () => {
      if (currentQuestion) toggleFlag(currentQuestion.id);
    },
    selfAssessment: currentQuestion ? (session?.selfAssessments[currentQuestion.id] ?? null) : null,
    onSelfAssessmentChange: (value: Parameters<typeof setSelfAssessment>[1]) => {
      if (currentQuestion) setSelfAssessment(currentQuestion.id, value);
    },
    onJumpTo: jumpTo,
    onPrevious: () => jumpTo(currentIndex - 1),
    onNext: () => jumpTo(currentIndex + 1),
    onExitConfirmed: () => router.push(EXIT_DESTINATION),
  };

  if (currentQuestion && currentQuestion.type === 'short-answer') {
    return (
      <ShortAnswerPractice
        {...sharedProps}
        question={currentQuestion}
        answerValue={session?.answers[currentQuestion.id]?.value ?? ''}
        onAnswerChange={(value) => saveAnswer(currentQuestion.id, value)}
        answerSaveState={answerSaveState}
      />
    );
  }

  const mcqQuestion =
    currentQuestion && currentQuestion.type === 'mcq' ? currentQuestion : EMPTY_MCQ_QUESTION;

  return (
    <McqPractice
      {...sharedProps}
      question={mcqQuestion}
      selectedOptionId={
        currentQuestion ? (session?.answers[currentQuestion.id]?.value ?? null) : null
      }
      onSelectOption={(optionId) => {
        if (currentQuestion) saveAnswer(currentQuestion.id, optionId);
      }}
      answerSaveState={answerSaveState}
    />
  );
}
