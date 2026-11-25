import {
  CODE_ANSWER_MAX_CHARS,
  DIAGRAM_ANSWER_MAX_CHARS,
  PRACTICAL_CODE_LANGUAGES,
  validateFreeTextResponse,
  type MockExamQuestion as MockExamQuestionData,
  type PracticalCodeLanguage,
} from '@topsprep/types';
import { DrawioCanvas } from '../diagram/DrawioCanvas';
import { ExampleCodeBlock } from '../practice-zen/ExampleCodeBlock';
import {
  ShortAnswerBlanks,
  splitSubQuestionPrompt,
  SubQuestionAnswer,
  SubQuestionStatements,
  SubQuestionNote,
} from '../shared/AnswerInputs';
import { MarkdownText } from '../shared/MarkdownText';
import { ReportQuestionLink, type OnReportQuestion } from '../shared/ReportQuestionLink';
import type { AnswerSaveState } from '../shared/SaveIndicator';
import { EXAM_OPTION_FONT_PX, EXAM_QUESTION_FONT_PX } from '../exam/ExamZoomControl';

export type { AnswerSaveState };

export interface MockExamQuestionProps {
  readonly question: MockExamQuestionData;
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
}: MockExamQuestionProps): React.JSX.Element {
  const questionFontPx = EXAM_QUESTION_FONT_PX[zoomLevel] ?? EXAM_QUESTION_FONT_PX[1];
  const optionFontPx = EXAM_OPTION_FONT_PX[zoomLevel] ?? EXAM_OPTION_FONT_PX[1];
  const answered = value.trim().length > 0;
  const subCount = question.type === 'short-answer' ? (question.subQuestionCount ?? 0) : 0;
  // The prompt itself carries the `///SUBQUESTIONS` block when there is one — split it into the
  // shared stem (shown once, above) and each part's own statement (shown in its own tab).
  const { stem: promptStem, parts: subPrompts } =
    subCount > 1 ? splitSubQuestionPrompt(question.prompt) : { stem: question.prompt, parts: [] };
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
            {question.typeLabel}
            <br />
            <b className="font-bold text-pb-green-700">{question.points} points</b>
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
          <div className="mt-1.5" style={{ fontSize: questionFontPx }}>
            <MarkdownText
              questionText
              text={promptStem}
              className="leading-[1.55] text-pretty text-pb-ink [&_p]:whitespace-pre-line"
            />
          </div>
          <SubQuestionNote count={subCount} />
          {question.context ? (
            <ExampleCodeBlock context={question.context} className="mt-6" />
          ) : null}
          {subCount > 1 ? (
            <SubQuestionStatements parts={subPrompts} fontSizePx={questionFontPx} />
          ) : null}
        </div>
      </section>

      <div className="flex items-center gap-2.5 text-pb-disabled" aria-hidden="true">
        <div className="h-px flex-1 bg-pb-border" />
        <span className="text-[14px] leading-none tracking-[2px]">•••</span>
        <div className="h-px flex-1 bg-pb-border" />
      </div>

      <section className="flex flex-col gap-2.5 rounded-[20px] border border-pb-border bg-pb-surface px-6 py-5">
        <div className="mb-1 flex items-center justify-between gap-3">
          <span className="text-[13px] text-pb-ink">{instruction}</span>
          <span
            className={`text-[12px] ${saveState === 'error' ? 'text-pb-red-600' : 'text-pb-muted'}`}
            aria-live="polite"
          >
            {answerStatus(saveState, answered)}
          </span>
        </div>

        {question.type === 'mcq' ? (
          <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="Answer options">
            {question.options.map((option, index) => {
              const selected = value === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange(option)}
                  className={`flex min-h-12 items-center gap-3 rounded-[14px] border px-4 py-2.5 text-left font-medium text-pb-ink transition-colors duration-200 hover:border-pb-ink ${
                    selected
                      ? 'border-pb-choice-border bg-pb-choice hover:bg-pb-choice-hover'
                      : 'border-pb-border bg-pb-surface hover:bg-pb-surface-2'
                  }`}
                  style={{ fontSize: optionFontPx }}
                >
                  <span
                    className={`size-[18px] shrink-0 rounded-full border-[1.5px] shadow-[inset_0_0_0_3px_var(--pb-surface)] ${
                      selected
                        ? 'border-pb-choice-border bg-pb-choice-border'
                        : 'border-pb-border-strong bg-pb-surface'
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
            validByIndex={validByIndex}
          />
        ) : null}

        {question.type === 'short-answer' && subCount <= 1 && blankCount > 1 ? (
          <ShortAnswerBlanks
            count={blankCount}
            value={value}
            onChange={onChange}
            fontSizePx={optionFontPx}
          />
        ) : null}

        {question.type === 'short-answer' && subCount <= 1 && blankCount <= 1 ? (
          <div className="flex flex-col gap-1.5">
            <textarea
              aria-label="Your answer"
              value={value}
              onChange={(event) => onChange(event.target.value)}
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
              {/* Keyed by question: the canvas reads `value` only when it starts. */}
              <DrawioCanvas
                key={question.id}
                value={value}
                kind={question.practicalKind}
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

        {onReportQuestion ? (
          <ReportQuestionLink key={question.id} onReport={onReportQuestion} className="mt-1" />
        ) : null}
      </section>
    </>
  );
}
