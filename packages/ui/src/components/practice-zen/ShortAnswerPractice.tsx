'use client';

import {
  DIAGRAM_ANSWER_MAX_CHARS,
  splitModelAnswerParts,
  validateFreeTextResponse,
  type FreeTextValidationError,
  type PracticeFreeTextQuestion,
  type PracticeQuestionNavItem,
  type PracticeSelfAssessment,
} from '@topsprep/types';
import { useEffect, useRef, useState } from 'react';
import { DrawioCanvas } from '../diagram/DrawioCanvas';
import { createFlushRegistry } from '../diagram/flush-registry';
import { CheckIcon } from '../icons/CheckIcon';
import { CircleCheckIcon } from '../icons/CircleCheckIcon';
import { WarningIcon } from '../icons/WarningIcon';
import { XIcon } from '../icons/XIcon';
import { AiExplanationPanel, type AiExplanationStatus } from '../shared/AiExplanationPanel';
import {
  FREE_TEXT_ERROR_LABEL,
  ShortAnswerBlanks,
  splitBlanks,
  splitPromptForDisplay,
  subQuestionKindsForDisplay,
  SubQuestionAnswer,
  SubQuestionNote,
} from '../shared/AnswerInputs';
import { MarkdownText } from '../shared/MarkdownText';
import { SaveIndicator, type AnswerSaveState } from '../shared/SaveIndicator';
import { QuestionBottomNav } from '../shared/QuestionBottomNav';
import { ExampleCodeBlock } from './ExampleCodeBlock';
import { PracticeZenExitModal } from './PracticeZenExitModal';
import { PracticeZenHeader, type QuestionDotStatus } from './PracticeZenHeader';
import { PracticeZenSessionSidebar } from './PracticeZenSessionSidebar';
import { QuestionHeaderCard } from './QuestionHeaderCard';
import { ReportQuestionLink, type OnReportQuestion } from '../shared/ReportQuestionLink';
import { RevealAnswerToggle } from './RevealAnswerToggle';

const AUTOSAVE_DEBOUNCE_MS = 600;

/** Pulls the raw point value out of `gradeScoreOf`'s "Score: 6.67 / 10" label — `null` for the
 *  ungraded notice or the revealed-answer label, neither of which carries a score. */
function parsePointsAwarded(gradeScore: string | null): number | null {
  const match = gradeScore ? /^Score:\s*([\d.]+)\s*\//.exec(gradeScore) : null;
  return match ? Number(match[1]) : null;
}

/** Matches `applyGradedResult`'s collapsed "Question 2 — 9 / 12" row (multi-part Description/
 *  Critical Thinking only) — group 1 is the points awarded for that subquestion. */
const SUB_QUESTION_KEY_POINT_RE = /^Question \d+ — ([\d.]+) \/ [\d.]+$/;

/** Builds the per-subquestion tab/box coloring map from `applyGradedResult`'s collapsed rows —
 *  one row per part, already in part order (`groupRubricBySubQuestion` sorts by index and
 *  Description/Critical Thinking never have `matchedAnswers` rows ahead of them), so each row's
 *  position in `keyPoints` is that part's own 0-based index. `true` on that part's own non-zero
 *  score, `false` on exactly 0 — including a part the AI never graded (too-short/blank, or the
 *  whole item revealed before grading, both of which default to 0 in `groupRubricBySubQuestion`).
 *  `null` while ungraded (`keyPoints` not populated yet). */
export function subQuestionGradesOf(keyPoints: readonly string[]): Map<number, boolean> | null {
  const awardedByIndex = keyPoints
    .map((point) => SUB_QUESTION_KEY_POINT_RE.exec(point))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => Number(match[1]));
  if (awardedByIndex.length === 0) return null;
  return new Map(awardedByIndex.map((awarded, index): [number, boolean] => [index, awarded > 0]));
}

const SELF_ASSESSMENT_OPTIONS: { value: PracticeSelfAssessment; label: string }[] = [
  { value: 'learning', label: 'Learning' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'mastered', label: 'Mastered' },
];

/** Hidden per developer decision (2026-11-10, CLOSED_DECISIONS.md) — kept wired so it can be
 *  re-enabled without rebuilding the handler/data plumbing. */
const SELF_ASSESSMENT_ENABLED = false;

export interface ShortAnswerPracticeProps {
  /** Shows a "Report this question" link under the answers when given. */
  readonly onReportQuestion?: OnReportQuestion;
  /** Mirrors TanStack Query's `status` for the question fetch. */
  readonly status: 'pending' | 'error' | 'success';
  readonly error?: Error | null;
  readonly onRetry: () => void;

  readonly sessionTitle: string;
  /** e.g. "Zen Mode" or "Study Area". */
  readonly modeLabel: string;
  readonly sessionNumber: number;
  /** The current question's topic, bare name only (no syllabus code) — shown above
   *  "Question N". */
  readonly topicName: string;
  readonly questions: readonly PracticeQuestionNavItem[];
  /** One entry per question, in `questions` order — the top bar's dot strip. */
  readonly questionStatuses: readonly QuestionDotStatus[];
  /** The current question's point value, for the header card's chip. `0` renders just the type. */
  readonly currentMaxPoints: number;
  readonly currentIndex: number;
  readonly answeredQuestionIds: readonly string[];
  readonly flaggedQuestionIds: readonly string[];

  readonly question: PracticeFreeTextQuestion;
  readonly answerValue: string;
  /** Fires (already debounced by this component) whenever the answer draft settles. */
  readonly onAnswerChange: (value: string) => void;
  readonly answerSaveState: AnswerSaveState;

  readonly flagged: boolean;
  readonly onToggleFlag: () => void;

  readonly selfAssessment: PracticeSelfAssessment | null;
  readonly onSelfAssessmentChange: (value: PracticeSelfAssessment) => void;

  /** Server-graded sessions only: called with the current draft when the student opens "Reveal
   *  Answer" while `question.modelAnswer` is still empty, so the host can grade it (or record a
   *  peek, if it's blank). The panel shows "Checking your answer…" until the model answer
   *  arrives. Omit for client-graded (placeholder) data. */
  readonly onRevealRequested?: (answer: string) => void;
  /** One-line grade shown above the model answer once graded, e.g. "Score: 6.67 / 10". */
  readonly gradeScore?: string | null;
  /** The AI grader's feedback description, shown under `gradeScore`. `null`/omitted when there's
   *  none (e.g. revealed/ungraded). */
  readonly gradeFeedback?: string | null;
  /** Read-only answer box — set once the answer has been graded (it can't be resubmitted). */
  readonly answerLocked?: boolean;
  /** Short Answer only (`ItemGradingResult.isCorrect`) — drives the single-box field's green
   *  check/red X once graded, the same binary convention MCQ uses. `null`/omitted (ungraded, or
   *  Descriptive/Critical Thinking's rubric scoring) shows no icon. */
  readonly isCorrect?: boolean | null;
  /** Short Answer's several-blanks case only (`ItemGradingResult.matchedByIndex`) — one entry per
   *  blank, in the student's answer order, used to color that blank green/red once graded.
   *  Position-based, so two blanks sharing the same accepted-answer text never cross-highlight
   *  each other. `null`/omitted shows no per-blank coloring. */
  readonly matchedByIndex?: readonly boolean[] | null;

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
  /** Renders only the question content (no header, sidebar, bottom nav or finish dialog) for
   *  hosting inside `<PracticeSessionFrame>`, which owns those. Defaults to `false`. */
  readonly embedded?: boolean;
}

/**
 * @description Study Area/Zen Mode's free-text template (Figma 520:21 attempt state, 520:1742
 * feedback/Rationale state — one screen, not three routes), shared by Short Answer, Descriptive,
 * and Critical Thinking (`PracticeFreeTextQuestion`) — the header chip's type label is the only
 * thing that changes between them. Owns the attempt → feedback UI state (reveal open/closed,
 * direction-aware transition, exit modal, session-nav drawer) and the debounced autosave draft
 * for the answer. Persistence (answer, flag, self-assessment) is delegated to the caller via
 * props — this component never calls an API directly.
 *
 * Unlike Mock Exam, feedback (model answer, key points, teacher review, self-assessment) reveals
 * per item here — that's the whole point of Study Area/Zen Mode's review loop (SRS §Study
 * Area/Zen feedback model).
 */
export function ShortAnswerPractice({
  status,
  error,
  onRetry,
  sessionTitle,
  modeLabel,
  sessionNumber,
  topicName,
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
  flagged,
  onToggleFlag,
  selfAssessment,
  onSelfAssessmentChange,
  onRevealRequested,
  gradeScore = null,
  gradeFeedback = null,
  answerLocked = false,
  isCorrect = null,
  matchedByIndex = null,
  onJumpTo,
  onPrevious,
  onNext,
  onExitConfirmed,
  revealFeedback = true,
  remainingSeconds = null,
  readOnly = false,
  embedded = false,
  onBackToResults,
  onReportQuestion,
}: ShortAnswerPracticeProps): React.JSX.Element {
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [revealed, setRevealed] = useState(() => readOnly);

  const [answerDraft, setAnswerDraft] = useState('');
  const [displayAnswerSaveState, setDisplayAnswerSaveState] = useState<AnswerSaveState>('idle');
  // Set only by a blocked Submit/Reveal click — never nags proactively while the student is
  // still typing. The errors actually shown (`errorsByIndex` below) are recomputed live from
  // `answerDraft` every render, so they clear themselves the moment the draft passes, without
  // needing their own effect.
  const [attemptedBlockedSubmit, setAttemptedBlockedSubmit] = useState(false);
  // Set by Submit when a drawn part may still hold an unsaved canvas edit: the edit is flushed
  // first and the submit itself runs on the next render, against the up-to-date draft.
  const [submitRequested, setSubmitRequested] = useState(false);
  const submitNowRef = useRef<() => void>(() => undefined);

  const answerDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The newest draft, kept in a ref so a canvas edit flushed in the same tick as a click (Reveal)
  // is not missed by the click's stale `answerDraft`.
  const latestDraft = useRef('');
  const diagramFlushRef = useRef(createFlushRegistry());
  const diagramFlush = diagramFlushRef.current;
  const previousIndex = useRef(currentIndex);

  const totalQuestions = questions.length;
  const answeredSet = new Set(answeredQuestionIds);
  const flaggedSet = new Set(flaggedQuestionIds);
  // The AI Explanation panel reads `question.explanation` directly (`Question.aiExplanationText`,
  // filled in by `applyGradedResult` once graded) — no AI Gateway call. `'loading'` just reflects
  // the grading response (which also fills in `modelAnswer`) still being in flight.
  const explainStatus: AiExplanationStatus = !revealed
    ? 'idle'
    : question.modelAnswer
      ? 'loaded'
      : 'loading';
  const explanation = question.modelAnswer ? question.explanation : null;

  // Re-sync the answer draft and reset per-question UI state (reveal) whenever the question
  // changes, and flush any not-yet-fired autosave for the question being left so a fast
  // Next/Previous never drops an edit. Only flushes if there's actually a pending debounce —
  // otherwise navigating away from an untouched question would needlessly re-save its unchanged
  // value and flash a stale "Saved" indicator on the next question.
  useEffect(() => {
    if (answerDebounce.current) {
      clearTimeout(answerDebounce.current);
      answerDebounce.current = null;
      onAnswerChange(answerDraft);
    }
    setAnswerDraft(answerValue);
    latestDraft.current = answerValue;
    setDisplayAnswerSaveState('idle');
    setRevealed(readOnly || answerLocked);
    setAttemptedBlockedSubmit(false);
    if (previousIndex.current !== currentIndex) {
      setDirection(currentIndex > previousIndex.current ? 'forward' : 'backward');
      previousIndex.current = currentIndex;
    }
    return () => {
      if (answerDebounce.current) clearTimeout(answerDebounce.current);
    };
  }, [question.id]);

  useEffect(() => {
    if (!submitRequested) return;
    setSubmitRequested(false);
    submitNowRef.current();
  }, [submitRequested]);

  useEffect(() => {
    setDisplayAnswerSaveState(answerSaveState);
  }, [answerSaveState]);

  if (status === 'pending') return <ShortAnswerPracticeSkeleton />;
  if (status === 'error') {
    return <ShortAnswerPracticeError error={error ?? null} onRetry={onRetry} />;
  }

  function handleAnswerDraftChange(value: string): void {
    latestDraft.current = value;
    setAnswerDraft(value);
    if (answerDebounce.current) clearTimeout(answerDebounce.current);
    answerDebounce.current = setTimeout(() => {
      answerDebounce.current = null;
      onAnswerChange(value);
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  // Several answers → one labelled blank each (A, B, C…), Short Answer only; sub-questions → one
  // tab per part, Descriptive and Critical Thinking both (per `StudentItemContent`). Either way
  // the answer is saved as one string, like the single box.
  const blankCount = Math.max(
    1,
    (question.type === 'short-answer' ? question.requiredCount : 1) ?? 1,
  );
  const subCount = (question.type !== 'short-answer' ? question.subQuestionCount : 0) ?? 0;
  const typeLabel =
    question.type === 'description'
      ? 'Descriptive'
      : question.type === 'critical-thinking'
        ? 'Critical thinking'
        : 'Short answer';
  // The prompt itself carries the `///SUBQUESTIONS` block when there is one — split it into the
  // shared stem (shown once, above) and each part's own statement (shown in its own tab).
  const { stem: promptStem, parts: subPrompts } = splitPromptForDisplay(question.prompt, subCount);
  // Parts answered by drawing (`///(1:CLASS)`): a canvas instead of a textbox, checked for a
  // non-blank diagram instead of a word count. Empty for every written-only question.
  const diagramKinds = subQuestionKindsForDisplay(question.prompt, subCount);
  const drawnParts = new Set(diagramKinds.flatMap((kind, index) => (kind ? [index] : [])));
  const wordCount = answerDraft.trim().length === 0 ? 0 : answerDraft.trim().split(/\s+/).length;
  // Deterministic pre-AI gate (Description/Critical Thinking only — Short Answer is exact-match,
  // one-word correct answers are expected there). Recomputed every render so the Submit button's
  // blocked look, and any shown errors, track the draft live.
  const needsFreeTextValidation =
    question.type === 'description' || question.type === 'critical-thinking';
  const freeTextValidation = needsFreeTextValidation
    ? validateFreeTextResponse(answerDraft, subCount > 1 ? subCount : 1, drawnParts)
    : null;
  // Short Answer has no AI gate, but Submit still shouldn't go through with a blank required
  // field — blocked as long as any of its blanks (one, for a single-box question) is empty, and
  // auto-unblocks the moment every blank has something in it.
  const shortAnswerIsBlocked =
    question.type === 'short-answer'
      ? splitBlanks(answerDraft, blankCount).some((blank) => blank.trim().length === 0)
      : false;
  const answerIsBlocked = freeTextValidation
    ? !freeTextValidation.valid ||
      (drawnParts.size > 0 && answerDraft.length > DIAGRAM_ANSWER_MAX_CHARS)
    : shortAnswerIsBlocked;
  // Live "looks acceptable" hint for Description/Critical Thinking — `error === null` is exactly
  // `validatePart`'s pass case, so this doubles as "clears the word/char floor right now",
  // recomputed every render straight off the draft, same as `freeTextValidation` itself.
  const validByIndex = freeTextValidation
    ? new Map(freeTextValidation.parts.map((part) => [part.index, part.error === null]))
    : null;
  // Points to exactly which blank(s) blocked the click — Description/Critical Thinking from the
  // AI gate's own error codes, Short Answer from the same empty-blank check as `answerIsBlocked`
  // — so the red border lands on the source of the error, not just the Submit button.
  const errorsByIndex = !attemptedBlockedSubmit
    ? undefined
    : freeTextValidation
      ? new Map(
          freeTextValidation.parts
            .filter((part) => part.error !== null)
            .map((part) => [part.index, part.error as FreeTextValidationError]),
        )
      : question.type === 'short-answer'
        ? new Map(
            splitBlanks(answerDraft, blankCount)
              .map((blank, index): [number, FreeTextValidationError] | null =>
                blank.trim().length === 0 ? [index, 'empty'] : null,
              )
              .filter((entry): entry is [number, FreeTextValidationError] => entry !== null),
          )
        : undefined;

  // Answer-key-revealed responses are always recorded as a miss, regardless of type — covers
  // Descriptive/Critical Thinking (no `isCorrect`/`matchedByIndex` of their own) as well as Short
  // Answer, so the tabs/box turn red the same way a wrong graded answer would.
  const isRevealedMiss = Boolean(gradeScore?.startsWith('Answer revealed'));
  // The AI rubric call itself failed (`gradeScoreOf`'s ungraded notice) — not a verdict on the
  // answer, so it's colored amber rather than red/green everywhere it would otherwise show a
  // correctness tone.
  const isUngraded = Boolean(gradeScore?.startsWith("We couldn't grade"));
  // Once graded, colors each blank green/red like MCQ colors its options — a blank "hits" only if
  // the grader recorded *that exact position* as matched (`matchedByIndex`), never by looking the
  // blank's text up in the matched-answers list — two blanks can share the same accepted-answer
  // text, and a text lookup would wrongly color both green when only one position actually
  // matched. Short Answer's several-blanks case only. Every blank gets colored, including ones
  // left empty: a partial reveal (some blanks filled, others skipped) marks the skipped ones red
  // off their own `matchedByIndex` entry, and a fully blank reveal (`revealPracticeItem`'s
  // shortcut — `matchedByIndex` comes back `[]`) marks every blank red too, since `isRevealedMiss`
  // already means the whole item was recorded as a miss.
  const blankCorrectness =
    question.type === 'short-answer' &&
    blankCount > 1 &&
    matchedByIndex &&
    (answerLocked || readOnly)
      ? new Map(
          splitBlanks(answerDraft, blankCount).map((_, index): [number, boolean] => [
            index,
            matchedByIndex[index] === true,
          ]),
        )
      : undefined;
  // Single-box Short Answer uses the grader's overall binary verdict directly — same convention
  // as MCQ's single correct/incorrect answer.
  const singleBoxCorrect =
    question.type === 'short-answer' && blankCount === 1 && (answerLocked || readOnly)
      ? isCorrect
      : null;
  // Descriptive/Critical Thinking's sub-question tabs + the open answer box: each tab colors off
  // its own part's score, not the whole item's total, so a graded item with one correct part and
  // one empty/incorrect part shows a green tab next to a red one instead of painting every tab
  // with the same overall tone. `null` while ungraded (not yet graded, or the AI rubric call
  // itself failed — `isUngraded` takes it from here via `SubQuestionAnswer`'s own `ungraded` prop)
  // keeps the plain/"answered" styling.
  const subQuestionsGradedByIndex =
    subCount > 1 && (answerLocked || readOnly) && !isUngraded
      ? subQuestionGradesOf(question.keyPoints)
      : null;

  // Shared by the Submit button and the Reveal Answer toggle — both are ways to ask for an AI
  // grade. Returns whether the caller may go ahead; on a block it just raises the red styling
  // (tab, border, label) rather than letting a blocked-looking button silently do nothing.
  /** Validates, saves and submits the current draft (Submit button). */
  function submitNow(): void {
    if (!trySubmit()) return;
    if (answerDebounce.current) {
      clearTimeout(answerDebounce.current);
      answerDebounce.current = null;
      onAnswerChange(answerDraft);
    }
    onRevealRequested?.(answerDraft);
    if (revealFeedback) setRevealed(true);
  }
  submitNowRef.current = submitNow;

  function trySubmit(): boolean {
    if (answerIsBlocked) {
      setAttemptedBlockedSubmit(true);
      return false;
    }
    setAttemptedBlockedSubmit(false);
    return true;
  }

  const panelTransitionClass =
    direction === 'forward'
      ? 'motion-safe:animate-[question-panel-in-forward_180ms_ease-out]'
      : 'motion-safe:animate-[question-panel-in-backward_180ms_ease-out]';

  const questionContent = (
    <div key={question.id} className={panelTransitionClass}>
      <QuestionHeaderCard
        topicLabel={topicName}
        questionNumber={currentIndex + 1}
        typeAndPointsLabel={`${typeLabel}${currentMaxPoints > 0 ? ` · ${currentMaxPoints} pts` : ''}`}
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

      {/* A multi-part question: stem, "(N subquestions)" and the Example in this box; the answering
       *  panel below holds the Question 1 | Question 2 buttons, the open part's statement and its
       *  text box — the same layout as the Mock Exam. */}
      <div
        className={
          subCount > 1
            ? 'mt-4 rounded-2xl border border-pb-border-strong bg-pb-surface px-6 py-6 sm:px-7 sm:py-7'
            : 'mt-4'
        }
      >
        <MarkdownText
          questionText
          text={promptStem}
          className="text-base leading-[1.75] text-pb-ink sm:text-[17px] [&_p]:whitespace-pre-line"
        />
        {subCount > 1 ? (
          <div className="mt-3">
            <SubQuestionNote count={subCount} />
          </div>
        ) : null}
        {question.context ? <ExampleCodeBlock context={question.context} className="mt-9" /> : null}
      </div>

      <div
        className={`mt-6 flex flex-col gap-6 rounded-2xl border border-pb-border-strong bg-pb-surface px-6 pb-6 sm:px-7 sm:pb-7 ${
          subCount > 1 ? 'pt-3 sm:pt-4' : 'pt-6 sm:pt-7'
        }`}
      >
        <div className="flex flex-col gap-2">
          <div className={`flex items-center ${subCount > 1 ? 'justify-end' : 'justify-between'}`}>
            {subCount > 1 ? null : (
              <label
                htmlFor={`answer-${question.id}`}
                className="text-xs font-semibold text-pb-ink"
              >
                {blankCount > 1 ? `Your answers (${blankCount}):` : 'Your answer:'}
              </label>
            )}
            <SaveIndicator state={displayAnswerSaveState} />
          </div>
          {subCount > 1 ? (
            <>
              <SubQuestionAnswer
                count={subCount}
                totalPoints={currentMaxPoints}
                value={answerDraft}
                onChange={handleAnswerDraftChange}
                readOnly={answerLocked || readOnly}
                idPrefix={`answer-${question.id}`}
                prompts={subPrompts}
                blockedErrors={errorsByIndex}
                validByIndex={validByIndex}
                gradedByIndex={subQuestionsGradedByIndex}
                ungraded={subCount > 1 && (answerLocked || readOnly) && isUngraded}
                diagramKinds={diagramKinds}
                registerDiagramFlush={diagramFlush.register}
              />
            </>
          ) : blankCount > 1 ? (
            <ShortAnswerBlanks
              count={blankCount}
              value={answerDraft}
              onChange={handleAnswerDraftChange}
              readOnly={answerLocked || readOnly}
              blockedErrors={errorsByIndex}
              correctness={blankCorrectness}
            />
          ) : (
            <>
              <div className="relative">
                <textarea
                  id={`answer-${question.id}`}
                  value={answerDraft}
                  onChange={(event) => handleAnswerDraftChange(event.target.value)}
                  readOnly={answerLocked || readOnly}
                  placeholder="Write your answer here..."
                  rows={6}
                  className={`w-full resize-none rounded-xl border px-4 py-3 text-sm outline-none transition-colors duration-150 placeholder:text-pb-faint ${
                    errorsByIndex?.get(0)
                      ? 'border-pb-red-600 bg-pb-surface text-pb-ink focus:border-pb-red-600'
                      : singleBoxCorrect === true
                        ? 'border-pb-green-300 bg-pb-choice font-medium text-pb-green-700'
                        : singleBoxCorrect === false || isRevealedMiss
                          ? 'border-pb-red-300 bg-pb-red-50 font-medium text-pb-red-700'
                          : validByIndex?.get(0)
                            ? 'border-pb-green-300 bg-pb-surface text-pb-ink focus:border-pb-green-300'
                            : 'border-pb-border bg-pb-surface text-pb-ink focus:border-pb-ink'
                  }`}
                />
                {errorsByIndex?.get(0) ? (
                  <span className="pointer-events-none absolute bottom-2 right-2.5 text-[10px] text-pb-faint">
                    {FREE_TEXT_ERROR_LABEL[errorsByIndex.get(0)!]}
                  </span>
                ) : singleBoxCorrect === true ? (
                  <CheckIcon className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-pb-green-700" />
                ) : singleBoxCorrect === false || isRevealedMiss ? (
                  <XIcon className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-pb-red-600" />
                ) : null}
              </div>
              <div className="flex items-center justify-between text-[11px] text-pb-faint">
                <span>{wordCount} words</span>
                <span>{answerDraft.length} chars</span>
              </div>
            </>
          )}
        </div>

        {!answerLocked && !readOnly && onRevealRequested ? (
          <div className="flex items-center justify-end gap-3">
            {question.type === 'description' || question.type === 'critical-thinking' ? (
              <span className="text-[11px] text-pb-muted">
                Submitting costs your free AI usage.
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => {
                if (drawnParts.size > 0) {
                  diagramFlush.flushAll();
                  setSubmitRequested(true);
                  return;
                }
                submitNow();
              }}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors duration-150 active:scale-95 ${
                answerIsBlocked
                  ? 'cursor-not-allowed bg-pb-disabled text-pb-faint'
                  : 'bg-pb-action text-pb-surface hover:bg-pb-action-hover'
              }`}
            >
              Submit
            </button>
          </div>
        ) : null}
      </div>

      {readOnly ? (
        <div className="mt-4 overflow-hidden rounded-xl border border-pb-green-200 bg-pb-surface">
          <div className="p-5">
            <FreeTextRationalePanel
              question={question}
              gradeScore={gradeScore}
              gradeFeedback={gradeFeedback}
              selfAssessment={null}
              onSelfAssessmentChange={() => undefined}
              explainStatus={explainStatus}
              explanation={explanation}
              onReportQuestion={onReportQuestion}
            />
          </div>
        </div>
      ) : revealFeedback ? (
        <div className="mt-6 flex flex-col border-t border-pb-border-strong pt-4">
          <RevealAnswerToggle
            revealed={revealed}
            showNewTopicBadge={question.isNewTopic}
            onToggle={() => {
              const next = !revealed;
              if (next && !question.modelAnswer && onRevealRequested) {
                // Unlike Submit, Reveal is never blocked by the word/char floor — it auto-submits
                // whatever is currently drafted (blank, partial, or complete) as-is. Per-subquestion
                // validity is the server's call: `GradingService` AI-grades the parts that clear the
                // floor and scores the rest 0 with a standard message, rather than rejecting the
                // whole answer over one short part.
                setRevealed(next);
                // A canvas edit still in its debounce is handed over first (it lands in `latestDraft`).
                diagramFlush.flushAll();
                if (answerDebounce.current) {
                  clearTimeout(answerDebounce.current);
                  answerDebounce.current = null;
                  onAnswerChange(latestDraft.current);
                }
                onRevealRequested(latestDraft.current);
                return;
              }
              setRevealed(next);
            }}
          />

          {revealed ? (
            <div className="mt-3">
              <FreeTextRationalePanel
                question={question}
                gradeScore={gradeScore}
                gradeFeedback={gradeFeedback}
                selfAssessment={selfAssessment}
                onSelfAssessmentChange={onSelfAssessmentChange}
                explainStatus={explainStatus}
                explanation={explanation}
                onReportQuestion={onReportQuestion}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {/* "Check at the end" (revealFeedback === false): the answer panel's own Submit button
       *  above still grades the answer (so the Results page has something to score), but no
       *  reveal panel, model answer, or self-assessment shows here — matching Mock Exam's
       *  zero-feedback rule. */}
    </div>
  );
  if (embedded) return questionContent;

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
              {questionContent}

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

/**
 * @description The feedback under a graded free-text answer (Short Answer, Descriptive, Critical
 * Thinking): the score line, AI feedback, the answer key (model answer, split per part), the
 * explanation and, for rubric-graded items, the Key Point Criteria table. Shared by this template
 * and the Simulation Exam's Mock-Exam-style screen. Shows "Checking your answer…" until the
 * model answer arrives.
 */
export function FreeTextRationalePanel({
  question,
  gradeScore,
  gradeFeedback,
  selfAssessment,
  onSelfAssessmentChange,
  explainStatus,
  explanation,
  onReportQuestion,
}: {
  question: PracticeFreeTextQuestion;
  gradeScore: string | null;
  gradeFeedback: string | null;
  selfAssessment: PracticeSelfAssessment | null;
  onSelfAssessmentChange: (value: PracticeSelfAssessment) => void;
  explainStatus: AiExplanationStatus;
  explanation: string | null;
  onReportQuestion?: OnReportQuestion;
}): React.JSX.Element {
  if (!question.modelAnswer) {
    return <p className="text-sm text-pb-faint">Checking your answer…</p>;
  }

  // "Score: 6.67 / 10" → 6.67 — gates the check/X icon. Ungraded/revealed notices don't match and
  // show no icon, same as before.
  const scorePointsAwarded = parsePointsAwarded(gradeScore);
  // The AI rubric call itself failed — a warning, not a correctness verdict, so it gets its own
  // icon rather than falling into the check/X branch above.
  const isUngradedScore = Boolean(gradeScore?.startsWith("We couldn't grade"));
  const hasKeyPoints =
    (question.type === 'description' || question.type === 'critical-thinking') &&
    question.keyPoints.length > 0;

  return (
    <div className="flex flex-col gap-4">
      {gradeScore ? (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-pb-ink">
          {scorePointsAwarded !== null ? (
            scorePointsAwarded > 0 ? (
              <CheckIcon className="size-4 shrink-0 text-pb-green-700" />
            ) : (
              <XIcon className="size-4 shrink-0 text-pb-red-600" />
            )
          ) : gradeScore.startsWith('Answer revealed') ? (
            <XIcon className="size-4 shrink-0 text-pb-red-600" />
          ) : isUngradedScore ? (
            <WarningIcon className="size-4 shrink-0 text-pb-amber-700" />
          ) : null}
          {gradeScore}
        </p>
      ) : null}

      {isUngradedScore ? (
        <p className="text-xs text-pb-faint">
          AI is not available right now. Please try again later.
        </p>
      ) : null}

      {gradeFeedback ? (
        <div className="flex flex-col gap-1.5 rounded-xl border border-pb-green-200 bg-pb-green-50 p-3.5">
          <p className="text-[10px] font-bold tracking-wider text-pb-green-700 uppercase">
            AI Feedback
          </p>
          <p className="text-xs leading-relaxed whitespace-pre-line text-pb-ink">{gradeFeedback}</p>
        </div>
      ) : null}

      {/* The answer key: the accepted answer(s) for a short answer, the model answer for
       *  Descriptive/Critical Thinking (one block per part for a multi-part item). The server only
       *  sends it once the attempt may show feedback (a Simulation Exam with check "at the end"
       *  withholds it until submission). */}
      <ModelAnswerPanel question={question} />

      <AiExplanationPanel status={explainStatus} explanation={explanation} />

      {!hasKeyPoints && onReportQuestion ? (
        <ReportQuestionLink key={question.id} onReport={onReportQuestion} />
      ) : null}

      {hasKeyPoints ? (
        <div className="overflow-hidden rounded-xl border border-pb-border-strong">
          <p className="bg-pb-surface-2 px-3.5 py-2 text-[10px] font-bold tracking-wider text-pb-muted uppercase">
            Key Point Criteria
          </p>
          <table className="w-full border-t border-pb-border-strong text-xs">
            <tbody>
              {question.keyPoints.map((point, index) => {
                // `applyGradedResult` collapses a multi-part item's per-criterion rubric rows into
                // one "Question Z — N / X" row per subquestion — render those with a pass/fail
                // icon instead of the plain numbered list used for a single-part item's per-
                // criterion breakdown.
                const subQuestionMatch = SUB_QUESTION_KEY_POINT_RE.exec(point);
                const awardedPoints = subQuestionMatch ? Number(subQuestionMatch[1]) : null;
                return (
                  <tr key={index} className={index > 0 ? 'border-t border-pb-border' : undefined}>
                    <td className="w-8 px-3.5 py-2 align-top">
                      {isUngradedScore ? (
                        <WarningIcon className="size-3.5 text-pb-amber-700" />
                      ) : awardedPoints !== null ? (
                        awardedPoints > 0 ? (
                          <CheckIcon className="size-3.5 text-pb-green-700" />
                        ) : (
                          <XIcon className="size-3.5 text-pb-red-600" />
                        )
                      ) : (
                        <span className="text-pb-faint">{index + 1}</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2 text-pb-ink">{point}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {hasKeyPoints && onReportQuestion ? (
        <ReportQuestionLink key={question.id} onReport={onReportQuestion} />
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

      {SELF_ASSESSMENT_ENABLED ? (
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-pb-muted uppercase">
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
                  className={`flex-1 cursor-pointer rounded-lg border-[1.5px] py-2 text-xs font-semibold transition-colors duration-150 active:scale-95 ${
                    selected
                      ? 'border-pb-green-700 bg-pb-green-700 text-pb-surface'
                      : 'border-pb-ink bg-pb-surface-2 text-pb-ink hover:bg-pb-surface-3'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** "Correct answer" (short answer) / "Model answer" (Descriptive, Critical Thinking) — split per
 *  sub-question when the model answer carries the server's "Question 1: …" labels. */
function ModelAnswerPanel({
  question,
}: {
  question: PracticeFreeTextQuestion;
}): React.JSX.Element | null {
  const answer = question.modelAnswer.trim();
  if (!answer || answer === '—') return null;
  const subCount = question.type === 'short-answer' ? 0 : (question.subQuestionCount ?? 1);
  const parts = subCount > 1 ? splitModelAnswerParts(answer, subCount) : null;
  // A part the student drew has a model *diagram* (draw.io XML) as its model answer.
  const partKinds = subQuestionKindsForDisplay(question.prompt, subCount);
  const heading = question.type === 'short-answer' ? 'Correct answer' : 'Model answer';

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-pb-green-200 bg-pb-green-50 p-3.5">
      <p className="text-[10px] font-bold tracking-wider text-pb-green-700 uppercase">{heading}</p>
      {parts ? (
        <ol className="flex flex-col gap-3">
          {parts.map((part, index) => (
            <li key={index} className="flex flex-col gap-1">
              <span className="text-[11px] font-bold text-pb-ink">Question {index + 1}</span>
              {partKinds[index] && /<mxGraphModel|<mxfile/.test(part) ? (
                <div className="overflow-hidden rounded-xl border border-pb-border bg-pb-surface">
                  <DrawioCanvas
                    value={part}
                    kind={partKinds[index]!}
                    onChange={() => undefined}
                    readOnly
                    height={320}
                  />
                </div>
              ) : (
                <MarkdownText
                  text={part}
                  className="text-sm leading-[1.7] text-pb-ink [&_p]:whitespace-pre-line"
                />
              )}
            </li>
          ))}
        </ol>
      ) : (
        <MarkdownText
          text={answer}
          className="text-sm leading-[1.7] text-pb-ink [&_p]:whitespace-pre-line"
        />
      )}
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
