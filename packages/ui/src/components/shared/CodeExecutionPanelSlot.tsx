'use client';

import Editor, { loader } from '@monaco-editor/react';
import { useEffect, useState } from 'react';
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
  /** Fires when the student hits Submit. Distinct from `onRun`: this is the item's final scored
   *  attempt (graded server-side by the host), not a scratch run. */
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

/** The editor's code surface per theme — the only part the Light/Dark toggle changes. The dark
 *  surface is a fixed editor palette (like any code editor's dark theme); everything else uses
 *  Pebble tokens and follows the app's own light/dark mode. Student app only (needs pebble.css). */
const CODE_SURFACE: Record<CodeEditorTheme, { body: string; gutter: string; text: string }> = {
  light: { body: 'bg-pb-surface', gutter: 'text-pb-disabled', text: 'text-pb-ink' },
  dark: { body: 'bg-[#232322]', gutter: 'text-[#6b6b69]', text: 'text-[#ececea]' },
};

const TOOL_BUTTON_CLASS =
  'flex h-8 items-center justify-center gap-1.5 rounded-full border border-pb-border bg-pb-surface px-3 text-[12px] font-semibold text-pb-ink transition-colors duration-200 hover:border-pb-ink disabled:cursor-not-allowed disabled:opacity-60';

const MONACO_THEME: Record<CodeEditorTheme, string> = { light: 'light', dark: 'vs-dark' };
const EDITOR_OPTIONS = {
  minimap: { enabled: false },
  fontSize: 12,
  lineHeight: 21,
  scrollBeyondLastLine: false,
  automaticLayout: true,
  tabSize: 4,
  padding: { top: 12, bottom: 12 },
  ariaLabel: 'Code editor',
} as const;

const OUTPUT_TABS: ReadonlyArray<readonly [CodeExecutionTab, string]> = [
  ['test-cases', 'Test cases'],
  ['output', 'Output'],
];

/**
 * @description Programming panel's code-editor chrome (Figma 520:4457 and its Test Cases/Output
 * sibling) — language dropdown, light/dark theme toggle, a Monaco code editor, and a lower Test
 * Cases/Output panel with Run/Submit. Monaco is fetched from a CDN at runtime (the
 * `@monaco-editor/react` default); if that fails to load, the editor falls back to a plain
 * `<textarea>` so the student can still write and submit code.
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
  // Monaco comes from a CDN; offline or blocked, `loader.init()` rejects and we use the textarea.
  const [monacoFailed, setMonacoFailed] = useState(false);
  useEffect(() => {
    loader.init().catch(() => setMonacoFailed(true));
  }, []);
  const lineCount = Math.max(value.split('\n').length, 1);
  const isDark = theme === 'dark';
  const surface = CODE_SURFACE[theme];
  const running = runStatus === 'running' || runStatus === 'queued';

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-50 flex flex-col bg-[rgba(var(--pb-shade),0.32)] p-4 motion-safe:animate-[modal-backdrop-in_200ms_ease-out_forwards]'
          : ''
      }
    >
      <div
        className={`flex w-full flex-col overflow-hidden rounded-[20px] border border-pb-border bg-pb-surface ${
          expanded
            ? 'mx-auto h-full max-w-6xl motion-safe:animate-[modal-panel-in_220ms_ease-out_forwards]'
            : ''
        }`}
      >
        {/* Toolbar: language, editor theme, expand */}
        <div className="flex items-center gap-2 border-b border-pb-border bg-pb-surface-2 px-3 py-2">
          <div className="relative">
            <select
              value={language}
              onChange={(event) => onLanguageChange(event.target.value)}
              aria-label="Language"
              className="h-8 appearance-none rounded-full border border-pb-border bg-pb-surface py-0 pr-8 pl-3.5 text-[12px] font-semibold text-pb-ink outline-none transition-colors duration-200 hover:border-pb-ink"
            >
              {languages.map((lang) => (
                <option key={lang} value={lang}>
                  {LANGUAGE_LABELS[lang] ?? lang}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 size-2.5 -translate-y-1/2 text-pb-muted" />
          </div>

          <div className="flex flex-1 justify-end gap-2">
            <button
              type="button"
              onClick={() => onThemeChange(isDark ? 'light' : 'dark')}
              aria-label={isDark ? 'Switch editor to light' : 'Switch editor to dark'}
              className={TOOL_BUTTON_CLASS}
            >
              {isDark ? <MoonIcon className="size-3" /> : <SunIcon className="size-3" />}
              {isDark ? 'Dark' : 'Light'}
            </button>
            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              aria-label={expanded ? 'Exit full-screen' : 'Expand editor'}
              className={`${TOOL_BUTTON_CLASS} w-8 px-0`}
            >
              {expanded ? <XIcon className="size-3" /> : <ExpandIcon className="size-3" />}
            </button>
          </div>
        </div>

        {/* Editor body */}
        {monacoFailed ? (
          <div className={`flex min-h-0 flex-1 ${surface.body}`}>
            <div
              aria-hidden="true"
              className={`flex select-none flex-col items-end px-3 py-3 font-mono text-xs leading-[21px] ${surface.gutter}`}
            >
              {Array.from({ length: lineCount }, (_, index) => (
                <span key={index}>{index + 1}</span>
              ))}
            </div>
            <textarea
              value={value}
              onChange={(event) => onChange(event.target.value)}
              spellCheck={false}
              aria-label="Code editor"
              rows={expanded ? Math.max(lineCount, 28) : Math.min(Math.max(lineCount, 10), 18)}
              className={`w-full resize-none bg-transparent py-3 pr-4 font-mono text-xs leading-[21px] outline-none ${
                expanded ? 'h-full' : 'min-h-[280px]'
              } ${surface.text}`}
            />
          </div>
        ) : (
          <div className={`min-h-0 ${expanded ? 'flex-1' : 'h-[300px]'} ${surface.body}`}>
            <Editor
              height="100%"
              language={language}
              theme={MONACO_THEME[theme]}
              value={value}
              onChange={(next) => onChange(next ?? '')}
              options={EDITOR_OPTIONS}
              loading={<p className="p-4 text-[12px] text-pb-muted">Loading editor…</p>}
            />
          </div>
        )}

        {/* Test cases / Output */}
        <div className="border-t border-pb-border bg-pb-surface-2">
          <div className="flex items-center gap-2 px-3 py-2">
            <div
              role="tablist"
              aria-label="Test cases and output"
              className="inline-flex gap-0.5 rounded-full border border-pb-border bg-pb-surface p-[3px]"
            >
              {OUTPUT_TABS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  onClick={() => onTabChange(id)}
                  className={`h-7 rounded-full px-3 text-[12px] font-semibold transition-colors duration-200 ${
                    activeTab === id
                      ? 'bg-pb-surface-3 text-pb-ink'
                      : 'text-pb-muted hover:text-pb-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-1 justify-end gap-2">
              <button
                type="button"
                onClick={onRun}
                disabled={running}
                className={TOOL_BUTTON_CLASS}
              >
                <PlayIcon className="size-2.5" />
                {runStatus === 'running' ? 'Running…' : runStatus === 'queued' ? 'Queued…' : 'Run'}
              </button>
              <button
                type="button"
                onClick={onSubmit}
                disabled={running}
                className="h-8 rounded-full border border-pb-action bg-pb-action px-4 text-[12px] font-semibold text-pb-surface transition-colors duration-200 hover:border-pb-action-hover hover:bg-pb-action-hover disabled:cursor-not-allowed disabled:opacity-60"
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
              <TestCasesList testCases={testCases} />
            ) : (
              <OutputPane runStatus={runStatus} output={output ?? null} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * @description The sample test cases as tabs (Case 1, Case 2, …): the chosen case shows its Input
 * and Expected output in labelled monospace boxes that keep line breaks, so multi-line stdin
 * reads the way the program receives it. Blank values show "(empty)".
 */
function TestCasesList({ testCases }: { testCases: CodeTestCase[] }): React.JSX.Element {
  const [selected, setSelected] = useState(0);

  if (testCases.length === 0) {
    return <p className="text-[12px] text-pb-muted">No test cases for this item yet.</p>;
  }

  const index = Math.min(selected, testCases.length - 1);
  const testCase = testCases[index]!;

  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Test cases" className="flex flex-wrap gap-1.5">
        {testCases.map((candidate, caseIndex) => (
          <button
            key={caseIndex}
            type="button"
            role="tab"
            aria-selected={caseIndex === index}
            onClick={() => setSelected(caseIndex)}
            className={`h-7 rounded-full border px-3 text-[12px] font-semibold transition-colors duration-200 ${
              caseIndex === index
                ? 'border-pb-ink bg-pb-surface text-pb-ink'
                : 'border-pb-border bg-pb-surface text-pb-muted hover:border-pb-ink hover:text-pb-ink'
            }`}
          >
            {candidate.name ?? `Case ${caseIndex + 1}`}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="grid gap-2.5 sm:grid-cols-2">
        <TestCaseField label="Input" value={testCase.stdin} />
        <TestCaseField label="Expected output" value={testCase.expectedOutput} />
      </div>
    </div>
  );
}

function TestCaseField({ label, value }: { label: string; value: string }): React.JSX.Element {
  const empty = value.trim().length === 0;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[11px] font-semibold text-pb-muted">{label}</span>
      <pre
        className={`${OUTPUT_BLOCK_CLASS} border-pb-border bg-pb-surface ${
          empty ? 'text-pb-faint italic' : 'text-pb-ink'
        }`}
      >
        {empty ? '(empty)' : value}
      </pre>
    </div>
  );
}

const OUTPUT_BLOCK_CLASS =
  'overflow-x-auto rounded-xl border px-3 py-2 font-mono text-[11px] whitespace-pre-wrap';

/**
 * Renders raw stdout/stderr and compile status only — never a pass/fail verdict. In Mock Exam
 * the `output` it receives is already redacted server-side (design rule #5); Practice/Zen may
 * pass a fuller `output` later, but this pane still only shows streams, not outcomes. With no
 * structured `output` it falls back to plain status text.
 */
function OutputPane({
  runStatus,
  output,
}: {
  runStatus: CodeRunStatus;
  output: CodeRunOutput | null;
}): React.JSX.Element {
  const mutedClass = 'text-[12px] text-pb-muted';

  if (runStatus === 'running') {
    return <p className={mutedClass}>Running your code…</p>;
  }
  if (runStatus === 'queued' || output?.kind === 'queued') {
    return (
      <p className={mutedClass}>
        Still running — the runner is taking longer than usual. Try Run again in a moment.
      </p>
    );
  }
  if (output?.kind === 'compile-error') {
    return (
      <div className="flex flex-col gap-1.5">
        <p className="text-[11px] font-semibold text-pb-red-600">Compilation error</p>
        <pre className={`${OUTPUT_BLOCK_CLASS} border-pb-red-300 bg-pb-red-50 text-pb-red-700`}>
          {output.compileOutput?.trim() || 'Your code did not compile.'}
        </pre>
      </div>
    );
  }
  if (output?.kind === 'ran') {
    const cases = output.cases ?? [];
    if (cases.length === 0) {
      return <p className={mutedClass}>Ran with no output.</p>;
    }
    return (
      <div className="flex flex-col gap-3">
        {cases.map((runCase, index) => (
          <div key={index} className="flex flex-col gap-1">
            <span className="text-[10px] font-bold tracking-wider text-pb-muted uppercase">
              {runCase.name ?? `Case ${index + 1}`}
            </span>
            <pre className={`${OUTPUT_BLOCK_CLASS} border-pb-border bg-pb-surface text-pb-ink`}>
              {runCase.stdout.trim() || '(no stdout)'}
            </pre>
            {runCase.stderr.trim() ? (
              <pre
                className={`${OUTPUT_BLOCK_CLASS} border-pb-red-300 bg-pb-red-50 text-pb-red-700`}
              >
                {runCase.stderr.trim()}
              </pre>
            ) : null}
          </div>
        ))}
        <p className="text-[10px] text-pb-muted">Raw program output — no pass/fail shown here.</p>
      </div>
    );
  }
  if (runStatus === 'ran') {
    return <p className={mutedClass}>Run complete.</p>;
  }
  return <p className={mutedClass}>Run your code to see output here.</p>;
}
