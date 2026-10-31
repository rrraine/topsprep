'use client';

import type {
  ExplanationRequest,
  ExplanationResult,
  PracticeMcqQuestion,
  PracticeQuestionNavItem,
  PracticeSelfAssessment,
} from '@topsprep/types';
import { useEffect, useRef, useState } from 'react';
import { CheckIcon } from '../icons/CheckIcon';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { CircleCheckIcon } from '../icons/CircleCheckIcon';
import { ExternalLinkIcon } from '../icons/ExternalLinkIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { XIcon } from '../icons/XIcon';
import { AiExplanationPanel, type AiExplanationStatus } from '../shared/AiExplanationPanel';
import { QuestionBottomNav } from '../shared/QuestionBottomNav';
import { SaveIndicator, type AnswerSaveState } from '../shared/SaveIndicator';
import { ExampleCodeBlock } from './ExampleCodeBlock';
import { PracticeZenExitModal } from './PracticeZenExitModal';
import { PracticeZenHeader, type QuestionDotStatus } from './PracticeZenHeader';
import { PracticeZenSessionSidebar } from './PracticeZenSessionSidebar';
import { QuestionHeaderCard } from './QuestionHeaderCard';

const NOTES_DEBOUNCE_MS = 600;

const SELF_ASSESSMENT_OPTIONS: { value: PracticeSelfAssessment; label: string }[] = [
  { value: 'learning', label: 'Learning' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'mastered', label: 'Mastered' },
];

type FeedbackTab = 'rationale' | 'notes';

export interface McqPracticeProps {
  /** Mirrors TanStack Query's `status` for the question fetch. */
  readonly status: 'pending' | 'error' | 'success';
  readonly error?: Error | null;
  readonly onRetry: () => void;

  readonly sessionTitle: string;
  /** e.g. "Zen Mode" or "Study Area". */
  readonly modeLabel: string;
  readonly sessionNumber: number;
  readonly questions: readonly PracticeQuestionNavItem[];
  /** One entry per question, in `questions` order — the top bar's dot strip. */
  readonly questionStatuses: readonly QuestionDotStatus[];
  /** The current question's point value, for the header card's "Multiple choice · N pts" chip.
   *  `0` renders just the type, no points segment. */
  readonly currentMaxPoints: number;
  readonly currentIndex: number;
  readonly answeredQuestionIds: readonly string[];
  readonly flaggedQuestionIds: readonly string[];

  readonly question: PracticeMcqQuestion;
  /** `null` until the student picks an option — once set, the option is locked (no changing your
   *  answer after seeing correctness, same as most practice-quiz UX). */
  readonly selectedOptionId: string | null;
  readonly onSelectOption: (optionId: string) => void;
  /** Status of the option-select save — options don't need debouncing (a click is already a
   *  discrete, final choice), so this reflects the mutation directly. */
  readonly answerSaveState: AnswerSaveState;

  readonly notesValue: string;
  readonly onNotesChange: (value: string) => void;
  readonly notesSaveState: AnswerSaveState;

  readonly flagged: boolean;
  readonly onToggleFlag: () => void;

  readonly selfAssessment: PracticeSelfAssessment | null;
  readonly onSelfAssessmentChange: (value: PracticeSelfAssessment) => void;

  /** Fetches a short, personalized AI explanation of the correct answer (SP1-86, AI Gateway).
   *  Called once per question, the first time its answer is revealed. */
  readonly onExplainAnswer: (request: ExplanationRequest) => Promise<ExplanationResult>;

  /** Server-graded sessions only: called when the student opens "Reveal Answer" before picking
   *  an option, so the host can fetch the key (and record the peek). While the key isn't known
   *  yet — `question.correctOptionId === ''` — no correctness colors or rationale are shown;
   *  they appear once the host fills the key in. Omit for client-graded (placeholder) data. */
  readonly onRevealRequested?: () => void;

  readonly onJumpTo: (index: number) => void;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onExitConfirmed: () => void;

  /** A TARGETED session's "Check answers: At the end" setting (Standards §6.17) — when `false`,
   *  the Reveal Answer accordion and the options' correctness colors stay hidden for the whole
   *  attempt, even after answering; feedback first appears on the Results page. Defaults to
   *  `true` (today's always-reveal behavior) for every other mode/setting. */
  readonly revealFeedback?: boolean;
  /** Forwarded to `<PracticeZenHeader>` — see its own prop doc. */
  readonly remainingSeconds?: number | null;

  /** The Results page's read-only question view (Standards §6.18) — options are locked (always
   *  disabled, pre-filled from the stored answer via `selectedOptionId`), the session-nav sidebar
   *  is hidden, and the correct-answer panel is always open with no toggle. Defaults to `false`
   *  (today's live-session behavior). */
  readonly readOnly?: boolean;
  /** Read-only only: renders a floating "Back to results" button (Standards §6.18). */
  readonly onBackToResults?: () => void;
}

/**
 * @description Study Area/Zen Mode's MCQ template (Figma 520:1545 base/attempt state, 520:215
 * feedback/Rationale state, 520:1329 feedback/Notes state — one screen, not three routes; despite
 * the "(Exam)" name on the second frame, its sidebar/copy confirm it's Practice/Zen, not Mock
 * Exam). Owns the attempt → feedback → notes UI state (reveal open/closed, active tab,
 * direction-aware transition, exit modal, session-nav drawer) and the debounced autosave draft
 * for the private notes field — selecting an option has no draft/debounce of its own, since a
 * click is already final.
 *
 * Selecting an option both saves it (via `onSelectOption`) and reveals feedback immediately,
 * locking the option list; the "Reveal Answer" trigger also lets a student peek at the correct
 * answer before picking (as in Figma's base frame), which highlights only the correct option
 * (never red) since nothing wrong has been picked yet. Once answered, correctness colors on the
 * option rows persist even if the explanation panel below is collapsed again — collapsing only
 * hides the panel, not the fact you got it right or wrong.
 */
export function McqPractice({
  status,
  error,
  onRetry,
  sessionTitle,
  modeLabel,
  sessionNumber,
  questions,
  questionStatuses,
  currentMaxPoints,
  currentIndex,
  answeredQuestionIds,
  flaggedQuestionIds,
  question,
  selectedOptionId,
  onSelectOption,
  answerSaveState,
  notesValue,
  onNotesChange,
  notesSaveState,
  flagged,
  onToggleFlag,
  selfAssessment,
  onSelfAssessmentChange,
  onExplainAnswer,
  onRevealRequested,
  onJumpTo,
  onPrevious,
  onNext,
  onExitConfirmed,
  revealFeedback = true,
  remainingSeconds = null,
  readOnly = false,
  onBackToResults,
}: McqPracticeProps): React.JSX.Element {
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [revealed, setRevealed] = useState(() => readOnly);
  const [activeTab, setActiveTab] = useState<FeedbackTab>('rationale');
  const [explainStatus, setExplainStatus] = useState<AiExplanationStatus>('idle');
  const [explanation, setExplanation] = useState<string | null>(null);

  const [notesDraft, setNotesDraft] = useState('');
  const [displayNotesSaveState, setDisplayNotesSaveState] = useState<AnswerSaveState>('idle');
  const [displayAnswerSaveState, setDisplayAnswerSaveState] = useState<AnswerSaveState>('idle');

  const notesDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousIndex = useRef(currentIndex);
  /** Question id already explained (or currently being explained) — a ref rather than state so
   *  the per-question reset effect below can read it synchronously right after resetting, without
   *  racing React's batched state updates. */
  const explainedQuestionId = useRef<string | null>(null);

  const totalQuestions = questions.length;
  const answeredSet = new Set(answeredQuestionIds);
  const flaggedSet = new Set(flaggedQuestionIds);
  const hasAnswered = selectedOptionId !== null;
  /** `false` while a server-graded answer key is still in flight (see `onRevealRequested`). */
  const keyKnown = question.correctOptionId !== '';

  // Re-sync the notes draft and reset per-question UI state (reveal/tab) whenever the question
  // changes — a previously-answered question re-opens already revealed, since its correctness is
  // already known and hiding it on revisit wouldn't help. Flushes any not-yet-fired notes
  // autosave for the question being left, only if there's actually a pending debounce.
  useEffect(() => {
    if (notesDebounce.current) {
      clearTimeout(notesDebounce.current);
      notesDebounce.current = null;
      onNotesChange(notesDraft);
    }
    setNotesDraft(notesValue);
    setDisplayNotesSaveState('idle');
    setDisplayAnswerSaveState('idle');
    setRevealed(readOnly || selectedOptionId !== null);
    setActiveTab('rationale');
    setExplainStatus('idle');
    setExplanation(null);
    if (!readOnly && selectedOptionId !== null) requestExplanation(selectedOptionId);
    if (previousIndex.current !== currentIndex) {
      setDirection(currentIndex > previousIndex.current ? 'forward' : 'backward');
      previousIndex.current = currentIndex;
    }
    return () => {
      if (notesDebounce.current) clearTimeout(notesDebounce.current);
    };
  }, [question.id]);

  useEffect(() => {
    setDisplayNotesSaveState(notesSaveState);
  }, [notesSaveState]);

  // The AI explanation needs the correct answer — when the key arrives after the pick (server
  // grading), request it then instead of at click time.
  useEffect(() => {
    if (keyKnown && selectedOptionId !== null) requestExplanation(selectedOptionId);
  }, [question.correctOptionId]);

  useEffect(() => {
    setDisplayAnswerSaveState(answerSaveState);
  }, [answerSaveState]);

  if (status === 'pending') return <McqPracticeSkeleton />;
  if (status === 'error') {
    return <McqPracticeError error={error ?? null} onRetry={onRetry} />;
  }

  function handleNotesDraftChange(value: string): void {
    setNotesDraft(value);
    if (notesDebounce.current) clearTimeout(notesDebounce.current);
    notesDebounce.current = setTimeout(() => {
      notesDebounce.current = null;
      onNotesChange(value);
    }, NOTES_DEBOUNCE_MS);
  }

  function handleSelectOption(optionId: string): void {
    if (readOnly || hasAnswered) return;
    setRevealed(true);
    onSelectOption(optionId);
    if (keyKnown) requestExplanation(optionId);
  }

  /** Fetches the AI Gateway explanation once per question (guarded by a ref, not `explainStatus`
   *  state, since this can run in the same tick as the per-question effect's own state reset —
   *  see `explainedQuestionId`'s doc comment). No-ops until the student has actually answered. */
  function requestExplanation(answeredOptionId: string): void {
    if (explainedQuestionId.current === question.id) return;
    explainedQuestionId.current = question.id;

    const correctAnswer = question.options.find(
      (option) => option.id === question.correctOptionId,
    )?.text;
    const studentAnswer = question.options.find((option) => option.id === answeredOptionId)?.text;

    setExplainStatus('loading');
    onExplainAnswer({
      itemId: question.id,
      itemType: 'multiple-choice',
      question: question.prompt,
      correctAnswer,
      studentAnswer: studentAnswer ?? '',
    })
      .then((result) => {
        setExplanation(result.explanation);
        setExplainStatus('loaded');
      })
      .catch(() => {
        setExplanation("We couldn't load an explanation right now. Please try again in a moment.");
        setExplainStatus('loaded');
      });
  }

  const showColors = revealFeedback && (revealed || hasAnswered) && keyKnown;
  const correctOption = question.options.find((option) => option.id === question.correctOptionId);
  const wrongOptions = question.options.filter((option) => option.id !== question.correctOptionId);
  const panelTransitionClass =
    direction === 'forward'
      ? 'motion-safe:animate-[question-panel-in-forward_180ms_ease-out]'
      : 'motion-safe:animate-[question-panel-in-backward_180ms_ease-out]';

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface">
      <PracticeZenHeader
        modeLabel={modeLabel}
        currentIndex={currentIndex}
        questionStatuses={questionStatuses}
        onExit={() => setExitModalOpen(true)}
        onOpenSessionNav={readOnly ? undefined : () => setDrawerOpen(true)}
        answeredCount={answeredSet.size}
        remainingSeconds={remainingSeconds}
        readOnlyLabel={
          readOnly ? `Read-only · Q${currentIndex + 1} of ${totalQuestions}` : undefined
        }
      />

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <div className="flex flex-1 justify-center px-4 py-6 sm:px-6 sm:py-8">
            <div className="flex w-full max-w-[1000px] flex-col">
              <div key={question.id} className={panelTransitionClass}>
                <QuestionHeaderCard
                  categoryLabel={question.topic}
                  questionNumber={currentIndex + 1}
                  typeAndPointsLabel={`Multiple choice${currentMaxPoints > 0 ? ` · ${currentMaxPoints} pts` : ''}`}
                  flagged={flagged}
                  onToggleFlag={onToggleFlag}
                  readOnly={readOnly}
                />

                <div className="mt-2 flex items-center gap-2">
                  {question.isTeacherReviewed ? (
                    <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-pb-green-700">
                      <CircleCheckIcon className="size-2.5" />
                      Teacher-Reviewed
                    </span>
                  ) : null}
                  <div className="flex-1" />
                  <SaveIndicator state={displayAnswerSaveState} />
                </div>

                <p className="mt-4 text-base font-semibold whitespace-pre-line text-pb-ink sm:text-[17px]">
                  {question.prompt}
                </p>

                {question.context?.type === 'text' ? (
                  <ExampleCodeBlock code={question.context.markdown} className="mt-5" />
                ) : null}

                <div className="mt-6 flex flex-col gap-6 rounded-2xl border border-pb-border bg-pb-surface p-6 sm:p-7">
                  <div className="flex flex-col gap-2.5">
                    {question.options.map((option) => {
                      const isCorrect = showColors && option.id === question.correctOptionId;
                      const isIncorrectSelected =
                        showColors &&
                        option.id === selectedOptionId &&
                        option.id !== question.correctOptionId;

                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => handleSelectOption(option.id)}
                          disabled={readOnly || hasAnswered}
                          aria-pressed={option.id === selectedOptionId}
                          className={`flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors duration-150 active:scale-[0.99] disabled:active:scale-100 ${
                            isCorrect
                              ? 'border-pb-green-300 bg-pb-green-50'
                              : isIncorrectSelected
                                ? 'border-pb-red-300 bg-pb-red-50'
                                : hasAnswered
                                  ? 'border-pb-border cursor-default'
                                  : 'border-pb-border hover:border-pb-border-strong hover:bg-pb-surface-2 cursor-pointer'
                          }`}
                        >
                          <span
                            className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors duration-150 ${
                              isCorrect
                                ? 'border-pb-green-700 bg-pb-green-700 text-pb-surface'
                                : isIncorrectSelected
                                  ? 'border-pb-red-600 bg-pb-red-600 text-pb-surface'
                                  : 'border-pb-border-strong text-pb-faint'
                            }`}
                          >
                            {isCorrect ? (
                              <CheckIcon className="size-2.5" />
                            ) : isIncorrectSelected ? (
                              <XIcon className="size-2.5" />
                            ) : (
                              option.id
                            )}
                          </span>
                          <span
                            className={`text-sm ${
                              isCorrect
                                ? 'font-medium text-pb-green-700'
                                : isIncorrectSelected
                                  ? 'font-medium text-pb-red-700'
                                  : 'text-pb-ink'
                            }`}
                          >
                            {option.text}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {readOnly ? (
                  <div className="mt-4 overflow-hidden rounded-xl border border-pb-green-200 bg-pb-surface">
                    <div className="p-5">
                      {!keyKnown ? (
                        <p className="text-sm text-pb-faint">Checking your answer…</p>
                      ) : (
                        <RationaleTab
                          question={question}
                          correctOptionText={correctOption?.text ?? ''}
                          wrongOptions={wrongOptions}
                          selfAssessment={null}
                          onSelfAssessmentChange={() => undefined}
                          explainStatus="idle"
                          explanation={null}
                        />
                      )}
                    </div>
                  </div>
                ) : revealFeedback ? (
                  <div className="mt-4 flex flex-col">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !revealed;
                        setRevealed(next);
                        if (next && selectedOptionId === null && !keyKnown) onRevealRequested?.();
                        if (next && selectedOptionId !== null && keyKnown) {
                          requestExplanation(selectedOptionId);
                        }
                      }}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors duration-150 active:scale-[0.99] ${
                        revealed
                          ? 'border-pb-green-300 bg-pb-green-50'
                          : 'border-dashed border-pb-border hover:border-pb-border-strong'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <InfoIcon
                          className={`size-3.5 ${revealed ? 'text-pb-green-700' : 'text-pb-faint'}`}
                        />
                        <span
                          className={`text-sm font-medium ${revealed ? 'text-pb-green-700' : 'text-pb-faint'}`}
                        >
                          {revealed ? 'Hide Answer & Explanation' : 'Reveal Answer'}
                        </span>
                      </span>
                      <ChevronDownIcon
                        className={`size-3.5 shrink-0 text-pb-faint transition-transform duration-150 ${revealed ? '-rotate-180 text-pb-green-700' : ''}`}
                      />
                    </button>

                    {revealed ? (
                      <div className="mt-2 overflow-hidden rounded-xl border border-pb-green-200 bg-pb-surface">
                        <div className="relative flex border-b border-pb-border">
                          <button
                            type="button"
                            onClick={() => setActiveTab('rationale')}
                            className={`flex-1 py-2.5 text-xs font-semibold capitalize transition-colors duration-150 ${
                              activeTab === 'rationale'
                                ? 'text-pb-green-700'
                                : 'text-pb-faint hover:text-pb-ink'
                            }`}
                          >
                            Rationale
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('notes')}
                            className={`flex-1 py-2.5 text-xs font-semibold capitalize transition-colors duration-150 ${
                              activeTab === 'notes'
                                ? 'text-pb-green-700'
                                : 'text-pb-faint hover:text-pb-ink'
                            }`}
                          >
                            Notes
                          </button>
                          <div
                            className="absolute bottom-0 left-0 h-[1.75px] w-1/2 bg-pb-green-700 transition-transform duration-150 ease-out motion-reduce:transition-none"
                            style={{
                              transform:
                                activeTab === 'notes' ? 'translateX(100%)' : 'translateX(0)',
                            }}
                          />
                        </div>

                        <div
                          key={activeTab}
                          className="p-5 motion-safe:animate-[fade-in_150ms_ease-out]"
                        >
                          {activeTab === 'rationale' && !keyKnown ? (
                            <p className="text-sm text-pb-faint">Checking your answer…</p>
                          ) : activeTab === 'rationale' ? (
                            <RationaleTab
                              question={question}
                              correctOptionText={correctOption?.text ?? ''}
                              wrongOptions={wrongOptions}
                              selfAssessment={selfAssessment}
                              onSelfAssessmentChange={onSelfAssessmentChange}
                              explainStatus={explainStatus}
                              explanation={explanation}
                            />
                          ) : (
                            <NotesTab
                              questionId={question.id}
                              value={notesDraft}
                              onChange={handleNotesDraftChange}
                              saveState={displayNotesSaveState}
                            />
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <QuestionBottomNav
                currentIndex={currentIndex}
                totalQuestions={totalQuestions}
                onPrevious={onPrevious}
                onNext={onNext}
              />
            </div>
          </div>
        </div>

        {readOnly ? null : (
          <PracticeZenSessionSidebar
            sessionTitle={sessionTitle}
            modeLabel={modeLabel}
            sessionNumber={sessionNumber}
            questions={questions}
            currentQuestionId={question.id}
            answeredQuestionIds={answeredSet}
            flaggedQuestionIds={flaggedSet}
            onJumpTo={(questionId) => {
              const index = questions.findIndex((item) => item.id === questionId);
              if (index !== -1) onJumpTo(index);
            }}
            onExit={() => setExitModalOpen(true)}
            drawerOpen={drawerOpen}
            onDrawerClose={() => setDrawerOpen(false)}
          />
        )}
      </div>

      {readOnly && onBackToResults ? (
        <button
          type="button"
          onClick={onBackToResults}
          className="fixed bottom-6 right-6 z-20 rounded-full bg-pb-green-700 px-5 py-3 text-sm font-semibold text-pb-surface shadow-[var(--pb-shadow-pop)] transition-colors duration-150 hover:bg-pb-green-800 active:scale-95"
        >
          Back to results
        </button>
      ) : null}

      <PracticeZenExitModal
        open={exitModalOpen}
        unansweredCount={totalQuestions - answeredSet.size}
        onClose={() => setExitModalOpen(false)}
        onConfirm={() => {
          setExitModalOpen(false);
          onExitConfirmed();
        }}
      />
    </div>
  );
}

function RationaleTab({
  question,
  correctOptionText,
  wrongOptions,
  selfAssessment,
  onSelfAssessmentChange,
  explainStatus,
  explanation,
}: {
  question: PracticeMcqQuestion;
  correctOptionText: string;
  wrongOptions: { id: string; text: string }[];
  selfAssessment: PracticeSelfAssessment | null;
  onSelfAssessmentChange: (value: PracticeSelfAssessment) => void;
  explainStatus: AiExplanationStatus;
  explanation: string | null;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-pb-green-700 text-pb-surface">
          <CheckIcon className="size-2.5" />
        </span>
        <p className="text-xs font-bold tracking-[0.3px] text-pb-ink uppercase">
          Correct: {question.correctOptionId} — {correctOptionText}
        </p>
      </div>

      <AiExplanationPanel status={explainStatus} explanation={explanation} />

      {wrongOptions.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-pb-border">
          <div className="border-b border-pb-border bg-pb-surface-2 px-3 py-2">
            <p className="text-[10px] font-bold tracking-wider text-pb-faint uppercase">
              Why the other options are wrong
            </p>
          </div>
          <div className="flex flex-col">
            {wrongOptions.map((option, index) => (
              <div
                key={option.id}
                className={`flex gap-2.5 px-3 py-2.5 ${
                  index !== wrongOptions.length - 1 ? 'border-b border-pb-surface-2' : ''
                }`}
              >
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-pb-red-50 text-[10px] font-bold text-pb-red-600">
                  {option.id}
                </span>
                <p className="text-xs text-pb-muted">
                  {option.text} —{' '}
                  {question.wrongOptionReasons[option.id] ?? 'Not the correct answer.'}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {question.referenceLessonUrl ? (
        <a
          href={question.referenceLessonUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-fit items-center gap-1.5 text-xs font-semibold text-pb-green-700 transition-opacity duration-150 hover:opacity-75"
        >
          <ExternalLinkIcon className="size-3" />
          View reference lesson
        </a>
      ) : null}

      {question.isTeacherReviewed && question.reviewer ? (
        <div className="flex items-center gap-3 rounded-xl border border-pb-green-200 bg-pb-green-50 p-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pb-green-100">
            <p className="text-xs font-bold text-pb-green-700">{question.reviewer.initials}</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-pb-ink">{question.reviewer.name}</p>
            <p className="text-[10px] text-pb-faint">{question.reviewer.subtitle}</p>
          </div>
          <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold text-pb-green-700">
            <CircleCheckIcon className="size-3" />
            Teacher-Reviewed
          </span>
        </div>
      ) : null}

      <div>
        <p className="text-[10px] font-semibold tracking-wider text-pb-faint uppercase">
          Self-assessment
        </p>
        <div className="mt-2 flex gap-1.5">
          {SELF_ASSESSMENT_OPTIONS.map((option) => {
            const selected = selfAssessment === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onSelfAssessmentChange(option.value)}
                aria-pressed={selected}
                className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-95 ${
                  selected
                    ? 'bg-pb-green-700 text-pb-surface'
                    : 'bg-pb-surface-3 text-pb-faint hover:bg-pb-border'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function NotesTab({
  questionId,
  value,
  onChange,
  saveState,
}: {
  questionId: string;
  value: string;
  onChange: (value: string) => void;
  saveState: AnswerSaveState;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label htmlFor={`notes-${questionId}`} className="text-xs text-pb-faint">
          Your private notes for this question:
        </label>
        <SaveIndicator state={saveState} />
      </div>
      <textarea
        id={`notes-${questionId}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Add a personal note..."
        rows={4}
        className="w-full resize-none rounded-xl border border-pb-border px-4 py-3 text-sm text-pb-ink outline-none transition-colors duration-150 placeholder:text-pb-faint focus:border-pb-ink"
      />
    </div>
  );
}

function McqPracticeSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface" aria-busy="true">
      <div className="flex w-full shrink-0 items-center gap-3 border-b border-pb-border bg-pb-surface/95 px-4 py-2.5 sm:px-6">
        <div className="h-6 w-32 shrink-0 animate-pulse rounded bg-pb-surface-3" />
        <div className="h-1.5 flex-1 animate-pulse rounded-full bg-pb-surface-3" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 justify-center px-4 py-8 sm:px-6">
          <div className="flex w-full max-w-[1000px] flex-col gap-5">
            <div className="flex flex-col gap-5 rounded-2xl border border-pb-border bg-pb-surface p-7">
              <div className="h-5 w-3/4 animate-pulse rounded bg-pb-surface-3" />
              <div className="flex flex-col gap-2.5">
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="h-12 animate-pulse rounded-xl bg-pb-surface-2" />
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="hidden w-[200px] shrink-0 border-l border-pb-border bg-pb-surface p-4 lg:block">
          <div className="h-4 w-20 animate-pulse rounded bg-pb-surface-3" />
          <div className="mt-6 grid grid-cols-5 gap-1.5">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="aspect-square animate-pulse rounded-md bg-pb-surface-3" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function McqPracticeError({
  error,
  onRetry,
}: {
  error: Error | null;
  onRetry: () => void;
}): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-pb-surface px-6 text-center">
      <p className="text-sm font-semibold text-pb-ink">Couldn&apos;t load this question</p>
      <p className="max-w-[360px] text-xs text-pb-muted">
        {error?.message ?? 'Something went wrong while reaching the practice service.'}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 rounded-xl bg-pb-green-700 px-5 py-2.5 text-sm font-semibold text-pb-surface transition-colors duration-150 hover:bg-pb-green-800 active:scale-95"
      >
        Retry
      </button>
    </div>
  );
}
