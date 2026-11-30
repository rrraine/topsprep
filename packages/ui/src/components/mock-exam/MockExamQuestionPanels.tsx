import {
  CODE_ANSWER_MAX_CHARS,
  DIAGRAM_ANSWER_MAX_CHARS,
  PRACTICAL_CODE_LANGUAGES,
  validateFreeTextResponse,
  type MockExamQuestion as MockExamQuestionData,
  type PracticalCodeLanguage,
} from '@topsprep/types';
import { useRef, type ReactNode } from 'react';
import { DrawioCanvas } from '../diagram/DrawioCanvas';
import { CheckIcon } from '../icons/CheckIcon';
import { XIcon } from '../icons/XIcon';
import { isPartTabNavKey, nextPartTabIndex } from './question-list-nav';
import { ExampleCodeBlock } from '../practice-zen/ExampleCodeBlock';
import {
  ShortAnswerBlanks,
  splitPromptForDisplay,
  SubQuestionAnswer,
  SubQuestionNote,
} from '../shared/AnswerInputs';
import { MarkdownText } from '../shared/MarkdownText';
import { ReportQuestionLink, type OnReportQuestion } from '../shared/ReportQuestionLink';
import type { AnswerSaveState } from '../shared/SaveIndicator';
import { EXAM_OPTION_FONT_PX, EXAM_QUESTION_FONT_PX } from '../exam/ExamZoomControl';

export type { AnswerSaveState };

/** A Mock Exam question without its subject fields — the question panel never reads them, so the
 *  Simulation Exam (whose paper isn't grouped by subject) passes the same shape without them. */
export type ExamQuestionView = MockExamQuestionData extends infer Question
  ? Question extends MockExamQuestionData
    ? Omit<Question, 'subjectCode' | 'subjectName'>
    : never
  : never;

export interface MockExamQuestionProps {
  readonly question: ExamQuestionView;
  /** 1-based position in the whole paper — the big number tile. */
  readonly number: number;
  /** Current answer draft — the exact option text, or free text, depending on `question.type`.
   *  Empty string when unanswered. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly saveState: AnswerSaveState;
  /** Diagram answers: saves one canvas edit for the given question straight away (the canvas
   *  already debounces, and hands over its last edit as it unmounts — by then the shell may be
   *  showing another question, so the id travels with the edit). */
  readonly onDiagramChange?: (questionId: string, xml: string) => void;
  /** Diagram answers: lets the shell force the canvas's still-debounced edit out before it
   *  submits (see `DrawioCanvas.registerFlush`). */
  readonly registerDiagramFlush?: (flush: () => void) => () => void;
  /** Code answers: the language the code is saved with. */
  readonly language?: PracticalCodeLanguage;
  readonly onLanguageChange?: (language: PracticalCodeLanguage) => void;
  readonly flagged: boolean;
  readonly onToggleFlag: () => void;
  /** Text-size step from the header's zoom control. */
  readonly zoomLevel: number;
  /** Shows a "Report this question" link under the answer when given. Reporting gives the
   *  student no feedback on their answer, so it's allowed mid-attempt (design rule #5). */
  readonly onReportQuestion?: OnReportQuestion;
  /** Locks every input — the answer was already submitted (Simulation Exam). */
  readonly readOnly?: boolean;
  /** MCQ only, once feedback may be shown (Simulation Exam, feedback after each question): the
   *  correct option, colored green, with a wrongly picked option colored red. Never set in the
   *  Mock Exam (design rule #5). */
  readonly correctOption?: string | null;
  /** Multi-part answers once graded: each part's own verdict (see `SubQuestionAnswer`). */
  readonly subQuestionGrades?: ReadonlyMap<number, boolean> | null;
  /** The AI grading call failed — parts turn amber, not red/green. */
  readonly ungraded?: boolean;
  /** Replaces the answer card's "Answer saved" status line, e.g. "Checked". */
  readonly statusLabel?: string;
  /** Shown at the bottom of the answer card, e.g. a "Submit answer" button. */
  readonly answerFooter?: ReactNode;
  /** Shown under the answer card, e.g. the score, model answer and explanation. */
  readonly feedback?: ReactNode;
  /** A question stored as several parts (Simulation Exam, e.g. Question 19 = 3 parts): the main
   *  card shows the shared question once (`parts.stem`), and the answer card shows
   *  "Question 1 | Question 2 | Question 3" buttons over the selected part's own sub-question,
   *  points and answer. `question` is then the selected part, with `prompt` holding only that
   *  part's own text. Omit for a one-part question (the Mock Exam never sets it). */
  readonly parts?: ExamQuestionParts | null;
}

/** The part switcher of a question stored as several parts (see `MockExamQuestionProps.parts`). */
export interface ExamQuestionParts {
  /** The main question every part shares, shown once above the Example ('' when there is none). */
  readonly stem: string;
  /** How many parts the question has (2 or more). */
  readonly count: number;
  /** The selected part, 0-based. */
  readonly active: number;
  readonly onSelect: (index: number) => void;
  /** The whole question's points (the sum of its parts), shown under the number tile. */
  readonly totalPoints: number;
  /** Parts (0-based) already answered: a check on their button. */
  readonly answered?: ReadonlySet<number>;
  /** Once feedback may be shown: each graded part's verdict (`true` = scored), coloring its button
   *  green/red like the sub-question tabs. Never set in check-at-the-end mode. */
  readonly graded?: ReadonlyMap<number, boolean> | null;
}

const CODE_LANGUAGE_LABELS: Record<PracticalCodeLanguage, string> = {
  python: 'Python',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  javascript: 'JavaScript',
};

const DIAGRAM_CANVAS_HEIGHT_PX = 480;

const OPTION_MARKS = ['①', '②', '③', '④', '⑤', '⑥'];

const ANSWER_INSTRUCTION: Record<MockExamQuestionData['type'], string> = {
  mcq: 'Select one answer',
  'short-answer': 'Write your answer',
  diagram: 'Draw your diagram',
  code: 'Write your code',
};

type McqOptionTone = 'idle' | 'selected' | 'correct' | 'wrong';

const MCQ_TONE_CLASS: Record<McqOptionTone, string> = {
  idle: 'border-pb-border bg-pb-surface text-pb-ink hover:bg-pb-surface-2',
  selected: 'border-pb-choice-border bg-pb-choice text-pb-ink hover:bg-pb-choice-hover',
  correct: 'border-pb-green-300 bg-pb-choice text-pb-green-700',
  wrong: 'border-pb-red-300 bg-pb-red-50 text-pb-red-700',
};

/** An option's color: the plain picked/unpicked look, or — once the correct option is known —
 *  green for it and red for a wrong pick. */
function mcqOptionTone(option: string, value: string, correctOption: string | null): McqOptionTone {
  if (correctOption) {
    if (option === correctOption) return 'correct';
    if (option === value) return 'wrong';
    return 'idle';
  }
  return option === value ? 'selected' : 'idle';
}

function answerStatus(saveState: AnswerSaveState, answered: boolean): string {
  if (saveState === 'saving') return 'Saving…';
  if (saveState === 'error') return "Couldn't save";
  return answered ? 'Answer saved' : '';
}

function FlagGlyph({ filled }: { filled: boolean }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-[18px]"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 21V4" />
      <path d="M5 4h11l-2 4 2 4H5" />
    </svg>
  );
}

/**
 * @description "Question 1 | Question 2 | Question 3" buttons for a question stored as several
 * parts — same look as the sub-question tabs (`SubQuestionAnswer`): the selected part filled, an answered part
 * with a check, and, once graded with feedback, green/red per part. A WAI-ARIA tablist with a
 * roving tab stop: Arrow Left/Right (wrapping), Home and End select and focus a part.
 */
function PartTabs({
  parts,
  idPrefix,
}: {
  parts: ExamQuestionParts;
  idPrefix: string;
}): React.JSX.Element {
  const listRef = useRef<HTMLDivElement>(null);

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (!isPartTabNavKey(event.key)) return;
    const next = nextPartTabIndex(event.key, parts.active, parts.count);
    if (next === -1) return;
    event.preventDefault();
    parts.onSelect(next);
    listRef.current?.querySelector<HTMLButtonElement>(`#${idPrefix}-part-tab-${next}`)?.focus();
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Sub-questions"
      onKeyDown={handleKeyDown}
      className="flex flex-wrap gap-1.5"
    >
      {Array.from({ length: parts.count }, (_, index) => {
        const selected = index === parts.active;
        const verdict = parts.graded?.get(index);
        const answered = parts.answered?.has(index) ?? false;
        const tone =
          verdict === false
            ? 'border-pb-red-300 bg-pb-red-50 text-pb-red-700'
            : verdict === true
              ? 'border-pb-green-300 bg-pb-choice text-pb-green-700'
              : selected
                ? 'border-pb-disabled bg-pb-disabled text-pb-ink'
                : 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink hover:bg-pb-surface-2';
        return (
          <button
            key={index}
            type="button"
            role="tab"
            id={`${idPrefix}-part-tab-${index}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-part-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => parts.onSelect(index)}
            className={`flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors duration-150 ${tone}`}
          >
            Question {index + 1}
            {verdict === true ? (
              <CheckIcon className="size-3 shrink-0 text-pb-green-700" />
            ) : verdict === false ? (
              <XIcon className="size-3 shrink-0 text-pb-red-600" />
            ) : answered ? (
              <CheckIcon className="size-3 shrink-0 text-pb-muted" />
            ) : null}
            {answered || verdict !== undefined ? <span className="sr-only">, answered</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/**
 * @description The Mock Exam's problem-solving content (prototype `quizActive`, mock mode;
 * SCREEN_SPECS.md §S8): a question card — side column with the 56px number tile, item type,
 * "N points" and the Flag/Flagged toggle, beside the prompt — then a "•••" divider and an answer
 * card headed by the instruction and save status. The answer input depends on `question.type`:
 * round-dot options numbered ①②③④ (ink outline on light mint when picked) or a text area. Never
 * shows correctness (design rule #5).
 */
export function MockExamQuestion({
  question,
  number,
  value,
  onChange,
  saveState,
  onDiagramChange,
  registerDiagramFlush,
  language = 'python',
  onLanguageChange,
  flagged,
  onToggleFlag,
  zoomLevel,
  onReportQuestion,
  readOnly = false,
  correctOption = null,
  subQuestionGrades = null,
  ungraded = false,
  statusLabel,
  answerFooter,
  feedback,
  parts = null,
}: MockExamQuestionProps): React.JSX.Element {
  const multiPart = parts !== null && parts.count > 1;
  const partPrefix = `exam-q${number}`;
  const questionFontPx = EXAM_QUESTION_FONT_PX[zoomLevel] ?? EXAM_QUESTION_FONT_PX[1];
  const optionFontPx = EXAM_OPTION_FONT_PX[zoomLevel] ?? EXAM_OPTION_FONT_PX[1];
  const answered = value.trim().length > 0;
  const subCount = question.type === 'short-answer' ? (question.subQuestionCount ?? 0) : 0;
  // The main card shows only the stem (plus "(N subquestions)" and the Example); each part's own
  // statement appears only under its Question 1 | Question 2 button, above its answer box.
  const { stem: promptStem, parts: subPrompts } = splitPromptForDisplay(question.prompt, subCount);
  // The main card's text: the shared question for a question in parts, else the prompt's stem.
  const mainText = multiPart ? parts.stem : promptStem;
  const blankCount =
    question.type === 'short-answer' ? Math.max(1, question.requiredCount ?? 1) : 1;
  // Deterministic pre-AI gate (Descriptive/Critical Thinking only — `typeLabel` is the one field
  // that still tells them apart from a real, flattened `type: 'short-answer'`; real Short Answer
  // is exact-match and has no word/char floor). Recomputed every render off the live draft, same
  // convention as `ShortAnswerPractice`. Mock Exam has no per-question Submit and never blocks or
  // marks an answer wrong mid-attempt (design rule #5) — this only ever drives the green "looks
  // long enough" hint below, nudging a student away from skipping ahead on a too-short answer.
  // There is deliberately no red/blocked counterpart here.
  const needsFreeTextValidation =
    question.type === 'short-answer' &&
    (question.typeLabel === 'Descriptive' || question.typeLabel === 'Critical thinking');
  const freeTextValidation = needsFreeTextValidation
    ? validateFreeTextResponse(value, subCount > 1 ? subCount : 1)
    : null;
  const validByIndex = freeTextValidation
    ? new Map(freeTextValidation.parts.map((part) => [part.index, part.error === null]))
    : null;
  const instruction =
    question.type === 'mcq'
      ? ANSWER_INSTRUCTION.mcq
      : question.type === 'diagram' || question.type === 'code'
        ? ANSWER_INSTRUCTION[question.type]
        : subCount > 1
          ? ''
          : blankCount > 1
            ? `Write ${blankCount} answers`
            : ANSWER_INSTRUCTION['short-answer'];

  return (
    <>
      <section className="grid grid-cols-[76px_minmax(0,1fr)] items-start gap-6 rounded-[20px] border border-pb-border bg-pb-surface px-6 pt-[22px] pb-6">
        <div className="flex flex-col items-center gap-2.5">
          <div className="flex size-14 items-center justify-center rounded-2xl border border-pb-border text-[22px] font-bold text-pb-ink">
            {number}
          </div>
          <div className="text-center text-[11px] leading-[1.4] text-pb-muted">
            {multiPart ? `${parts.count} subquestions` : question.typeLabel}
            <br />
            <b className="font-bold text-pb-green-700">
              {multiPart ? parts.totalPoints : question.points} points
            </b>
          </div>
          <button
            type="button"
            onClick={onToggleFlag}
            aria-pressed={flagged}
            className="flex flex-col items-center gap-1.5 p-1 text-center text-[11px] leading-[1.3] font-semibold text-pb-red-600"
          >
            <span className="flex size-6 items-center justify-center">
              <FlagGlyph filled={flagged} />
            </span>
            {flagged ? 'Flagged' : 'Flag'}
          </button>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {/* A question in parts shows its shared main question once; each part's own text sits
           *  above its answer box, under its Question 1 | Question 2 button. */}
          <div key={multiPart ? 'shared' : question.id} className="flex min-w-0 flex-col gap-4">
            {mainText ? (
              <div className="mt-1.5" style={{ fontSize: questionFontPx }}>
                <MarkdownText
                  questionText
                  text={mainText}
                  className="leading-[1.55] text-pretty text-pb-ink [&_p]:whitespace-pre-line"
                />
              </div>
            ) : null}
            <SubQuestionNote count={multiPart ? parts.count : subCount} />
            {question.context ? (
              <ExampleCodeBlock context={question.context} className="mt-6" />
            ) : null}
          </div>
        </div>
      </section>

      <div className="flex items-center gap-2.5 text-pb-disabled" aria-hidden="true">
        <div className="h-px flex-1 bg-pb-border" />
        <span className="text-[14px] leading-none tracking-[2px]">•••</span>
        <div className="h-px flex-1 bg-pb-border" />
      </div>

      {/* Keyed by question: switching to another question starts its answer inputs afresh. For a
       *  question in parts the buttons sit outside the keyed body, so they stay mounted (and
       *  focused) while the selected part's sub-question and answer swap. */}
      <section
        key={multiPart ? `parts-${partPrefix}` : question.id}
        aria-label={multiPart ? `Answer for question ${parts.active + 1}` : undefined}
        className="flex flex-col gap-2.5 rounded-[20px] border border-pb-border bg-pb-surface px-6 py-5"
      >
        {multiPart ? <PartTabs parts={parts} idPrefix={partPrefix} /> : null}
        <div
          key={question.id}
          className="flex min-w-0 flex-col gap-2.5"
          {...(multiPart
            ? {
                role: 'tabpanel',
                id: `${partPrefix}-part-panel`,
                'aria-labelledby': `${partPrefix}-part-tab-${parts.active}`,
              }
            : {})}
        >
          {multiPart ? (
            <div className="flex flex-col gap-2">
              <p className="text-[12px] text-pb-muted">
                <span className="font-semibold text-pb-ink">Question {parts.active + 1}</span> ·{' '}
                {question.typeLabel} ·{' '}
                <b className="font-bold text-pb-green-700">{question.points} points</b>
              </p>
              <div style={{ fontSize: questionFontPx }}>
                <MarkdownText
                  questionText
                  text={promptStem}
                  className="leading-[1.55] text-pretty text-pb-ink [&_p]:whitespace-pre-line"
                />
              </div>
            </div>
          ) : null}
          <div className="mb-1 flex items-center justify-between gap-3">
            <span className="text-[13px] text-pb-ink">{instruction}</span>
            <span
              className={`text-[12px] ${saveState === 'error' ? 'text-pb-red-600' : 'text-pb-muted'}`}
              aria-live="polite"
            >
              {statusLabel ?? answerStatus(saveState, answered)}
            </span>
          </div>

          {question.type === 'mcq' ? (
            <div
              className="flex flex-col gap-2.5"
              role="radiogroup"
              aria-label="Answer options"
              aria-readonly={readOnly || undefined}
            >
              {question.options.map((option, index) => {
                const selected = value === option;
                const tone = mcqOptionTone(option, value, correctOption);
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      if (!readOnly) onChange(option);
                    }}
                    className={`flex min-h-12 items-center gap-3 rounded-[14px] border px-4 py-2.5 text-left font-medium transition-colors duration-200 ${
                      readOnly ? 'cursor-default' : 'hover:border-pb-ink'
                    } ${MCQ_TONE_CLASS[tone]}`}
                    style={{ fontSize: optionFontPx }}
                  >
                    <span
                      className={`size-[18px] shrink-0 rounded-full border-[1.5px] shadow-[inset_0_0_0_3px_var(--pb-surface)] ${
                        !selected
                          ? 'border-pb-border-strong bg-pb-surface'
                          : tone === 'selected'
                            ? 'border-pb-choice-border bg-pb-choice-border'
                            : 'border-current bg-current'
                      }`}
                    />
                    <span className="font-bold text-pb-muted">{OPTION_MARKS[index] ?? option}</span>
                    <span>{option}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {question.type === 'short-answer' && subCount > 1 ? (
            <SubQuestionAnswer
              count={subCount}
              totalPoints={question.points}
              value={value}
              onChange={onChange}
              fontSizePx={optionFontPx}
              idPrefix={`mock-${question.id}`}
              prompts={subPrompts}
              validByIndex={readOnly ? null : validByIndex}
              readOnly={readOnly}
              gradedByIndex={subQuestionGrades}
              ungraded={ungraded}
            />
          ) : null}

          {question.type === 'short-answer' && subCount <= 1 && blankCount > 1 ? (
            <ShortAnswerBlanks
              count={blankCount}
              value={value}
              onChange={onChange}
              fontSizePx={optionFontPx}
              readOnly={readOnly}
            />
          ) : null}

          {question.type === 'short-answer' && subCount <= 1 && blankCount <= 1 ? (
            <div className="flex flex-col gap-1.5">
              <textarea
                aria-label="Your answer"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                readOnly={readOnly}
                placeholder="Write your answer…"
                className={`min-h-[220px] w-full resize-y rounded-[14px] border px-4 py-3.5 leading-[1.6] text-pb-ink outline-none transition-colors duration-150 placeholder:text-pb-faint ${
                  validByIndex?.get(0)
                    ? 'border-pb-green-300 bg-pb-surface focus:border-pb-green-300'
                    : 'border-pb-border bg-pb-surface focus:border-pb-ink'
                }`}
                style={{ fontSize: optionFontPx }}
              />
              <span className="self-end text-[11px] text-pb-muted">{value.length} characters</span>
            </div>
          ) : null}

          {question.type === 'diagram' ? (
            <div className="flex flex-col gap-1.5">
              <div className="overflow-hidden rounded-[14px] border border-pb-border">
                {/* Keyed by question and lock: the canvas reads `value` and `readOnly` only when it
                 *  starts, so a submitted answer restarts it as a viewer. */}
                <DrawioCanvas
                  key={`${question.id}:${readOnly ? 'view' : 'edit'}`}
                  value={value}
                  kind={question.practicalKind}
                  readOnly={readOnly}
                  onChange={(xml) =>
                    onDiagramChange ? onDiagramChange(question.id, xml) : onChange(xml)
                  }
                  height={DIAGRAM_CANVAS_HEIGHT_PX}
                  registerFlush={registerDiagramFlush}
                />
              </div>
              {value.length > DIAGRAM_ANSWER_MAX_CHARS ? (
                <span role="alert" className="text-[11px] text-pb-red-600">
                  This diagram is too large to save. Simplify it.
                </span>
              ) : null}
            </div>
          ) : null}

          {question.type === 'code' ? (
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-2 self-end text-[12px] text-pb-muted">
                Language
                <select
                  value={language}
                  disabled={readOnly}
                  onChange={(event) =>
                    onLanguageChange?.(event.target.value as PracticalCodeLanguage)
                  }
                  className="rounded-lg border border-pb-border bg-pb-surface px-2 py-1 text-[12px] text-pb-ink"
                >
                  {PRACTICAL_CODE_LANGUAGES.map((id) => (
                    <option key={id} value={id}>
                      {CODE_LANGUAGE_LABELS[id]}
                    </option>
                  ))}
                </select>
              </label>
              <textarea
                aria-label="Your code"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                readOnly={readOnly}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                placeholder="Write your code…"
                className="min-h-[260px] w-full resize-y rounded-[14px] border border-pb-border bg-pb-surface px-4 py-3.5 font-mono leading-[1.5] text-pb-ink outline-none transition-colors duration-150 placeholder:text-pb-faint focus:border-pb-ink"
                style={{ fontSize: optionFontPx }}
              />
              <span
                className={`self-end text-[11px] ${
                  value.length > CODE_ANSWER_MAX_CHARS
                    ? 'font-semibold text-pb-red-600'
                    : 'text-pb-muted'
                }`}
              >
                {value.length.toLocaleString('en-US')} /{' '}
                {CODE_ANSWER_MAX_CHARS.toLocaleString('en-US')} characters
              </span>
            </div>
          ) : null}

          {answerFooter}

          {onReportQuestion ? (
            <ReportQuestionLink key={question.id} onReport={onReportQuestion} className="mt-1" />
          ) : null}
        </div>
      </section>

      {feedback ? (
        <section
          aria-label="Answer feedback"
          className="flex flex-col gap-4 rounded-[20px] border border-pb-border bg-pb-surface px-6 py-5"
        >
          {feedback}
        </section>
      ) : null}
    </>
  );
}
