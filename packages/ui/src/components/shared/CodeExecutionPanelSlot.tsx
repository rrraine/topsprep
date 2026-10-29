'use client';

import { useState } from 'react';
import type { CodeTestCase } from '@topsprep/types';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { ExpandIcon } from '../icons/ExpandIcon';
import { MoonIcon } from '../icons/MoonIcon';
import { PlayIcon } from '../icons/PlayIcon';
import { SunIcon } from '../icons/SunIcon';
import { XIcon } from '../icons/XIcon';

export type CodeEditorTheme = 'dark' | 'light';
export type CodeExecutionTab = 'test-cases' | 'output';
/** `queued` mirrors the Execution Service's own verdict — Judge0 submissions past a ~10s wait
 *  surface this instead of hanging (SRS non-functional requirement). */
export type CodeRunStatus = 'idle' | 'running' | 'queued' | 'ran';

/** One case's raw streams for the Output tab — no pass/fail verdict, by design. */
export interface CodeRunOutputCase {
  name?: string;
  stdout: string;
  stderr: string;
}

/**
 * A resolved run's displayable output. Deliberately verdict-free — it carries compile status and
 * raw stdout/stderr only, never which cases passed. Mock Exam supplies this from the backend's
 * redacted `MockExamRunResult` (design rule #5); Practice/Zen can supply it too, or omit it and
 * fall back to the plain "run complete" placeholder.
 */
export interface CodeRunOutput {
  kind: 'ran' | 'compile-error' | 'queued';
  /** Set when `kind` is `'compile-error'`. */
  compileOutput?: string | null;
  /** Set when `kind` is `'ran'`; one entry per visible test case, in order. */
  cases?: CodeRunOutputCase[];
}

export interface CodeExecutionPanelSlotProps {
  readonly language: string;
  readonly languages: string[];
  readonly onLanguageChange: (language: string) => void;
  readonly theme: CodeEditorTheme;
  readonly onThemeChange: (theme: CodeEditorTheme) => void;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly testCases: CodeTestCase[];
  readonly activeTab: CodeExecutionTab;
  readonly onTabChange: (tab: CodeExecutionTab) => void;
  readonly runStatus: CodeRunStatus;
  /**
   * The last resolved run's output, shown in the Output tab. Verdict-free by contract (see
   * `CodeRunOutput`) — the Output tab never renders a pass/fail. Omit/`null` to keep the tab on
   * its idle placeholder.
   */
  readonly output?: CodeRunOutput | null;
  /**
   * Fires when the student hits Run. The caller executes the code through the Execution Service
   * (`execution/`, Judge0) and reports the outcome back via `output`/`runStatus`. In Mock Exam
   * the outcome is already redacted server-side (design rule #5); this component only ever
   * renders what it is given, and never a verdict.
   */
  readonly onRun: () => void;
  /** Stub — TODO wire to the real coding-item submit flow. Distinct from `onRun`: this is the
   *  item's final scored attempt, not a scratch run. */
  readonly onSubmit: () => void;
}

const LANGUAGE_LABELS: Record<string, string> = {
  python: 'Python',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
};

/**
 * @description Programming panel's code-editor chrome (Figma 520:4457 and its Test Cases/Output
 * sibling) — language dropdown, light/dark theme toggle, an editable code area standing in for
 * Monaco, and a lower Test Cases/Output panel with Run/Submit. The editor body is a plain
 * `<textarea>` styled to match the Figma frame — TODO swap for `@monaco-editor/react` once that
 * dependency is added; every other prop on this component (language, theme, tab, value) maps
 * directly onto Monaco's own API, so the swap shouldn't need prop-shape changes.
 *
 * This component only owns chrome and local tab/editor state — the caller runs the code (via
 * `onRun`) and feeds the result back through `runStatus` and `output`.
 *
 * The expand control mirrors `<DiagramCanvasSlot />`'s: it toggles a full-screen overlay by
 * swapping class names on the wrapper only, so the editor's own state (draft, scroll position)
 * never remounts — a student can go full-screen mid-edit without losing anything, and never
 * needs to leave the page to get more room to work in.
 */
export function CodeExecutionPanelSlot({
  language,
  languages,
  onLanguageChange,
  theme,
  onThemeChange,
  value,
  onChange,
  testCases,
  activeTab,
  onTabChange,
  runStatus,
  output,
  onRun,
  onSubmit,
}: CodeExecutionPanelSlotProps): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);
  const lineCount = Math.max(value.split('\n').length, 1);
  const isDark = theme === 'dark';
  const running = runStatus === 'running' || runStatus === 'queued';

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-50 flex flex-col bg-black/40 p-4 backdrop-blur-sm motion-safe:animate-[modal-backdrop-in_200ms_ease-out_forwards]'
          : ''
      }
    >
      <div
        className={`flex w-full flex-col overflow-hidden rounded-2xl border ${
          isDark ? 'border-[#e5e7eb] bg-[#1e1e2e]' : 'border-[#e5e7eb] bg-white'
        } ${
          expanded
            ? 'mx-auto h-full max-w-6xl motion-safe:animate-[modal-panel-in_220ms_ease-out_forwards]'
            : ''
        }`}
      >
        {/* Toolbar: traffic-light dots, language dropdown, theme toggle, expand */}
        <div
          className={`flex items-center gap-2 border-b px-4 py-2.5 ${
            isDark ? 'border-[#313244] bg-[#181825]' : 'border-[#e5e7eb] bg-[#f9fafb]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="size-3 rounded-full bg-[#fb2c36]/70" />
            <span className="size-3 rounded-full bg-[#f0b100]/70" />
            <span className="size-3 rounded-full bg-[#00c950]/70" />
          </div>

          <div className="relative pl-2">
            <select
              value={language}
              onChange={(event) => onLanguageChange(event.target.value)}
              className={`appearance-none rounded-lg border py-1.5 pr-7 pl-3 text-xs font-semibold outline-none ${
                isDark
                  ? 'border-[#313244] bg-[#313244] text-[#cdd6f4]'
                  : 'border-[#e5e7eb] bg-white text-[#26334d]'
              }`}
            >
              {languages.map((lang) => (
                <option key={lang} value={lang}>
                  {LANGUAGE_LABELS[lang] ?? lang}
                </option>
              ))}
            </select>
            <ChevronDownIcon
              className={`pointer-events-none absolute top-1/2 right-2 size-2.5 -translate-y-1/2 ${
                isDark ? 'text-[#cdd6f4]' : 'text-[#4a5565]'
              }`}
            />
          </div>

          <div className="flex flex-1 justify-end gap-2">
            <button
              type="button"
              onClick={() => onThemeChange(isDark ? 'light' : 'dark')}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 active:scale-95 ${
                isDark
                  ? 'border-[#313244] bg-[#313244] text-[#cdd6f4] hover:bg-[#3b3b52]'
                  : 'border-[#e5e7eb] bg-white text-[#4a5565] hover:bg-[#f3f4f6]'
              }`}
            >
              {isDark ? <MoonIcon className="size-3" /> : <SunIcon className="size-3" />}
              {isDark ? 'Dark' : 'Light'}
            </button>
            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              aria-label={expanded ? 'Exit full-screen' : 'Expand editor'}
              className={`flex items-center justify-center rounded-lg border p-1.5 transition-colors duration-150 active:scale-90 ${
                isDark
                  ? 'border-[#313244] bg-[#313244] text-[#cdd6f4] hover:bg-[#3b3b52]'
                  : 'border-[#e5e7eb] bg-white text-[#4a5565] hover:bg-[#f3f4f6]'
              }`}
            >
              {expanded ? <XIcon className="size-3" /> : <ExpandIcon className="size-3" />}
            </button>
          </div>
        </div>

        {/* Editor body — Monaco placeholder */}
        <div className={`flex min-h-0 flex-1 ${isDark ? 'bg-[#1e1e2e]' : 'bg-white'}`}>
          <div
            aria-hidden="true"
            className={`flex select-none flex-col items-end px-3 py-3 font-mono text-xs leading-[21px] ${
              isDark ? 'text-[#45475a]' : 'text-[#d1d5dc]'
            }`}
          >
            {Array.from({ length: lineCount }, (_, index) => (
              <span key={index}>{index + 1}</span>
            ))}
          </div>
          <textarea
            value={value}
            onChange={(event) => onChange(event.target.value)}
            spellCheck={false}
            rows={expanded ? Math.max(lineCount, 28) : Math.min(Math.max(lineCount, 10), 18)}
            className={`w-full resize-none py-3 pr-4 font-mono text-xs leading-[21px] outline-none ${
              expanded ? 'h-full' : 'min-h-[280px]'
            } ${isDark ? 'bg-[#1e1e2e] text-[#cdd6f4]' : 'bg-white text-[#26334d]'}`}
          />
        </div>

        {/* Test Cases / Output */}
        <div
          className={`border-t ${isDark ? 'border-[#313244] bg-[#181825]' : 'border-[#e5e7eb] bg-[#f9fafb]'}`}
        >
          <div className="flex items-center gap-2 px-3 py-2">
            <div className="relative grid grid-cols-2 rounded-lg bg-black/20 p-0.5">
              <div
                className="absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-md bg-[#313244] transition-transform duration-150 ease-out motion-reduce:transition-none"
                style={{
                  transform: activeTab === 'output' ? 'translateX(100%)' : 'translateX(0)',
                }}
              />
              <button
                type="button"
                onClick={() => onTabChange('test-cases')}
                className={`relative z-10 rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition-colors duration-150 ${
                  activeTab === 'test-cases'
                    ? 'text-[#cdd6f4]'
                    : 'text-[#6c7086] hover:text-[#cdd6f4]'
                }`}
              >
                Test Cases
              </button>
              <button
                type="button"
                onClick={() => onTabChange('output')}
                className={`relative z-10 rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition-colors duration-150 ${
                  activeTab === 'output' ? 'text-[#cdd6f4]' : 'text-[#6c7086] hover:text-[#cdd6f4]'
                }`}
              >
                Output
              </button>
            </div>

            <div className="flex flex-1 justify-end gap-2">
              <button
                type="button"
                onClick={onRun}
                disabled={running}
                className="flex items-center gap-1.5 rounded-lg border border-[#313244] bg-[#313244] px-3 py-1.5 text-xs font-semibold text-[#cdd6f4] transition-colors duration-150 hover:bg-[#3b3b52] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PlayIcon className="size-2.5" />
                {runStatus === 'running' ? 'Running…' : runStatus === 'queued' ? 'Queued…' : 'Run'}
              </button>
              <button
                type="button"
                onClick={onSubmit}
                disabled={running}
                className="rounded-lg bg-pb-green-700 px-3 py-1.5 text-xs font-bold text-pb-surface transition-colors duration-150 hover:bg-pb-green-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Submit
              </button>
            </div>
          </div>

          <div
            className={`overflow-y-auto px-4 py-3 ${
              expanded ? 'max-h-[280px] min-h-[120px]' : 'max-h-[160px] min-h-[80px]'
            }`}
          >
            {activeTab === 'test-cases' ? (
              <TestCasesList testCases={testCases} isDark={isDark} />
            ) : (
              <OutputPane runStatus={runStatus} output={output ?? null} isDark={isDark} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function TestCasesList({
  testCases,
  isDark,
}: {
  testCases: CodeTestCase[];
  isDark: boolean;
}): React.JSX.Element {
  if (testCases.length === 0) {
    return (
      <p className={`text-xs ${isDark ? 'text-[#6c7086]' : 'text-[#99a1af]'}`}>
        No test cases for this item yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {testCases.map((testCase, index) => (
        <div
          key={index}
          className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-mono text-[11px]"
        >
          <span className={isDark ? 'text-[#cdd6f4]' : 'text-[#26334d]'}>
            {testCase.name ?? `Case ${index + 1}`}
          </span>
          <span className={isDark ? 'text-[#45475a]' : 'text-[#99a1af]'}>
            Input:{' '}
            <span className={isDark ? 'text-[#ce9178]' : 'text-[#b45309]'}>{testCase.stdin}</span>
          </span>
          <span className={isDark ? 'text-[#45475a]' : 'text-[#99a1af]'}>
            Expected:{' '}
            <span className={isDark ? 'text-[#b5cea8]' : 'text-[#15803d]'}>
              {testCase.expectedOutput}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Renders raw stdout/stderr and compile status only — never a pass/fail verdict. In Mock Exam
 * the `output` it receives is already redacted server-side (design rule #5); Practice/Zen may
 * pass a fuller `output` later, but this pane still only shows streams, not outcomes. With no
 * structured `output` it falls back to plain status text.
 */
function OutputPane({
  runStatus,
  output,
  isDark,
}: {
  runStatus: CodeRunStatus;
  output: CodeRunOutput | null;
  isDark: boolean;
}): React.JSX.Element {
  const mutedClass = isDark ? 'text-[#6c7086]' : 'text-[#99a1af]';

  if (runStatus === 'running') {
    return <p className={`text-xs ${mutedClass}`}>Running your code…</p>;
  }
  if (runStatus === 'queued' || output?.kind === 'queued') {
    return (
      <p className={`text-xs ${mutedClass}`}>
        Still running — the runner is taking longer than usual. Try Run again in a moment.
      </p>
    );
  }
  if (output?.kind === 'compile-error') {
    return (
      <div className="flex flex-col gap-1.5">
        <p className={`text-[11px] font-semibold ${isDark ? 'text-[#f38ba8]' : 'text-[#b91c1c]'}`}>
          Compilation error
        </p>
        <pre
          className={`overflow-x-auto rounded-md p-2 font-mono text-[11px] whitespace-pre-wrap ${
            isDark ? 'bg-[#1e1e2e] text-[#f38ba8]' : 'bg-[#fef2f2] text-[#b91c1c]'
          }`}
        >
          {output.compileOutput?.trim() || 'Your code did not compile.'}
        </pre>
      </div>
    );
  }
  if (output?.kind === 'ran') {
    const cases = output.cases ?? [];
    if (cases.length === 0) {
      return <p className={`text-xs ${mutedClass}`}>Ran with no output.</p>;
    }
    return (
      <div className="flex flex-col gap-3">
        {cases.map((runCase, index) => (
          <div key={index} className="flex flex-col gap-1">
            <span
              className={`text-[10px] font-bold tracking-wider uppercase ${
                isDark ? 'text-[#6c7086]' : 'text-[#99a1af]'
              }`}
            >
              {runCase.name ?? `Case ${index + 1}`}
            </span>
            <pre
              className={`overflow-x-auto rounded-md p-2 font-mono text-[11px] whitespace-pre-wrap ${
                isDark ? 'bg-[#1e1e2e] text-[#cdd6f4]' : 'bg-[#f9fafb] text-[#26334d]'
              }`}
            >
              {runCase.stdout.trim() || '(no stdout)'}
            </pre>
            {runCase.stderr.trim() ? (
              <pre
                className={`overflow-x-auto rounded-md p-2 font-mono text-[11px] whitespace-pre-wrap ${
                  isDark ? 'bg-[#1e1e2e] text-[#f38ba8]' : 'bg-[#fef2f2] text-[#b91c1c]'
                }`}
              >
                {runCase.stderr.trim()}
              </pre>
            ) : null}
          </div>
        ))}
        <p className={`text-[10px] ${mutedClass}`}>Raw program output — no pass/fail shown here.</p>
      </div>
    );
  }
  if (runStatus === 'ran') {
    return <p className={`text-xs ${mutedClass}`}>Run complete.</p>;
  }
  return <p className={`text-xs ${mutedClass}`}>Run your code to see output here.</p>;
}
