import type {
  MockExamDiagrammingQuestion,
  MockExamMcqQuestion,
  MockExamProgrammingQuestion,
  MockExamQuestion as MockExamQuestionData,
  MockExamShortAnswerQuestion,
} from '@topsprep/types';
import {
  CodeExecutionPanelSlot,
  type CodeEditorTheme,
  type CodeExecutionTab,
  type CodeRunOutput,
  type CodeRunStatus,
} from '../shared/CodeExecutionPanelSlot';
import { DiagramCanvasSlot } from '../shared/DiagramCanvasSlot';
import { SaveIndicator, type AnswerSaveState } from '../shared/SaveIndicator';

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
  /** Current answer draft — option id, free text, diagram XML, or source code depending on
   *  `question.type`. Empty string when unanswered. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly saveState: AnswerSaveState;
  /** Required when `question.type === 'programming'`; ignored for every other type. */
  readonly programming?: MockExamProgrammingRuntimeProps;
}

/**
 * @description Dispatches to one of the four presentational per-type renderers below, matching
 * whichever `question.type` the shell is currently showing. The shell (`<MockExamShell />`) swaps
 * only this piece between questions — everything else (header, sidebar, bottom nav) stays mounted.
 */
export function MockExamQuestion({
  question,
  value,
  onChange,
  saveState,
  programming,
}: MockExamQuestionProps): React.JSX.Element {
  switch (question.type) {
    case 'mcq':
      return <MockExamMcqPanel question={question} value={value} onChange={onChange} />;
    case 'short-answer':
      return (
        <MockExamShortAnswerPanel
          question={question}
          value={value}
          onChange={onChange}
          saveState={saveState}
        />
      );
    case 'diagramming':
      return (
        <MockExamDiagrammingPanel
          question={question}
          value={value}
          onChange={onChange}
          saveState={saveState}
        />
      );
    case 'programming':
      if (!programming) {
        throw new Error('MockExamQuestion: `programming` prop is required for programming items');
      }
      return (
        <MockExamProgrammingPanel
          question={question}
          value={value}
          onChange={onChange}
          runtime={programming}
        />
      );
  }
}

function QuestionCard({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex w-full flex-col gap-5 rounded-2xl border border-pb-border bg-pb-surface p-6 sm:p-7">
      {children}
    </div>
  );
}

function QuestionPrompt({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <p className="whitespace-pre-line text-base font-semibold text-pb-ink sm:text-[17px]">
      {children}
    </p>
  );
}

// ---------------------------------------------------------------------------
// MCQ
// ---------------------------------------------------------------------------

function MockExamMcqPanel({
  question,
  value,
  onChange,
}: {
  question: MockExamMcqQuestion;
  value: string;
  onChange: (value: string) => void;
}): React.JSX.Element {
  return (
    <QuestionCard>
      <QuestionPrompt>{question.prompt}</QuestionPrompt>
      <div className="flex flex-col gap-3">
        {question.options.map((option) => {
          const selected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onChange(option.id)}
              aria-pressed={selected}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors duration-150 active:scale-[0.99] ${
                selected
                  ? 'border-pb-green-300 bg-pb-green-50'
                  : 'border-pb-border hover:border-pb-border-strong hover:bg-pb-surface-2'
              }`}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors duration-150 ${
                  selected
                    ? 'border-pb-green-700 bg-pb-green-700 text-pb-surface'
                    : 'border-pb-border-strong text-pb-faint'
                }`}
              >
                {option.id}
              </span>
              <span className="text-sm text-pb-ink">{option.text}</span>
            </button>
          );
        })}
      </div>
    </QuestionCard>
  );
}

// ---------------------------------------------------------------------------
// Short Answer
// ---------------------------------------------------------------------------

function MockExamShortAnswerPanel({
  question,
  value,
  onChange,
  saveState,
}: {
  question: MockExamShortAnswerQuestion;
  value: string;
  onChange: (value: string) => void;
  saveState: AnswerSaveState;
}): React.JSX.Element {
  const wordCount = value.trim().length === 0 ? 0 : value.trim().split(/\s+/).length;

  return (
    <QuestionCard>
      <QuestionPrompt>{question.prompt}</QuestionPrompt>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label htmlFor={`answer-${question.id}`} className="text-xs font-medium text-pb-faint">
            Your answer:
          </label>
          <SaveIndicator state={saveState} />
        </div>
        <textarea
          id={`answer-${question.id}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Write your answer here..."
          rows={10}
          className="w-full resize-none rounded-xl border border-pb-border px-4 py-3 text-sm text-pb-ink outline-none transition-colors duration-150 placeholder:text-pb-faint focus:border-pb-ink"
        />
        <div className="flex items-center justify-between text-[11px] text-pb-faint">
          <span>{wordCount} words</span>
          <span>{value.length} chars</span>
        </div>
      </div>
    </QuestionCard>
  );
}

// ---------------------------------------------------------------------------
// Diagramming
// ---------------------------------------------------------------------------

function MockExamDiagrammingPanel({
  question,
  value,
  onChange,
  saveState,
}: {
  question: MockExamDiagrammingQuestion;
  value: string;
  onChange: (value: string) => void;
  saveState: AnswerSaveState;
}): React.JSX.Element {
  return (
    <QuestionCard>
      <QuestionPrompt>{question.prompt}</QuestionPrompt>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-pb-faint">Your diagram:</span>
          <SaveIndicator state={saveState} />
        </div>
        <DiagramCanvasSlot
          xmlValue={value || null}
          onChange={onChange}
          referenceDiagramUrl={question.referenceDiagramUrl}
        />
      </div>
    </QuestionCard>
  );
}

// ---------------------------------------------------------------------------
// Programming
// ---------------------------------------------------------------------------

function MockExamProgrammingPanel({
  question,
  value,
  onChange,
  runtime,
}: {
  question: MockExamProgrammingQuestion;
  value: string;
  onChange: (value: string) => void;
  runtime: MockExamProgrammingRuntimeProps;
}): React.JSX.Element {
  return (
    <div className="flex w-full flex-col gap-4 rounded-2xl border border-pb-border bg-pb-surface p-5 sm:p-6">
      <QuestionPrompt>{question.prompt}</QuestionPrompt>

      {question.constraints.length > 0 ? (
        <div className="rounded-xl border border-pb-border bg-pb-surface-2 p-3">
          <p className="text-[10px] font-bold tracking-wider text-pb-faint uppercase">
            Constraints
          </p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {question.constraints.map((constraint, index) => (
              <li key={index} className="flex gap-2 text-xs text-pb-muted">
                <span className="text-pb-faint">—</span>
                {constraint}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <CodeExecutionPanelSlot
        language={runtime.language}
        languages={question.languages}
        onLanguageChange={runtime.onLanguageChange}
        theme={runtime.theme}
        onThemeChange={runtime.onThemeChange}
        value={value}
        onChange={onChange}
        testCases={question.testCases}
        activeTab={runtime.activeTab}
        onTabChange={runtime.onTabChange}
        runStatus={runtime.runStatus}
        output={runtime.output}
        onRun={runtime.onRun}
        onSubmit={runtime.onSubmit}
      />
    </div>
  );
}
