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
  type CodeRunStatus,
} from './CodeExecutionPanelSlot';
import { DiagramCanvasSlot } from './DiagramCanvasSlot';

export type AnswerSaveState = 'idle' | 'saving' | 'saved' | 'error';

export interface MockExamProgrammingRuntimeProps {
  readonly language: string;
  readonly onLanguageChange: (language: string) => void;
  readonly theme: CodeEditorTheme;
  readonly onThemeChange: (theme: CodeEditorTheme) => void;
  readonly activeTab: CodeExecutionTab;
  readonly onTabChange: (tab: CodeExecutionTab) => void;
  readonly runStatus: CodeRunStatus;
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
    <div className="flex w-full flex-col gap-5 rounded-2xl border border-[#f3f4f6] bg-white p-6 shadow-[0_1px_1.5px_rgba(0,0,0,0.1),0_1px_1px_rgba(0,0,0,0.1)] sm:p-7">
      {children}
    </div>
  );
}

function QuestionPrompt({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <p className="font-heading text-base font-semibold text-navy sm:text-[17px]">{children}</p>
  );
}

function SaveIndicator({ state }: { state: AnswerSaveState }): React.JSX.Element | null {
  if (state === 'idle') return null;
  return (
    <p
      className={`text-[11px] font-medium transition-opacity duration-150 ${
        state === 'error' ? 'text-[#c0392b]' : 'text-[#99a1af]'
      }`}
      role="status"
    >
      {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : "Couldn't save — retrying…"}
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
                  ? 'border-gold bg-gold/10'
                  : 'border-[#e5e7eb] hover:border-[#d1d5dc] hover:bg-[#f9fafb]'
              }`}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors duration-150 ${
                  selected ? 'border-gold bg-gold text-white' : 'border-[#d1d5dc] text-[#99a1af]'
                }`}
              >
                {option.id}
              </span>
              <span className="text-sm text-[#364153]">{option.text}</span>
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
          <label htmlFor={`answer-${question.id}`} className="text-xs font-medium text-[#99a1af]">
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
          className="w-full resize-none rounded-xl border border-[#e5e7eb] px-4 py-3 text-sm text-[#364153] outline-none transition-colors duration-150 placeholder:text-[#d1d5dc] focus:border-gold"
        />
        <div className="flex items-center justify-between text-[11px] text-[#99a1af]">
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
          <span className="text-xs font-medium text-[#99a1af]">Your diagram:</span>
          <SaveIndicator state={saveState} />
        </div>
        <DiagramCanvasSlot
          xmlValue={value || null}
          onChange={onChange}
          referenceDiagramUrl={question.referenceDiagramUrl}
          className="min-h-[350px]"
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
    <div className="flex w-full flex-col gap-4 rounded-2xl border border-[#f3f4f6] bg-white p-5 shadow-[0_1px_1.5px_rgba(0,0,0,0.1),0_1px_1px_rgba(0,0,0,0.1)] sm:p-6">
      <QuestionPrompt>{question.prompt}</QuestionPrompt>

      {question.constraints.length > 0 ? (
        <div className="rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-3">
          <p className="text-[10px] font-bold tracking-wider text-[#99a1af] uppercase">
            Constraints
          </p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {question.constraints.map((constraint, index) => (
              <li key={index} className="flex gap-2 text-xs text-[#4a5565]">
                <span className="text-[#d1d5dc]">—</span>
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
        onRun={runtime.onRun}
        onSubmit={runtime.onSubmit}
      />
    </div>
  );
}
