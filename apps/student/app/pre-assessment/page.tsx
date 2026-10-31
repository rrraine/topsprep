'use client';

import { useQuery } from '@tanstack/react-query';
import type { PracticeMcqQuestion } from '@topsprep/types';
import {
  EXAM_DEFAULT_ZOOM,
  ExamMcqQuestion,
  ExamQuestionDots,
  ExamShell,
  ExamToolsMenu,
  PbButton,
  PbDialog,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { fetchDiagnosticItems, submitDiagnosticResponses } from '../../lib/diagnostic-api';
import { runCode } from '../../lib/mock-exam-api';
import { startPracticeSession } from '../../lib/practice-session-api';
import { toPracticeQuestion } from '../../lib/practice-routing-api';

const EXAM_TITLE = 'Diagnostic assessment';

/** The Compiler tool's scratch run — through the same `execution/`-backed run-code route as the
 *  Mock Exam, in its verdict-free form, since the Diagnostic gives no feedback either. */
async function runScratchCode(language: string, sourceCode: string): Promise<string> {
  const result = await runCode([{ stdin: '', expectedOutput: '' }], language, sourceCode);
  if (result.queued) return 'Still running — try again in a moment.';
  if (result.compileOutput) return result.compileOutput;
  const firstCase = result.cases[0];
  const output = [firstCase?.stdout, firstCase?.stderr].filter(Boolean).join('\n');
  return output || '(no output)';
}

/**
 * Diagnostic (Pre-Assessment) — SCREEN_SPECS.md §S7b, in the full-screen exam frame: the Pebble
 * mark, title and text size in the header; one multiple-choice question at a time with its type,
 * points and flag; and a footer with the Tools menu, the question indicator and Finish. Starts a
 * real `DIAGNOSTIC` session, fetches a stratified MCQ sample from the Content Bank, and submits
 * answers for server-side grading on Finish — the Initial Knowledge Graph Calculation (SRS
 * UC-2.1). The Diagnostic never reveals feedback.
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

  const items = itemsQuery.data ?? [];
  const pointsById = new Map(items.map((item) => [item.id, item.maxPoints]));
  const areaCodeById = new Map(items.map((item) => [item.id, item.areaCode]));
  const questions: PracticeMcqQuestion[] = items
    .map(toPracticeQuestion)
    .filter((question): question is PracticeMcqQuestion => question.type === 'mcq');

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(EXAM_DEFAULT_ZOOM);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const pending = sessionQuery.isPending || itemsQuery.isPending;
  const failed = sessionQuery.isError || itemsQuery.isError;
  const question = questions[currentIndex];
  const isLast = currentIndex === questions.length - 1;

  // Enter moves to the next question, or asks to finish on the last one (the "Enter for next"
  // hint under the options). Ignored while typing in a tool (code, UML names) or with the finish
  // dialog open; on a focused button it overrides the button's own Enter activation.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Enter' || finishOpen || questions.length === 0) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      if (currentIndex >= questions.length - 1) setFinishOpen(true);
      else setCurrentIndex((index) => Math.min(questions.length - 1, index + 1));
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, finishOpen, questions.length]);

  function jumpTo(index: number): void {
    setCurrentIndex(Math.max(0, Math.min(questions.length - 1, index)));
  }

  function toggleFlag(questionId: string): void {
    setFlaggedIds((previous) => {
      const next = new Set(previous);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }

  /** Submits every answered item for server-side grading, then hands off to the Study Roadmap —
   *  best-effort, same as `practice-session-api.ts`'s session writes: a failed submission
   *  shouldn't trap the student on this screen. */
  async function finish(): Promise<void> {
    setFinishing(true);
    const sessionId = sessionIdRef.current;
    const responses = Object.entries(answers).map(([itemId, optionId]) => ({ itemId, optionId }));
    if (sessionId && responses.length > 0) {
      await submitDiagnosticResponses(sessionId, responses).catch(() => undefined);
    }
    router.push('/roadmap');
  }

  if (!pending && !failed && questions.length === 0) {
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

  const answeredIndices = new Set(
    questions.flatMap((item, index) => (answers[item.id] ? [index] : [])),
  );
  const flaggedIndices = new Set(
    questions.flatMap((item, index) => (flaggedIds.has(item.id) ? [index] : [])),
  );
  const unansweredCount = questions.length - answeredIndices.size;

  return (
    <ExamShell
      title={EXAM_TITLE}
      zoomLevel={zoom}
      onZoomChange={setZoom}
      footerStart={<ExamToolsMenu onRunCode={runScratchCode} />}
      footerCenter={
        questions.length > 0 ? (
          <ExamQuestionDots
            total={questions.length}
            currentIndex={currentIndex}
            answered={answeredIndices}
            flagged={flaggedIndices}
            onJumpTo={jumpTo}
          />
        ) : null
      }
      footerEnd={
        <button
          type="button"
          onClick={() => setFinishOpen(true)}
          disabled={pending || failed}
          className="h-9 rounded-full border-[1.5px] border-pb-green-700 bg-pb-green-700 px-5 text-[12px] font-semibold text-pb-surface transition-colors duration-200 hover:border-pb-green-800 hover:bg-pb-green-800"
        >
          Finish session
        </button>
      }
    >
      {pending ? (
        <div
          className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-6 pt-7"
          aria-busy="true"
        >
          <div className="h-10 w-48 animate-pulse rounded-xl bg-pb-surface-3" />
          <div className="h-16 animate-pulse rounded-xl bg-pb-surface-3" />
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-12 animate-pulse rounded-[14px] bg-pb-surface-3" />
          ))}
        </div>
      ) : failed || !question ? (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center" role="alert">
          <p className="text-[15px] font-bold text-pb-ink">
            We couldn&apos;t load the Diagnostic. Check your connection and try again.
          </p>
          <PbButton
            variant="secondary"
            onClick={() => {
              void sessionQuery.refetch();
              void itemsQuery.refetch();
            }}
          >
            Retry
          </PbButton>
        </div>
      ) : (
        <ExamMcqQuestion
          domainCode={areaCodeById.get(question.id) ?? null}
          eyebrow={question.topic}
          questionNumber={currentIndex + 1}
          typeLabel="Multiple choice"
          points={pointsById.get(question.id) ?? 0}
          prompt={question.prompt}
          options={question.options}
          selectedOptionId={answers[question.id] ?? null}
          onSelect={(optionId) =>
            setAnswers((previous) => ({ ...previous, [question.id]: optionId }))
          }
          flagged={flaggedIds.has(question.id)}
          onToggleFlag={() => toggleFlag(question.id)}
          zoomLevel={zoom}
          onPrevious={() => jumpTo(currentIndex - 1)}
          onNext={() => jumpTo(currentIndex + 1)}
          isFirst={currentIndex === 0}
          isLast={isLast}
        />
      )}

      <PbDialog
        open={finishOpen}
        onClose={() => (finishing ? undefined : setFinishOpen(false))}
        title="Finish this session?"
        description={
          unansweredCount > 0
            ? `You have ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'}. Your results build your first study plan from what you've answered.`
            : 'Your results build your first study plan.'
        }
        footer={
          <>
            <PbButton variant="secondary" disabled={finishing} onClick={() => setFinishOpen(false)}>
              Keep going
            </PbButton>
            <PbButton variant="green" busy={finishing} onClick={() => void finish()}>
              {finishing ? 'Finishing…' : 'Finish session'}
            </PbButton>
          </>
        }
      />
    </ExamShell>
  );
}
