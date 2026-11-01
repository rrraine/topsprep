import type { MockExamQuestion as MockExamQuestionData } from '@topsprep/types';
import {
  CodeExecutionPanelSlot,
  type CodeEditorTheme,
  type CodeExecutionTab,
  type CodeRunOutput,
  type CodeRunStatus,
} from '../shared/CodeExecutionPanelSlot';
import { DiagramCanvasSlot } from '../shared/DiagramCanvasSlot';
import { ReportQuestionLink, type OnReportQuestion } from '../shared/ReportQuestionLink';
import type { AnswerSaveState } from '../shared/SaveIndicator';
import { EXAM_OPTION_FONT_PX, EXAM_QUESTION_FONT_PX } from '../exam/ExamZoomControl';

export type { AnswerSaveState };

export interface MockExamProgrammingRuntimeProps {
  readonly language: string;
  readonly onLanguageChange: (language: string) => void;
  readonly theme: CodeEditorTheme;
  readonly onThemeChange: (theme: CodeEditorTheme) => void;
  readonly activeTab: CodeExecutionTab;
  readonly onTabChange: (tab: CodeExecutionTab) => void;
  readonly runStatus: CodeRunStatus;
  /** Last resolved run's output — already verdict-free (design rule #5). */
  readonly output: CodeRunOutput | null;
  readonly onRun: () => void;
  readonly onSubmit: () => void;
}

export interface MockExamQuestionProps {
  readonly question: MockExamQuestionData;
  /** 1-based position in the whole paper — the big number tile. */
  readonly number: number;
  /** Current answer draft — option id, free text, diagram XML, or source code depending on
   *  `question.type`. Empty string when unanswered. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly saveState: AnswerSaveState;
  readonly flagged: boolean;
  readonly onToggleFlag: () => void;
  /** Text-size step from the header's zoom control. */
  readonly zoomLevel: number;
  /** Required when `question.type === 'programming'`; ignored for every other type. */
  readonly programming?: MockExamProgrammingRuntimeProps;
  /** Shows a "Report this question" link under the answer when given. Reporting gives the
   *  student no feedback on their answer, so it's allowed mid-attempt (design rule #5). */
  readonly onReportQuestion?: OnReportQuestion;
}

const OPTION_MARKS = ['①', '②', '③', '④', '⑤', '⑥'];

const ANSWER_INSTRUCTION: Record<MockExamQuestionData['type'], string> = {
  mcq: 'Select one answer',
  'short-answer': 'Write your answer',
  diagramming: 'Draw your diagram',
  programming: 'Write your code',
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
 * round-dot options numbered ①②③④ (ink outline on light mint when picked), a text area, the
 * draw.io canvas, or the code editor. Never shows correctness (design rule #5).
 */
export function MockExamQuestion({
  question,
  number,
  value,
  onChange,
  saveState,
  flagged,
  onToggleFlag,
  zoomLevel,
  programming,
  onReportQuestion,
}: MockExamQuestionProps): React.JSX.Element {
  const questionFontPx = EXAM_QUESTION_FONT_PX[zoomLevel] ?? EXAM_QUESTION_FONT_PX[1];
  const optionFontPx = EXAM_OPTION_FONT_PX[zoomLevel] ?? EXAM_OPTION_FONT_PX[1];
  const answered = value.trim().length > 0;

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
          <p
            className="mt-1.5 font-semibold leading-[1.55] text-pretty whitespace-pre-line text-pb-ink"
            style={{ fontSize: questionFontPx }}
          >
            {question.prompt}
          </p>
          {question.type === 'programming' && question.constraints.length > 0 ? (
            <ul className="flex flex-col gap-1" style={{ fontSize: optionFontPx }}>
              {question.constraints.map((constraint, index) => (
                <li key={index} className="flex gap-2 text-pb-muted">
                  <span className="text-pb-faint">—</span>
                  {constraint}
                </li>
              ))}
            </ul>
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
          <span className="text-[13px] text-pb-ink">{ANSWER_INSTRUCTION[question.type]}</span>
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
              const selected = value === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange(option.id)}
                  className={`flex min-h-12 max-w-[640px] items-center gap-3 rounded-[14px] border px-4 py-2.5 text-left font-medium text-pb-ink transition-colors duration-200 hover:border-pb-ink ${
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
                  <span className="font-bold text-pb-muted">
                    {OPTION_MARKS[index] ?? option.id}
                  </span>
                  <span>{option.text}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {question.type === 'short-answer' ? (
          <div className="flex flex-col gap-1.5">
            <textarea
              aria-label="Your answer"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              placeholder="Write your answer…"
              className="min-h-[220px] resize-y rounded-[14px] border border-pb-border bg-pb-surface px-4 py-3.5 leading-[1.6] text-pb-ink outline-none placeholder:text-pb-faint focus:border-pb-ink"
              style={{ fontSize: optionFontPx }}
            />
            <span className="self-end text-[11px] text-pb-muted">{value.length} characters</span>
          </div>
        ) : null}

        {question.type === 'diagramming' ? (
          <DiagramCanvasSlot
            xmlValue={value || null}
            onChange={onChange}
            referenceDiagramUrl={question.referenceDiagramUrl}
          />
        ) : null}

        {question.type === 'programming' && programming ? (
          <CodeExecutionPanelSlot
            language={programming.language}
            languages={question.languages}
            onLanguageChange={programming.onLanguageChange}
            theme={programming.theme}
            onThemeChange={programming.onThemeChange}
            value={value}
            onChange={onChange}
            testCases={question.testCases}
            activeTab={programming.activeTab}
            onTabChange={programming.onTabChange}
            runStatus={programming.runStatus}
            output={programming.output}
            onRun={programming.onRun}
            onSubmit={programming.onSubmit}
          />
        ) : null}

        {onReportQuestion ? (
          <ReportQuestionLink key={question.id} onReport={onReportQuestion} className="mt-1" />
        ) : null}
      </section>
    </>
  );
}
