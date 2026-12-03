'use client';

import type {
  MockExamAnswer,
  MockExamMeta,
  MockExamQuestion as MockExamQuestionData,
  PracticalCodeLanguage,
} from '@topsprep/types';
import { PRACTICAL_CODE_LANGUAGES } from '@topsprep/types';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createFlushRegistry } from '../diagram/flush-registry';
import type { QuestionReport } from '../shared/ReportQuestionLink';
import { EXAM_DEFAULT_ZOOM } from '../exam/ExamZoomControl';
import { useExamTools } from '../exam/useExamTools';
import { MockExamHeader } from './MockExamHeader';
import { MockExamLayout, MockExamLayoutError, MockExamLayoutSkeleton } from './MockExamLayout';
import { MockExamExitModal, MockExamSubmitModal } from './MockExamModals';
import { MockExamModuleTabs } from './MockExamModuleTabs';
import type { AnswerSaveState } from './MockExamQuestionPanels';
import { MockExamQuestion } from './MockExamQuestionPanels';
import { groupQuestionsBySubject, MockExamSidebar } from './MockExamSidebar';

const AUTOSAVE_DEBOUNCE_MS = 600;

/** A saved language string narrowed to a supported one — python when missing or unknown. */
function asCodeLanguage(value: string | undefined): PracticalCodeLanguage {
  return (PRACTICAL_CODE_LANGUAGES as readonly string[]).includes(value ?? '')
    ? (value as PracticalCodeLanguage)
    : 'python';
}

export interface MockExamShellProps {
  /** Mirrors TanStack Query's `status` for the attempt fetch — the shell renders a matching
   *  layout-shaped skeleton or an error-plus-retry panel instead of the real content. */
  readonly status: 'pending' | 'error' | 'success';
  readonly error?: Error | null;
  readonly onRetry: () => void;

  readonly meta: MockExamMeta;
  readonly questions: MockExamQuestionData[];
  /** Keyed by question id — absent entries are unanswered. */
  readonly answers: Record<string, MockExamAnswer>;
  readonly flaggedQuestionIds: readonly string[];
  readonly remainingSeconds: number;

  /** Fires (already debounced by this shell) whenever the current question's answer settles. */
  readonly onAnswerChange: (
    questionId: string,
    value: string,
    language?: PracticalCodeLanguage,
  ) => void;
  /** Save status of the question currently being edited — drives the "Saving…/Saved" indicator. */
  readonly answerSaveState: AnswerSaveState;
  readonly onToggleFlag: (questionId: string) => void;

  readonly onExitConfirmed: () => void;
  readonly onSubmitExam: () => void;
  readonly submitting: boolean;

  /** Runs scratch code for the footer's Compiler tool and resolves to the text to show as its
   *  output. Never tied to a question or graded. */
  readonly runScratchCode: (language: string, sourceCode: string) => Promise<string>;
  /** Sends a "Report this question" report for the given question; the link is hidden when
   *  omitted. */
  readonly onReportQuestion?: (
    questionId: string,
    questionNumber: number,
    report: QuestionReport,
  ) => Promise<void>;
}

/**
 * @description The Mock Exam test interface (prototype `isExam`, mock mode; SCREEN_SPECS.md §S8):
 * header (timer, zoom, test date, session no.), the left question list + tracking table, the
 * dotted problem-solving area, the right-edge M1–M4 tabs, and a footer with the Diagram tool
 * (docked under the question area), Previous/Next and End session — laid out by the shared
 * `<MockExamLayout />` (the Simulation Exam uses the same frame). Owns the current index, text size, the
 * exit/submit dialogs and the debounced autosave draft for the question on screen. End session submits
 * straight away when everything is answered and asks first otherwise. Answer persistence, flag persistence, and
 * submission are all delegated to the caller via props — this component never calls an API
 * directly.
 */
export function MockExamShell({
  status,
  error,
  onRetry,
  meta,
  questions,
  answers,
  flaggedQuestionIds,
  remainingSeconds,
  onAnswerChange,
  answerSaveState,
  onToggleFlag,
  onExitConfirmed,
  onSubmitExam,
  submitting,
  runScratchCode,
  onReportQuestion,
}: MockExamShellProps): React.JSX.Element {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(EXAM_DEFAULT_ZOOM);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [draft, setDraft] = useState('');
  // Code answers only: the language the draft is saved with.
  const [draftLanguage, setDraftLanguage] = useState<PracticalCodeLanguage>('python');
  const tools = useExamTools(runScratchCode, ['diagram']);

  const debounceHandle = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The diagram canvas registers here so a submit can force out an edit still inside its debounce.
  const diagramFlush = useRef(createFlushRegistry()).current;
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex] as MockExamQuestionData | undefined;
  const groups = useMemo(() => groupQuestionsBySubject(questions), [questions]);

  // Only actually saves if there's a pending debounced edit — navigating away from a question
  // nobody touched must not re-save its unchanged value (that would needlessly flip the save
  // indicator to "Saved" for a question the student never answered).
  const flushPendingSave = (questionId: string, value: string): void => {
    if (!debounceHandle.current) return;
    clearTimeout(debounceHandle.current);
    debounceHandle.current = null;
    onAnswerChange(questionId, value, languageFor(questionId));
  };

  /** Hands over every edit still waiting to be saved — the typed draft and the diagram canvas's
   *  debounced edit — so a submit never leaves the student's last change behind. */
  function flushEverythingPending(): void {
    if (currentQuestion) flushPendingSave(currentQuestion.id, draft);
    diagramFlush.flushAll();
  }

  /** Only code answers carry a language — `undefined` for every other type. */
  function languageFor(questionId: string): PracticalCodeLanguage | undefined {
    return questions.find((question) => question.id === questionId)?.type === 'code'
      ? draftLanguage
      : undefined;
  }

  // Re-sync the draft whenever the visible question changes, and flush any not-yet-fired
  // autosave for the question being left so a fast Next/Previous never drops an edit. Also resets
  // the displayed save indicator to idle, since `answerSaveState` reflects the parent's mutation
  // status globally — without this, a previous question's "Saved" would flash on a fresh,
  // untouched question until this one triggers its own save.
  const [displaySaveState, setDisplaySaveState] = useState<AnswerSaveState>('idle');
  useEffect(() => {
    if (!currentQuestion) return;
    setDraft(answers[currentQuestion.id]?.value ?? '');
    setDraftLanguage(asCodeLanguage(answers[currentQuestion.id]?.language));
    setDisplaySaveState('idle');
    return () => {
      if (debounceHandle.current) clearTimeout(debounceHandle.current);
    };
  }, [currentQuestion?.id]);

  useEffect(() => {
    setDisplaySaveState(answerSaveState);
  }, [answerSaveState]);

  // Time's up: hand over any unsaved edit now. This child effect runs before the parent's
  // auto-submit effect in the same commit, so the edit is queued before the submit flushes.
  useEffect(() => {
    if (remainingSeconds === 0) flushEverythingPending();
  }, [remainingSeconds]);

  if (status === 'pending') return <MockExamLayoutSkeleton />;
  if (status === 'error') {
    return <MockExamLayoutError error={error ?? null} onRetry={onRetry} />;
  }
  if (!currentQuestion) return <MockExamLayoutSkeleton />;

  const answeredIndexes = new Set(
    questions.reduce<number[]>((indexes, question, index) => {
      if ((answers[question.id]?.value ?? '').trim().length > 0) indexes.push(index);
      return indexes;
    }, []),
  );
  const flaggedIndexes = new Set(
    questions.reduce<number[]>((indexes, question, index) => {
      if (flaggedQuestionIds.includes(question.id)) indexes.push(index);
      return indexes;
    }, []),
  );
  const unansweredCount = totalQuestions - answeredIndexes.size;

  function jumpTo(index: number): void {
    const clamped = Math.max(0, Math.min(totalQuestions - 1, index));
    if (clamped === currentIndex || !currentQuestion) return;
    flushPendingSave(currentQuestion.id, draft);
    setCurrentIndex(clamped);
  }

  function handleDraftChange(value: string): void {
    setDraft(value);
    if (!currentQuestion) return;
    if (debounceHandle.current) clearTimeout(debounceHandle.current);
    debounceHandle.current = setTimeout(() => {
      debounceHandle.current = null;
      onAnswerChange(currentQuestion.id, value, languageFor(currentQuestion.id));
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  /** A language switch saves straight away, together with the code as it stands. */
  function handleLanguageChange(language: PracticalCodeLanguage): void {
    setDraftLanguage(language);
    if (!currentQuestion) return;
    if (debounceHandle.current) clearTimeout(debounceHandle.current);
    debounceHandle.current = null;
    onAnswerChange(currentQuestion.id, draft, language);
  }

  function handleSubmitConfirmed(): void {
    flushEverythingPending();
    onSubmitExam();
  }

  function requestFinish(): void {
    if (unansweredCount > 0) {
      setSubmitModalOpen(true);
      return;
    }
    handleSubmitConfirmed();
  }

  return (
    <MockExamLayout
      header={
        <MockExamHeader
          remainingSeconds={remainingSeconds}
          totalSeconds={meta.totalSeconds}
          startedAt={meta.startedAt}
          sessionNumber={meta.sessionNumber}
          zoomLevel={zoomLevel}
          onZoomChange={setZoomLevel}
          onExit={() => setExitModalOpen(true)}
        />
      }
      sidebar={
        <MockExamSidebar
          questions={questions}
          groups={groups}
          currentIndex={currentIndex}
          answeredIndexes={answeredIndexes}
          flaggedIndexes={flaggedIndexes}
          onJumpTo={jumpTo}
        />
      }
      moduleTabs={
        <MockExamModuleTabs
          groups={groups}
          activeCode={currentQuestion.subjectCode}
          onSelect={(group) => jumpTo(group.indexes[0] ?? 0)}
        />
      }
      areaLabel={`${currentQuestion.subjectCode} · ${currentQuestion.subjectName}`}
      docks={tools.docks}
      footerTools={tools.buttons}
      currentIndex={currentIndex}
      totalQuestions={totalQuestions}
      onJumpTo={jumpTo}
      onFinish={requestFinish}
      finishing={submitting}
      overlays={
        <>
          {tools.popover}

          <MockExamExitModal
            open={exitModalOpen}
            onClose={() => setExitModalOpen(false)}
            onConfirm={() => {
              setExitModalOpen(false);
              onExitConfirmed();
            }}
          />

          <MockExamSubmitModal
            open={submitModalOpen}
            onClose={() => setSubmitModalOpen(false)}
            onConfirm={handleSubmitConfirmed}
            unansweredCount={unansweredCount}
            submitting={submitting}
          />
        </>
      }
    >
      <MockExamQuestion
        key={currentQuestion.id}
        question={currentQuestion}
        number={currentIndex + 1}
        onReportQuestion={
          onReportQuestion
            ? (report) => onReportQuestion(currentQuestion.id, currentIndex + 1, report)
            : undefined
        }
        value={draft}
        onChange={handleDraftChange}
        saveState={displaySaveState}
        onDiagramChange={(questionId, xml) => onAnswerChange(questionId, xml)}
        registerDiagramFlush={diagramFlush.register}
        language={draftLanguage}
        onLanguageChange={handleLanguageChange}
        flagged={flaggedQuestionIds.includes(currentQuestion.id)}
        onToggleFlag={() => onToggleFlag(currentQuestion.id)}
        zoomLevel={zoomLevel}
      />
    </MockExamLayout>
  );
}
