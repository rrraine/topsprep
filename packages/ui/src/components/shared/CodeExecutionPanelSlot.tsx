'use client';

import type { CodeTestCase } from '@topsprep/types';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { MoonIcon } from '../icons/MoonIcon';
import { PlayIcon } from '../icons/PlayIcon';
import { SunIcon } from '../icons/SunIcon';

export type CodeEditorTheme = 'dark' | 'light';
export type CodeExecutionTab = 'test-cases' | 'output';
/** `queued` mirrors the Execution Service's own verdict — Judge0 submissions past a ~10s wait
 *  surface this instead of hanging (SRS non-functional requirement). */
export type CodeRunStatus = 'idle' | 'running' | 'queued' | 'ran';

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
   * Stub — TODO wire to the Execution Service (`execution/`, Judge0) once available. The service
   * always returns full pass/fail per test case; Mock Exam withholds it from render regardless of
   * what this resolves to (design rule #5), so the Output tab below never renders a verdict.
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
 * `onRun`/`onSubmit` are documented stubs (see their prop comments) — this component only owns
 * chrome and local tab/editor state, never the execution call itself.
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
  onRun,
  onSubmit,
}: CodeExecutionPanelSlotProps): React.JSX.Element {
  const lineCount = Math.max(value.split('\n').length, 1);
  const isDark = theme === 'dark';
  const running = runStatus === 'running' || runStatus === 'queued';

  return (
    <div
      className={`flex w-full flex-col overflow-hidden rounded-2xl border ${
        isDark ? 'border-[#e5e7eb] bg-[#1e1e2e]' : 'border-[#e5e7eb] bg-white'
      }`}
    >
      {/* Toolbar: traffic-light dots, language dropdown, theme toggle */}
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

        <div className="flex flex-1 justify-end">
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
        </div>
      </div>

      {/* Editor body — Monaco placeholder */}
      <div className={`flex ${isDark ? 'bg-[#1e1e2e]' : 'bg-white'}`}>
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
          rows={Math.min(Math.max(lineCount, 8), 14)}
          className={`min-h-[220px] w-full resize-none py-3 pr-4 font-mono text-xs leading-[21px] outline-none ${
            isDark ? 'bg-[#1e1e2e] text-[#cdd6f4]' : 'bg-white text-[#26334d]'
          }`}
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
              style={{ transform: activeTab === 'output' ? 'translateX(100%)' : 'translateX(0)' }}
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
              className="rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-navy transition-colors duration-150 hover:bg-gold/90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Submit
            </button>
          </div>
        </div>

        <div className="max-h-[160px] min-h-[80px] overflow-y-auto px-4 py-3">
          {activeTab === 'test-cases' ? (
            <TestCasesList testCases={testCases} isDark={isDark} />
          ) : (
            <OutputPane runStatus={runStatus} isDark={isDark} />
          )}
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
 * Deliberately never renders pass/fail yet — `execution/` isn't wired up in either caller
 * (Mock Exam or Practice/Zen), so there's no real verdict to show regardless. TODO once Judge0
 * wiring lands: show raw stdout/stderr here for both. Per-test verdicts can follow for
 * Practice/Zen (neither of the three Programming Figma frames mock up a results list, so this
 * stays a documented stub rather than an invented one) — but Mock Exam must keep withholding
 * them until after submission (design rule #5) even once this is wired.
 */
function OutputPane({
  runStatus,
  isDark,
}: {
  runStatus: CodeRunStatus;
  isDark: boolean;
}): React.JSX.Element {
  const mutedClass = isDark ? 'text-[#6c7086]' : 'text-[#99a1af]';

  if (runStatus === 'queued') {
    return (
      <p className={`text-xs ${mutedClass}`}>
        Still running — the runner is taking longer than usual. We&apos;ll show your output here
        once it&apos;s ready.
      </p>
    );
  }
  if (runStatus === 'running') {
    return <p className={`text-xs ${mutedClass}`}>Running your code…</p>;
  }
  if (runStatus === 'ran') {
    return (
      <p className={`text-xs ${mutedClass}`}>
        Run complete. Output will appear here once the Execution Service is connected.
      </p>
    );
  }
  return <p className={`text-xs ${mutedClass}`}>Run your code to see output here.</p>;
}
