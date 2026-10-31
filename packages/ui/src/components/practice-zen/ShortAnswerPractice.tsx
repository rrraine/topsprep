'use client';

import type {
  ExplanationRequest,
  ExplanationResult,
  PracticeQuestionNavItem,
  PracticeSelfAssessment,
  PracticeShortAnswerQuestion,
} from '@topsprep/types';
import { useEffect, useRef, useState } from 'react';
import { CircleCheckIcon } from '../icons/CircleCheckIcon';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { ExternalLinkIcon } from '../icons/ExternalLinkIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { AiExplanationPanel, type AiExplanationStatus } from '../shared/AiExplanationPanel';
import { SaveIndicator, type AnswerSaveState } from '../shared/SaveIndicator';
import { QuestionBottomNav } from '../shared/QuestionBottomNav';
import { ExampleCodeBlock } from './ExampleCodeBlock';
import { PracticeZenExitModal } from './PracticeZenExitModal';
import { PracticeZenHeader, type QuestionDotStatus } from './PracticeZenHeader';
import { PracticeZenSessionSidebar } from './PracticeZenSessionSidebar';
import { QuestionHeaderCard } from './QuestionHeaderCard';

const AUTOSAVE_DEBOUNCE_MS = 600;

const SELF_ASSESSMENT_OPTIONS: { value: PracticeSelfAssessment; label: string }[] = [
  { value: 'learning', label: 'Learning' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'mastered', label: 'Mastered' },
];

type FeedbackTab = 'rationale' | 'notes';

export interface ShortAnswerPracticeProps {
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
  /** The current question's point value, for the header card's chip. `0` renders just the type. */
  readonly currentMaxPoints: number;
  readonly currentIndex: number;
  readonly answeredQuestionIds: readonly string[];
  readonly flaggedQuestionIds: readonly string[];

  readonly question: PracticeShortAnswerQuestion;
  readonly answerValue: string;
  /** Fires (already debounced by this component) whenever the answer draft settles. */
  readonly onAnswerChange: (value: string) => void;
  readonly answerSaveState: AnswerSaveState;

  readonly notesValue: string;
  readonly onNotesChange: (value: string) => void;
  readonly notesSaveState: AnswerSaveState;

  readonly flagged: boolean;
  readonly onToggleFlag: () => void;

  readonly selfAssessment: PracticeSelfAssessment | null;
  readonly onSelfAssessmentChange: (value: PracticeSelfAssessment) => void;

  /** Fetches a short, personalized AI explanation of the model answer (SP1-86, AI Gateway).
   *  Called once per question, the first time its answer is revealed. */
  readonly onExplainAnswer: (request: ExplanationRequest) => Promise<ExplanationResult>;

  /** Server-graded sessions only: called with the current draft when the student opens "Reveal
   *  Answer" while `question.modelAnswer` is still empty, so the host can grade it (or record a
   *  peek, if it's blank). The panel shows "Checking your answer…" until the model answer
   *  arrives. Omit for client-graded (placeholder) data. */
  readonly onRevealRequested?: (answer: string) => void;
  /** One-line grade shown above the model answer once graded, e.g. "Score: 6.67 / 10". */
  readonly gradeSummary?: string | null;
  /** Read-only answer box — set once the answer has been graded (it can't be resubmitted). */
  readonly answerLocked?: boolean;

  readonly onJumpTo: (index: number) => void;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onExitConfirmed: () => void;

  /** A TARGETED session's "Check answers: At the end" setting (Standards §6.17) — when `false`,
   *  the Reveal Answer accordion stays hidden for the whole attempt, even after answering;
   *  feedback first appears on the Results page. Defaults to `true` (today's always-reveal
   *  behavior) for every other mode/setting. */
  readonly revealFeedback?: boolean;
  /** Forwarded to `<PracticeZenHeader>` — see its own prop doc. */
  readonly remainingSeconds?: number | null;

  /** The Results page's read-only question view (Standards §6.18) — the answer box is locked
   *  (pre-filled from the stored answer via `answerValue`/`answerLocked`), the session-nav
   *  sidebar is hidden, and the model-answer panel is always open with no toggle. Defaults to
   *  `false` (today's live-session behavior). */
  readonly readOnly?: boolean;
  /** Read-only only: renders a floating "Back to results" button (Standards §6.18). */
  readonly onBackToResults?: () => void;
}

/**
 * @description Study Area/Zen Mode's Short Answer template (Figma 520:21 attempt state, 520:1742
 * feedback/Rationale state, 520:2017 feedback/Notes state — one screen, not three routes). Owns
 * the attempt → feedback → notes UI state (reveal open/closed, active tab, direction-aware
 * transition, exit modal, session-nav drawer) and the debounced autosave draft for both the answer
 * and the private notes field. Persistence (answer, notes, flag, self-assessment) is delegated to
 * the caller via props — this component never calls an API directly.
 *
 * Unlike Mock Exam, feedback (model answer, key points, teacher review, self-assessment) reveals
 * per item here — that's the whole point of Study Area/Zen Mode's review loop (SRS §Study
 * Area/Zen feedback model). `referenceLessonUrl`, when set, links out to the official syllabus
 * source rather than reproducing excerpt text in-app (design rule #4).
 */
export function ShortAnswerPractice({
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
  answerValue,
  onAnswerChange,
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
  gradeSummary = null,
  answerLocked = false,
  onJumpTo,
  onPrevious,
  onNext,
  onExitConfirmed,
  revealFeedback = true,
  remainingSeconds = null,
  readOnly = false,
  onBackToResults,
}: ShortAnswerPracticeProps): React.JSX.Element {
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [revealed, setRevealed] = useState(() => readOnly);
  const [activeTab, setActiveTab] = useState<FeedbackTab>('rationale');
  const [explainStatus, setExplainStatus] = useState<AiExplanationStatus>('idle');
  const [explanation, setExplanation] = useState<string | null>(null);

  const [answerDraft, setAnswerDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [displayAnswerSaveState, setDisplayAnswerSaveState] = useState<AnswerSaveState>('idle');
  const [displayNotesSaveState, setDisplayNotesSaveState] = useState<AnswerSaveState>('idle');

  const answerDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notesDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousIndex = useRef(currentIndex);
  /** Question id already explained (or currently being explained) — a ref so re-opening the
   *  reveal panel doesn't refetch for the same question. */
  const explainedQuestionId = useRef<string | null>(null);

  const totalQuestions = questions.length;
  const answeredSet = new Set(answeredQuestionIds);
  const flaggedSet = new Set(flaggedQuestionIds);

  // Re-sync drafts and reset per-question UI state (reveal/tab) whenever the question changes,
  // and flush any not-yet-fired autosave for the question being left so a fast Next/Previous
  // never drops an edit. Only flushes if there's actually a pending debounce — otherwise
  // navigating away from an untouched question would needlessly re-save its unchanged value and
  // flash a stale "Saved" indicator on the next question.
  useEffect(() => {
    if (answerDebounce.current) {
      clearTimeout(answerDebounce.current);
      answerDebounce.current = null;
      onAnswerChange(answerDraft);
    }
    if (notesDebounce.current) {
      clearTimeout(notesDebounce.current);
      notesDebounce.current = null;
      onNotesChange(notesDraft);
    }
    setAnswerDraft(answerValue);
    setNotesDraft(notesValue);
    setDisplayAnswerSaveState('idle');
    setDisplayNotesSaveState('idle');
    setRevealed(readOnly);
    setActiveTab('rationale');
    setExplainStatus('idle');
    setExplanation(null);
    if (previousIndex.current !== currentIndex) {
      setDirection(currentIndex > previousIndex.current ? 'forward' : 'backward');
      previousIndex.current = currentIndex;
    }
    return () => {
      if (answerDebounce.current) clearTimeout(answerDebounce.current);
      if (notesDebounce.current) clearTimeout(notesDebounce.current);
    };
  }, [question.id]);

  useEffect(() => {
    setDisplayAnswerSaveState(answerSaveState);
  }, [answerSaveState]);

  // Server grading fills the model answer in after the reveal click — explain it then.
  useEffect(() => {
    if (revealed && question.modelAnswer) requestExplanation();
  }, [question.modelAnswer]);

  useEffect(() => {
    setDisplayNotesSaveState(notesSaveState);
  }, [notesSaveState]);

  if (status === 'pending') return <ShortAnswerPracticeSkeleton />;
  if (status === 'error') {
    return <ShortAnswerPracticeError error={error ?? null} onRetry={onRetry} />;
  }

  function handleAnswerDraftChange(value: string): void {
    setAnswerDraft(value);
    if (answerDebounce.current) clearTimeout(answerDebounce.current);
    answerDebounce.current = setTimeout(() => {
      answerDebounce.current = null;
      onAnswerChange(value);
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  function handleNotesDraftChange(value: string): void {
    setNotesDraft(value);
    if (notesDebounce.current) clearTimeout(notesDebounce.current);
    notesDebounce.current = setTimeout(() => {
      notesDebounce.current = null;
      onNotesChange(value);
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  /** Fetches the AI Gateway explanation once per question (ref-guarded, not state-guarded, so a
   *  close/reopen of the reveal panel never double-fetches). */
  function requestExplanation(): void {
    if (explainedQuestionId.current === question.id) return;
    explainedQuestionId.current = question.id;

    setExplainStatus('loading');
    onExplainAnswer({
      itemId: question.id,
      itemType: 'short-answer',
      question: question.prompt,
      correctAnswer: question.modelAnswer,
      studentAnswer: answerDraft,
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

  const wordCount = answerDraft.trim().length === 0 ? 0 : answerDraft.trim().split(/\s+/).length;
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
            <div className="flex w-full max-w-[700px] flex-col">
              <div key={question.id} className={panelTransitionClass}>
                <QuestionHeaderCard
                  categoryLabel={question.topic}
                  questionNumber={currentIndex + 1}
                  typeAndPointsLabel={`Short answer${currentMaxPoints > 0 ? ` · ${currentMaxPoints} pts` : ''}`}
                  flagged={flagged}
                  onToggleFlag={onToggleFlag}
                  readOnly={readOnly}
                />

                {question.isTeacherReviewed ? (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-pb-green-700">
                      <CircleCheckIcon className="size-2.5" />
                      Teacher-Reviewed
                    </span>
                  </div>
                ) : null}

                <p className="mt-4 text-base font-semibold whitespace-pre-line text-pb-ink sm:text-[17px]">
                  {question.prompt}
                </p>

                {question.context?.type === 'text' ? (
                  <ExampleCodeBlock code={question.context.markdown} className="mt-5" />
                ) : null}

                <div className="mt-6 flex flex-col gap-6 rounded-2xl border border-pb-border bg-pb-surface p-6 sm:p-7">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={`answer-${question.id}`}
                        className="text-xs font-medium text-pb-faint"
                      >
                        Your answer:
                      </label>
                      <SaveIndicator state={displayAnswerSaveState} />
                    </div>
                    <textarea
                      id={`answer-${question.id}`}
                      value={answerDraft}
                      onChange={(event) => handleAnswerDraftChange(event.target.value)}
                      readOnly={answerLocked || readOnly}
                      placeholder="Write your answer here..."
                      rows={6}
                      className="w-full resize-none rounded-xl border border-pb-border px-4 py-3 text-sm text-pb-ink outline-none transition-colors duration-150 placeholder:text-pb-faint focus:border-pb-ink"
                    />
                    <div className="flex items-center justify-between text-[11px] text-pb-faint">
                      <span>{wordCount} words</span>
                      <span>{answerDraft.length} chars</span>
                    </div>
                  </div>
                </div>

                {readOnly ? (
                  <div className="mt-4 overflow-hidden rounded-xl border border-pb-green-200 bg-pb-surface">
                    <div className="p-5">
                      <RationaleTab
                        question={question}
                        gradeSummary={gradeSummary}
                        selfAssessment={null}
                        onSelfAssessmentChange={() => undefined}
                        explainStatus="idle"
                        explanation={null}
                      />
                    </div>
                  </div>
                ) : revealFeedback ? (
                  <div className="mt-4 flex flex-col">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !revealed;
                        setRevealed(next);
                        if (next && !question.modelAnswer && onRevealRequested) {
                          if (answerDebounce.current) {
                            clearTimeout(answerDebounce.current);
                            answerDebounce.current = null;
                            onAnswerChange(answerDraft);
                          }
                          onRevealRequested(answerDraft);
                        } else if (next) {
                          requestExplanation();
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
                        {!revealed && question.isNewTopic ? (
                          <span className="rounded-md bg-pb-green-50 px-1.5 py-0.5 text-[10px] font-semibold text-pb-green-700">
                            Recommended for new topics
                          </span>
                        ) : null}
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
                          {activeTab === 'rationale' ? (
                            <RationaleTab
                              question={question}
                              gradeSummary={gradeSummary}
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
                ) : !answerLocked ? (
                  // "Check at the end": still submits the answer for grading (so the Results
                  // page has something to score), but shows nothing back — no reveal panel, no
                  // model answer, no self-assessment — matching Mock Exam's zero-feedback rule.
                  <div className="mt-4 flex flex-col">
                    <button
                      type="button"
                      onClick={() => {
                        if (answerDebounce.current) {
                          clearTimeout(answerDebounce.current);
                          answerDebounce.current = null;
                          onAnswerChange(answerDraft);
                        }
                        onRevealRequested?.(answerDraft);
                      }}
                      className="flex items-center gap-2 rounded-xl border border-dashed border-pb-border px-4 py-3 text-left transition-colors duration-150 hover:border-pb-border-strong active:scale-[0.99]"
                    >
                      <InfoIcon className="size-3.5 text-pb-faint" />
                      <span className="text-sm font-medium text-pb-faint">Submit answer</span>
                    </button>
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
  gradeSummary,
  selfAssessment,
  onSelfAssessmentChange,
  explainStatus,
  explanation,
}: {
  question: PracticeShortAnswerQuestion;
  gradeSummary: string | null;
  selfAssessment: PracticeSelfAssessment | null;
  onSelfAssessmentChange: (value: PracticeSelfAssessment) => void;
  explainStatus: AiExplanationStatus;
  explanation: string | null;
}): React.JSX.Element {
  if (!question.modelAnswer) {
    return <p className="text-sm text-pb-faint">Checking your answer…</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {gradeSummary ? <p className="text-sm font-semibold text-pb-ink">{gradeSummary}</p> : null}
      <div className="rounded-xl border border-pb-green-200 bg-pb-green-50 p-4">
        <p className="text-[10px] font-bold tracking-wider text-pb-green-700 uppercase">
          Model Answer
        </p>
        <p className="mt-2 text-sm leading-relaxed text-pb-ink">{question.modelAnswer}</p>
      </div>

      <AiExplanationPanel status={explainStatus} explanation={explanation} />

      {question.keyPoints.length > 0 ? (
        <div>
          <p className="text-[10px] font-bold tracking-wider text-pb-faint uppercase">
            Key Points to Hit
          </p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {question.keyPoints.map((point, index) => (
              <li key={index} className="flex items-start gap-2 text-xs text-pb-muted">
                <CircleCheckIcon className="mt-0.5 size-3 shrink-0 text-pb-green-700" />
                {point}
              </li>
            ))}
          </ul>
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

function ShortAnswerPracticeSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface" aria-busy="true">
      <div className="flex w-full shrink-0 items-center gap-3 border-b border-pb-border bg-pb-surface/95 px-4 py-2.5 sm:px-6">
        <div className="h-6 w-32 shrink-0 animate-pulse rounded bg-pb-surface-3" />
        <div className="h-1.5 flex-1 animate-pulse rounded-full bg-pb-surface-3" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 justify-center px-4 py-8 sm:px-6">
          <div className="flex w-full max-w-[700px] flex-col gap-5">
            <div className="flex flex-col gap-5 rounded-2xl border border-pb-border bg-pb-surface p-7">
              <div className="h-5 w-3/4 animate-pulse rounded bg-pb-surface-3" />
              <div className="h-36 animate-pulse rounded-xl bg-pb-surface-2" />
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

function ShortAnswerPracticeError({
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
