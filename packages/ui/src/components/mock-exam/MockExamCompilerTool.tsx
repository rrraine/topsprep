'use client';

import { useRef, useState } from 'react';
import { CodeGlyph, DockHeader } from './MockExamToolDock';

interface CompilerLanguage {
  /** The id the Execution Service understands (`SUPPORTED_LANGUAGES` in apps/api). */
  id: string;
  label: string;
  /** The shell command the output pane echoes before the program's own output. */
  command: string;
  starter: string;
}

const COMPILER_LANGUAGES: readonly CompilerLanguage[] = [
  {
    id: 'c',
    label: 'C',
    command: 'gcc main.c -o main && ./main',
    starter:
      '#include <stdio.h>\n\nint main(void) {\n  printf("Hello, TOPCIT\\n");\n  return 0;\n}\n',
  },
  {
    id: 'cpp',
    label: 'C++',
    command: 'g++ main.cpp -o main && ./main',
    starter:
      '#include <iostream>\n\nint main() {\n  std::cout << "Hello, TOPCIT" << std::endl;\n  return 0;\n}\n',
  },
  {
    id: 'java',
    label: 'Java',
    command: 'javac Main.java && java Main',
    starter:
      'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, TOPCIT");\n  }\n}\n',
  },
  {
    id: 'python',
    label: 'Python',
    command: 'python3 main.py',
    starter: 'print("Hello, TOPCIT")\n',
  },
];

const DEFAULT_LANGUAGE = COMPILER_LANGUAGES[0] as CompilerLanguage;
const IDLE_OUTPUT = 'Run your code to see the output here.';

export interface MockExamCompilerToolProps {
  /** Runs scratch code and resolves to the text to show (stdout, or the compile/runtime error).
   *  The host wires this to the Execution Service; nothing here is graded or saved. */
  onRunCode: (language: string, sourceCode: string) => Promise<string>;
  onClose: () => void;
}

/**
 * @description The Mock Exam's docked Compiler: a language toggle (C, C++, Java, Python — each with
 * its own "Hello, TOPCIT" starter), a Run button, and a two-column body — a monospace editor on the
 * left (3fr) and the output on the right (2fr). Switching language resets the code and the output.
 * Runs through the host's real runner and echoes the build command above its output; nothing is
 * saved or graded, so it gives no feedback on the exam's own answers (design rule #5).
 * @param props - The host's code runner and the close handler.
 */
export function MockExamCompilerTool({
  onRunCode,
  onClose,
}: MockExamCompilerToolProps): React.JSX.Element {
  const [language, setLanguage] = useState<CompilerLanguage>(DEFAULT_LANGUAGE);
  const [code, setCode] = useState(DEFAULT_LANGUAGE.starter);
  const [output, setOutput] = useState(IDLE_OUTPUT);
  const [running, setRunning] = useState(false);
  // Bumped on every run and language switch so a slow run can't paint over a newer state.
  const runToken = useRef(0);

  function pickLanguage(next: CompilerLanguage): void {
    if (next.id === language.id) return;
    runToken.current += 1;
    setLanguage(next);
    setCode(next.starter);
    setOutput(IDLE_OUTPUT);
    setRunning(false);
  }

  async function run(): Promise<void> {
    const token = ++runToken.current;
    const echoed = `$ ${language.command}`;
    setRunning(true);
    setOutput(`${echoed}\nRunning…`);
    try {
      const result = await onRunCode(language.id, code);
      if (token === runToken.current) setOutput(`${echoed}\n${result}`);
    } catch {
      if (token === runToken.current) {
        setOutput(`${echoed}\nCouldn't run your code right now — try again in a moment.`);
      }
    } finally {
      if (token === runToken.current) setRunning(false);
    }
  }

  return (
    <>
      <DockHeader icon={<CodeGlyph className="size-4" />} title="Compiler" onClose={onClose}>
        <div
          role="group"
          aria-label="Language"
          className="flex gap-1 rounded-full border border-pb-border p-[3px]"
        >
          {COMPILER_LANGUAGES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={language.id === entry.id}
              onClick={() => pickLanguage(entry)}
              className={`h-[26px] rounded-full px-3 text-[11px] font-semibold whitespace-nowrap transition-colors duration-200 ${
                language.id === entry.id
                  ? 'bg-pb-ink text-pb-surface'
                  : 'text-pb-ink hover:bg-pb-surface-3'
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => void run()}
          disabled={running}
          className="h-8 shrink-0 rounded-full bg-pb-ink px-5 text-[12px] font-semibold text-pb-surface transition-colors duration-200 hover:bg-pb-ink-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {running ? 'Running…' : 'Run'}
        </button>
      </DockHeader>

      <div className="grid min-h-0 flex-1 grid-cols-[3fr_2fr] gap-3 p-3">
        <textarea
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Tab') return;
            event.preventDefault();
            const target = event.currentTarget;
            const { selectionStart, selectionEnd } = target;
            const next = `${code.slice(0, selectionStart)}\t${code.slice(selectionEnd)}`;
            setCode(next);
            requestAnimationFrame(() => {
              target.selectionStart = target.selectionEnd = selectionStart + 1;
            });
          }}
          spellCheck={false}
          aria-label="Code"
          className="min-h-0 resize-none rounded-xl border border-pb-border bg-pb-surface-2 px-3.5 py-3 font-mono text-[12px] leading-[1.6] whitespace-pre text-pb-ink outline-none focus:border-pb-ink"
        />
        <div className="flex min-h-0 flex-col gap-1.5">
          <span className="pl-1 text-[11px] font-semibold text-pb-muted">Output</span>
          <pre
            aria-live="polite"
            className="min-h-0 flex-1 overflow-auto rounded-xl border border-pb-green-200 bg-pb-green-50 px-3.5 py-3 font-mono text-[12px] leading-[1.6] whitespace-pre-wrap text-pb-ink"
          >
            {output}
          </pre>
        </div>
      </div>
    </>
  );
}
