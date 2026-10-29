'use client';

import type { PracticeQuestionNavItem } from '@topsprep/types';
import { McqPractice, type QuestionDotStatus } from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MOCK_DIAGNOSTIC_QUESTIONS } from '../../lib/mock-data/pre-assessment.mock';

/**
 * Diagnostic (Pre-Assessment) — SCREEN_SPECS.md §S7b: the same shared Zen question template as
 * live practice (`McqPractice`), not a one-off quiz card. Runs entirely on local state over the
 * fixed mock question set (`MOCK_DIAGNOSTIC_QUESTIONS`) — no grading/adaptive-routing backend
 * call, since the Diagnostic never reveals feedback and this app has no real diagnostic
 * endpoint yet. Finishing (or exiting, which this template doesn't yet distinguish — see
 * `PracticeZenExitModal`'s doc comment) goes to the Study Roadmap (S3), same as a real diagnostic
 * would hand off to roadmap generation.
 */
export default function PreAssessmentPage(): React.JSX.Element {
  const router = useRouter();
  const questions = MOCK_DIAGNOSTIC_QUESTIONS;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<Record<string, string>>({});

  const question = questions[currentIndex] ?? questions[0]!;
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

  return (
    <McqPractice
      status="success"
      error={null}
      onRetry={() => undefined}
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
      onExitConfirmed={() => router.push('/roadmap')}
    />
  );
}
