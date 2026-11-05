'use client';

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { XIcon } from '../icons/XIcon';

type ExamTool = 'calculator' | 'compiler' | 'uml';

/** Where a tool window sits, and (for resizable ones) its size — kept per tool for the session so
 *  closing and reopening a tool puts it back where the student left it. */
interface PanelLayout {
  x: number;
  y: number;
  width?: number;
  height?: number;
}

interface PanelLayoutProps {
  layout: PanelLayout | undefined;
  onLayoutChange: (layout: PanelLayout) => void;
}

export interface ExamToolsMenuProps {
  /** Runs scratch code for the Compiler panel and resolves to the text to show as its output
   *  (stdout, or the compile/runtime error). Supplied by the host app, which owns the API call. */
  onRunCode: (language: string, sourceCode: string) => Promise<string>;
}

const TOOL_LABELS: Record<ExamTool, string> = {
  calculator: 'Calculator',
  compiler: 'Compiler',
  uml: 'UML tool',
};

function ToolGlyph({ tool, className }: { tool: ExamTool; className?: string }): React.JSX.Element {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };
  if (tool === 'calculator') {
    return (
      <svg {...common}>
        <rect x="5" y="3" width="14" height="18" rx="3" />
        <path d="M9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" />
      </svg>
    );
  }
  if (tool === 'compiler') {
    return (
      <svg {...common}>
        <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="3" y="3" width="7" height="6" rx="1.5" />
      <rect x="14" y="15" width="7" height="6" rx="1.5" />
      <path d="M6.5 9v5.5a1 1 0 0 0 1 1H14" />
    </svg>
  );
}

/**
 * @description The exam footer's collapsible Tools (prototype `toolsOpen`): a "Tools" pill at the
 * bottom-left that opens a small menu of Calculator, Compiler and UML tool. Picking one opens it
 * as a floating window beside the menu that the student can drag anywhere by its header; the
 * Compiler and UML windows can also be resized from their bottom-right corner. Collapsing Tools
 * closes any open window too. Only one is open at a time.
 * @param props - The host's code runner for the Compiler panel.
 */
export function ExamToolsMenu({ onRunCode }: ExamToolsMenuProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const [tool, setTool] = useState<ExamTool | null>(null);
  const [layouts, setLayouts] = useState<Partial<Record<ExamTool, PanelLayout>>>({});

  function layoutPropsFor(key: ExamTool): PanelLayoutProps {
    return {
      layout: layouts[key],
      onLayoutChange: (layout) => setLayouts((current) => ({ ...current, [key]: layout })),
    };
  }

  return (
    <div className="relative">
      {open ? (
        <ToolPanels
          tool={tool}
          onClose={() => setTool(null)}
          onRunCode={onRunCode}
          layoutPropsFor={layoutPropsFor}
        />
      ) : null}
      {open ? (
        <div className="absolute bottom-full left-0 z-20 mb-2 flex w-[156px] flex-col gap-1 rounded-[18px] border border-pb-border bg-pb-surface p-1.5 shadow-[0_12px_32px_rgba(53,53,53,0.08)]">
          {(Object.keys(TOOL_LABELS) as ExamTool[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={tool === key}
              onClick={() => setTool((current) => (current === key ? null : key))}
              className={`flex w-full items-center gap-2.5 rounded-[14px] border py-1 pr-3 pl-1 text-left text-[12px] font-semibold text-pb-ink transition-colors duration-200 hover:border-pb-ink ${
                tool === key ? 'border-pb-ink bg-pb-surface-2' : 'border-transparent'
              }`}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-pb-surface-2">
                <ToolGlyph tool={key} className="size-[18px]" />
              </span>
              {TOOL_LABELS[key]}
            </button>
          ))}
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((previous) => !previous);
          if (open) setTool(null);
        }}
        className={`flex h-11 items-center gap-2 rounded-full border pr-3.5 pl-3 text-[12px] font-semibold text-pb-ink transition-colors duration-200 hover:border-pb-ink hover:bg-pb-surface-2 ${
          open ? 'border-pb-ink bg-pb-surface-2' : 'border-pb-border bg-pb-surface'
        }`}
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <rect x="4" y="4" width="6" height="6" rx="1.5" />
            <rect x="14" y="4" width="6" height="6" rx="1.5" />
            <rect x="4" y="14" width="6" height="6" rx="1.5" />
            <rect x="14" y="14" width="6" height="6" rx="1.5" />
          </g>
        </svg>
        Tools
        <svg
          viewBox="0 0 24 24"
          className={`size-3 transition-transform duration-200 ${open ? '' : 'rotate-180'}`}
          aria-hidden="true"
        >
          <path
            d="M5 15l7-7 7 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}

/**
 * @description The Mock Exam footer's tools (prototype `exFootTools`): Calculator, Compiler and
 * UML tool as three always-visible pill buttons instead of a collapsible menu. Each opens the same
 * draggable floating window `ExamToolsMenu` uses, anchored just above the footer's left edge; the
 * open tool's button is outlined ink on light mint. Only one is open at a time.
 * @param props - The host's code runner for the Compiler panel.
 */
export function ExamToolButtons({ onRunCode }: ExamToolsMenuProps): React.JSX.Element {
  const [tool, setTool] = useState<ExamTool | null>(null);
  const [layouts, setLayouts] = useState<Partial<Record<ExamTool, PanelLayout>>>({});

  function layoutPropsFor(key: ExamTool): PanelLayoutProps {
    return {
      layout: layouts[key],
      onLayoutChange: (layout) => setLayouts((current) => ({ ...current, [key]: layout })),
    };
  }

  return (
    <ToolPanelAnchorContext.Provider value={FOOTER_BAR_ANCHOR}>
      <div className="flex items-center gap-2.5">
        {(Object.keys(TOOL_LABELS) as ExamTool[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={tool === key}
            onClick={() => setTool((current) => (current === key ? null : key))}
            className={`flex h-9 items-center gap-2 rounded-full border px-4 text-[12px] font-semibold whitespace-nowrap text-pb-ink transition-colors duration-200 hover:border-pb-ink ${
              tool === key ? 'border-pb-ink bg-pb-green-50' : 'border-pb-border bg-pb-surface'
            }`}
          >
            <ToolGlyph tool={key} className="size-3.5" />
            {TOOL_LABELS[key]}
          </button>
        ))}
      </div>
      <ToolPanels
        tool={tool}
        onClose={() => setTool(null)}
        onRunCode={onRunCode}
        layoutPropsFor={layoutPropsFor}
      />
    </ToolPanelAnchorContext.Provider>
  );
}

/**
 * @description The practice footer's tools: a round tools button that slides the Calculator,
 * Compiler and UML tool pills out sideways beside it (and tucks them back in, closing any open
 * tool window). The pills open the same draggable floating windows as `ExamToolButtons`.
 * @param props - The host's code runner for the Compiler panel.
 */
export function ExamToolsRail({ onRunCode }: ExamToolsMenuProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const [tool, setTool] = useState<ExamTool | null>(null);
  const [layouts, setLayouts] = useState<Partial<Record<ExamTool, PanelLayout>>>({});

  function layoutPropsFor(key: ExamTool): PanelLayoutProps {
    return {
      layout: layouts[key],
      onLayoutChange: (layout) => setLayouts((current) => ({ ...current, [key]: layout })),
    };
  }

  return (
    <ToolPanelAnchorContext.Provider value={FOOTER_BAR_ANCHOR}>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? 'Hide tools' : 'Show tools'}
          title={open ? 'Hide tools' : 'Show tools'}
          onClick={() => {
            if (open) setTool(null);
            setOpen((previous) => !previous);
          }}
          className={`flex size-9 shrink-0 items-center justify-center rounded-full border text-pb-ink transition-colors duration-200 hover:border-pb-ink ${
            open ? 'border-pb-ink bg-pb-green-50' : 'border-pb-border bg-pb-surface'
          }`}
        >
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
              <rect x="4" y="4" width="6" height="6" rx="1.5" />
              <rect x="14" y="4" width="6" height="6" rx="1.5" />
              <rect x="4" y="14" width="6" height="6" rx="1.5" />
              <rect x="14" y="14" width="6" height="6" rx="1.5" />
            </g>
          </svg>
        </button>
        <div
          className={`flex items-center gap-2.5 overflow-hidden transition-[max-width,opacity] duration-300 ease-out motion-reduce:transition-none ${
            open ? 'max-w-[420px] opacity-100' : 'pointer-events-none max-w-0 opacity-0'
          }`}
          aria-hidden={!open}
        >
          {(Object.keys(TOOL_LABELS) as ExamTool[]).map((key) => (
            <button
              key={key}
              type="button"
              tabIndex={open ? 0 : -1}
              aria-pressed={tool === key}
              onClick={() => setTool((current) => (current === key ? null : key))}
              className={`flex h-9 shrink-0 items-center gap-2 rounded-full border px-4 text-[12px] font-semibold whitespace-nowrap text-pb-ink transition-colors duration-200 hover:border-pb-ink ${
                tool === key ? 'border-pb-ink bg-pb-green-50' : 'border-pb-border bg-pb-surface'
              }`}
            >
              <ToolGlyph tool={key} className="size-3.5" />
              {TOOL_LABELS[key]}
            </button>
          ))}
        </div>
      </div>
      {open ? (
        <ToolPanels
          tool={tool}
          onClose={() => setTool(null)}
          onRunCode={onRunCode}
          layoutPropsFor={layoutPropsFor}
        />
      ) : null}
    </ToolPanelAnchorContext.Provider>
  );
}

/** Where a tool window first opens (before it's dragged): beside the collapsible Tools menu by
 *  default, or just above the footer's left edge for the Mock Exam's footer buttons. */
const ToolPanelAnchorContext = createContext<{ left: number; bottom: number }>({
  left: 188,
  bottom: 84,
});
const FOOTER_BAR_ANCHOR = { left: 20, bottom: 74 };

/**
 * @description The Calculator as the Mock Exam footer opens it: the same draggable floating
 * window the other exam screens use, anchored just above the footer (clear of the question list
 * on desktop widths). The Mock Exam's Compiler and Diagram tools are docked panels instead — only
 * the Calculator stays a popover.
 * @param props - Close handler.
 */
export function ExamCalculatorPopover({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [layout, setLayout] = useState<PanelLayout | undefined>(undefined);
  // Past the 268px question list on desktop widths; the list is hidden below `lg` (1024px).
  const anchor = {
    left: typeof window !== 'undefined' && window.innerWidth >= 1024 ? 288 : 20,
    bottom: 84,
  };
  return (
    <ToolPanelAnchorContext.Provider value={anchor}>
      <CalculatorPanel onClose={onClose} layout={layout} onLayoutChange={setLayout} />
    </ToolPanelAnchorContext.Provider>
  );
}

function ToolPanels({
  tool,
  onClose,
  onRunCode,
  layoutPropsFor,
}: {
  tool: ExamTool | null;
  onClose: () => void;
  onRunCode: ExamToolsMenuProps['onRunCode'];
  layoutPropsFor: (key: ExamTool) => PanelLayoutProps;
}): React.JSX.Element | null {
  if (tool === 'calculator') {
    return <CalculatorPanel onClose={onClose} {...layoutPropsFor('calculator')} />;
  }
  if (tool === 'compiler') {
    return (
      <CompilerPanel onRunCode={onRunCode} onClose={onClose} {...layoutPropsFor('compiler')} />
    );
  }
  if (tool === 'uml') return <UmlSketchPanel onClose={onClose} {...layoutPropsFor('uml')} />;
  return null;
}

const CLOSE_BUTTON_CLASS =
  'flex size-7 shrink-0 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3 hover:text-pb-ink';

/** Gap kept between a dragged window and the viewport edge. */
const VIEWPORT_MARGIN = 8;

interface FloatingToolPanelProps extends PanelLayoutProps {
  title: string;
  /** Extra header controls (language pills, Add class…), placed before the close button. */
  actions?: React.ReactNode;
  onClose: () => void;
  /** Adds a bottom-right resize handle; its size is then remembered in `layout`. */
  resizable?: boolean;
  /** Default size and min limits, e.g. `w-[460px] min-w-[340px]`. */
  sizeClassName: string;
  children: React.ReactNode;
}

/**
 * @description A tool window that floats above the exam: dragged by its header (the header's own
 * controls still work normally), kept inside the viewport, and — when `resizable` — resizable
 * from its bottom-right corner. It opens just above the footer beside the Tools menu, or wherever
 * the student last left it.
 */
function FloatingToolPanel({
  title,
  actions,
  onClose,
  resizable = false,
  sizeClassName,
  layout,
  onLayoutChange,
  children,
}: FloatingToolPanelProps): React.JSX.Element {
  const anchor = useContext(ToolPanelAnchorContext);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragOffset = useRef<{ x: number; y: number } | null>(null);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(
    layout ? { x: layout.x, y: layout.y } : null,
  );
  const onLayoutChangeRef = useRef(onLayoutChange);
  useEffect(() => {
    onLayoutChangeRef.current = onLayoutChange;
  }, [onLayoutChange]);

  // First open: it renders anchored above the footer, then switches to top/left coordinates so a
  // resize grows down/right from where it is and dragging has a starting point.
  useLayoutEffect(() => {
    if (position) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (rect) setPosition({ x: rect.left, y: rect.top });
  }, [position]);

  // Remember a resize, so reopening the tool restores its size as well as its place.
  useEffect(() => {
    const panel = panelRef.current;
    if (!resizable || !panel) return;
    const observer = new ResizeObserver(() => {
      const rect = panel.getBoundingClientRect();
      onLayoutChangeRef.current({
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
      });
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [resizable]);

  function clampToViewport(x: number, y: number): { x: number; y: number } {
    const width = panelRef.current?.getBoundingClientRect().width ?? 0;
    return {
      x: Math.min(Math.max(VIEWPORT_MARGIN, x), window.innerWidth - width - VIEWPORT_MARGIN),
      y: Math.min(Math.max(VIEWPORT_MARGIN, y), window.innerHeight - 48),
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    if ((event.target as HTMLElement).closest('button, input, textarea, select')) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragOffset.current = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    const offset = dragOffset.current;
    if (!offset) return;
    setPosition(clampToViewport(event.clientX - offset.x, event.clientY - offset.y));
  }

  function handlePointerUp(): void {
    if (!dragOffset.current) return;
    dragOffset.current = null;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    onLayoutChange({
      x: rect.left,
      y: rect.top,
      ...(resizable ? { width: rect.width, height: rect.height } : {}),
    });
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={title}
      className={`fixed z-30 flex max-h-[calc(100vh-16px)] max-w-[calc(100vw-16px)] flex-col gap-2.5 rounded-[20px] border border-pb-border bg-pb-surface p-3.5 shadow-[0_12px_32px_rgba(53,53,53,0.08)] ${
        resizable ? 'resize overflow-hidden' : ''
      } ${sizeClassName}`}
      style={{
        ...(position ? { left: position.x, top: position.y } : anchor),
        ...(layout?.width ? { width: layout.width } : {}),
        ...(layout?.height ? { height: layout.height } : {}),
      }}
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex shrink-0 cursor-move touch-none items-center justify-between gap-2.5 select-none"
      >
        <span className="text-[12px] font-bold text-pb-ink">{title}</span>
        <div className="flex items-center gap-1.5">
          {actions}
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className={CLOSE_BUTTON_CLASS}
          >
            <XIcon className="size-3.5" />
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

// --- Calculator --------------------------------------------------------------------------------

type CalcOperator = '+' | '−' | '×' | '÷';

const CALC_KEYS = [
  'C',
  '⌫',
  '%',
  '÷',
  '7',
  '8',
  '9',
  '×',
  '4',
  '5',
  '6',
  '−',
  '1',
  '2',
  '3',
  '+',
  '±',
  '0',
  '.',
  '=',
] as const;

function isCalcOperator(key: string): key is CalcOperator {
  return key === '+' || key === '−' || key === '×' || key === '÷';
}

function applyOperator(left: number, right: number, operator: CalcOperator): number {
  if (operator === '+') return left + right;
  if (operator === '−') return left - right;
  if (operator === '×') return left * right;
  return right === 0 ? Number.NaN : left / right;
}

function formatCalc(value: number): string {
  if (!Number.isFinite(value)) return 'Error';
  return String(Number.parseFloat(value.toPrecision(12)));
}

/** A basic running-total calculator — each operator applies to the result so far, like a pocket
 *  calculator. Evaluated with plain arithmetic, never `eval`. */
function CalculatorPanel({
  onClose,
  layout,
  onLayoutChange,
}: { onClose: () => void } & PanelLayoutProps): React.JSX.Element {
  const [display, setDisplay] = useState('0');
  const [stored, setStored] = useState<number | null>(null);
  const [operator, setOperator] = useState<CalcOperator | null>(null);
  const [freshEntry, setFreshEntry] = useState(true);

  function press(key: (typeof CALC_KEYS)[number]): void {
    if (key === 'C') {
      setDisplay('0');
      setStored(null);
      setOperator(null);
      setFreshEntry(true);
      return;
    }
    if (display === 'Error') {
      setDisplay(/^[0-9.]$/.test(key) ? (key === '.' ? '0.' : key) : '0');
      setStored(null);
      setOperator(null);
      setFreshEntry(false);
      return;
    }
    if (/^[0-9]$/.test(key)) {
      setDisplay((current) => (freshEntry || current === '0' ? key : current + key));
      setFreshEntry(false);
      return;
    }
    if (key === '.') {
      setDisplay((current) =>
        freshEntry ? '0.' : current.includes('.') ? current : current + '.',
      );
      setFreshEntry(false);
      return;
    }
    if (key === '⌫') {
      if (freshEntry) return;
      setDisplay((current) => (current.length > 1 ? current.slice(0, -1) : '0'));
      return;
    }
    if (key === '±') {
      setDisplay((current) => formatCalc(-Number.parseFloat(current)));
      return;
    }
    if (key === '%') {
      setDisplay((current) => formatCalc(Number.parseFloat(current) / 100));
      return;
    }

    if (key !== '=' && !isCalcOperator(key)) return;
    const value = Number.parseFloat(display);
    const result =
      stored !== null && operator && !freshEntry ? applyOperator(stored, value, operator) : value;
    if (key === '=') {
      setDisplay(
        formatCalc(stored !== null && operator ? applyOperator(stored, value, operator) : value),
      );
      setStored(null);
      setOperator(null);
    } else {
      setDisplay(formatCalc(result));
      setStored(result);
      setOperator(key);
    }
    setFreshEntry(true);
  }

  return (
    <FloatingToolPanel
      title="Calculator"
      onClose={onClose}
      sizeClassName="w-[232px]"
      layout={layout}
      onLayoutChange={onLayoutChange}
    >
      <div
        aria-live="polite"
        className="flex h-[52px] items-center justify-end overflow-hidden rounded-xl border border-pb-green-200 bg-pb-green-50 px-3.5 text-[20px] font-bold whitespace-nowrap text-pb-ink tabular-nums"
      >
        {display}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {CALC_KEYS.map((key) => {
          const isOperator = ['÷', '×', '−', '+', '='].includes(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => press(key)}
              className={`h-[42px] rounded-xl border border-pb-border text-[14px] font-semibold transition-colors duration-200 hover:border-pb-ink ${
                key === '='
                  ? 'bg-pb-ink text-pb-surface'
                  : isOperator
                    ? 'bg-pb-surface-2 text-pb-ink'
                    : 'bg-pb-surface text-pb-ink'
              }`}
            >
              {key}
            </button>
          );
        })}
      </div>
    </FloatingToolPanel>
  );
}

// --- Compiler ----------------------------------------------------------------------------------

const COMPILER_LANGUAGES: Array<{ id: string; label: string; starter: string }> = [
  { id: 'python', label: 'Python', starter: 'print("Hello, TOPCIT")\n' },
  {
    id: 'java',
    label: 'Java',
    starter:
      'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, TOPCIT");\n  }\n}\n',
  },
  {
    id: 'c',
    label: 'C',
    starter:
      '#include <stdio.h>\n\nint main(void) {\n  printf("Hello, TOPCIT\\n");\n  return 0;\n}\n',
  },
];

/** A scratch editor: pick a language, write code, run it, read the output. Nothing here is saved
 *  or graded — it's a working pad, like the calculator. */
function CompilerPanel({
  onRunCode,
  onClose,
  layout,
  onLayoutChange,
}: {
  onRunCode: ExamToolsMenuProps['onRunCode'];
  onClose: () => void;
} & PanelLayoutProps): React.JSX.Element {
  const [language, setLanguage] = useState(COMPILER_LANGUAGES[0]!.id);
  const [code, setCode] = useState(COMPILER_LANGUAGES[0]!.starter);
  const [output, setOutput] = useState('Run your code to see the output here.');
  const [running, setRunning] = useState(false);

  function pickLanguage(id: string): void {
    const starterOf = (langId: string): string | undefined =>
      COMPILER_LANGUAGES.find((entry) => entry.id === langId)?.starter;
    // Swap in the new language's starter only if the code is still the untouched old starter.
    if (code === starterOf(language)) setCode(starterOf(id) ?? '');
    setLanguage(id);
  }

  async function run(): Promise<void> {
    setRunning(true);
    setOutput('Running…');
    try {
      setOutput(await onRunCode(language, code));
    } catch {
      setOutput("Couldn't run your code right now — try again in a moment.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <FloatingToolPanel
      title="Compiler"
      onClose={onClose}
      resizable
      sizeClassName="h-[400px] min-h-[320px] w-[460px] min-w-[340px]"
      layout={layout}
      onLayoutChange={onLayoutChange}
      actions={
        <div
          role="group"
          aria-label="Language"
          className="flex gap-1 rounded-full border border-pb-border p-[3px]"
        >
          {COMPILER_LANGUAGES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={language === entry.id}
              onClick={() => pickLanguage(entry.id)}
              className={`h-[26px] rounded-full px-3 text-[11px] font-semibold transition-colors duration-200 ${
                language === entry.id
                  ? 'bg-pb-ink text-pb-surface'
                  : 'text-pb-ink hover:bg-pb-surface-3'
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>
      }
    >
      <textarea
        value={code}
        onChange={(event) => setCode(event.target.value)}
        spellCheck={false}
        aria-label="Code"
        className="min-h-[96px] flex-1 resize-none rounded-xl border border-pb-border bg-pb-surface-2 px-3 py-2.5 font-mono text-[12px] leading-[1.6] whitespace-pre text-pb-ink outline-none focus:border-pb-ink"
      />
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-pb-muted">Output</span>
        <button
          type="button"
          onClick={() => void run()}
          disabled={running}
          className="h-8 rounded-full bg-pb-ink px-4 text-[12px] font-semibold text-pb-surface transition-colors duration-200 hover:bg-pb-ink-hover"
        >
          {running ? 'Running…' : 'Run'}
        </button>
      </div>
      <pre
        aria-live="polite"
        className="h-[96px] shrink-0 overflow-auto rounded-xl border border-pb-green-200 bg-pb-green-50 px-3 py-2.5 font-mono text-[12px] leading-[1.6] whitespace-pre-wrap text-pb-ink"
      >
        {output}
      </pre>
    </FloatingToolPanel>
  );
}

// --- UML sketch --------------------------------------------------------------------------------

interface UmlBox {
  id: number;
  x: number;
  y: number;
  name: string;
  body: string;
}

const UML_BOX_WIDTH = 140;

/** A scratch canvas of class boxes — add one, rename it, list its members, drag it by its header.
 *  Like the other tools it's a working pad: nothing is saved or submitted. */
function UmlSketchPanel({
  onClose,
  layout,
  onLayoutChange,
}: { onClose: () => void } & PanelLayoutProps): React.JSX.Element {
  const [boxes, setBoxes] = useState<UmlBox[]>([]);
  const nextId = useRef(1);
  const drag = useRef<{ id: number; offsetX: number; offsetY: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  function addClass(): void {
    const id = nextId.current++;
    const slot = (id - 1) % 6;
    setBoxes((current) => [
      ...current,
      {
        id,
        x: 16 + (slot % 3) * 170,
        y: 16 + Math.floor(slot / 3) * 130,
        name: `Class${id}`,
        body: '',
      },
    ]);
  }

  function updateBox(id: number, patch: Partial<UmlBox>): void {
    setBoxes((current) => current.map((box) => (box.id === id ? { ...box, ...patch } : box)));
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    const active = drag.current;
    const canvas = canvasRef.current;
    if (!active || !canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const x = Math.min(
      Math.max(0, event.clientX - bounds.left - active.offsetX),
      bounds.width - UML_BOX_WIDTH,
    );
    const y = Math.min(
      Math.max(0, event.clientY - bounds.top - active.offsetY),
      bounds.height - 40,
    );
    updateBox(active.id, { x, y });
  }

  return (
    <FloatingToolPanel
      title="UML tool"
      onClose={onClose}
      resizable
      sizeClassName="h-[350px] min-h-[260px] w-[560px] min-w-[360px]"
      layout={layout}
      onLayoutChange={onLayoutChange}
      actions={
        <>
          <button
            type="button"
            onClick={addClass}
            className="h-[30px] rounded-full bg-pb-ink px-3.5 text-[11px] font-semibold text-pb-surface transition-colors duration-200 hover:bg-pb-ink-hover"
          >
            Add class
          </button>
          <button
            type="button"
            onClick={() => setBoxes([])}
            disabled={boxes.length === 0}
            className="h-[30px] rounded-full border-[1.5px] border-pb-red-600 bg-pb-surface px-3.5 text-[11px] font-semibold text-pb-red-600 transition-colors duration-200 hover:bg-pb-red-50"
          >
            Clear
          </button>
        </>
      }
    >
      <div
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerLeave={() => (drag.current = null)}
        className="relative min-h-0 flex-1 overflow-hidden rounded-[14px] border border-pb-border bg-pb-surface-2"
        style={{
          backgroundImage: 'radial-gradient(rgba(53,53,53,0.12) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      >
        {boxes.length === 0 ? (
          <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-[12px] text-pb-muted">
            Add a class to start sketching. Drag a class by its header.
          </p>
        ) : null}
        {boxes.map((box) => (
          <div
            key={box.id}
            className="absolute overflow-hidden rounded-[10px] border-[1.5px] border-pb-ink bg-pb-surface text-[11px]"
            style={{ left: box.x, top: box.y, width: UML_BOX_WIDTH }}
          >
            <div
              onPointerDown={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                drag.current = {
                  id: box.id,
                  offsetX: event.clientX - rect.left,
                  offsetY: event.clientY - rect.top,
                };
              }}
              className="cursor-grab touch-none border-b-[1.5px] border-pb-ink bg-pb-green-50 px-1.5 py-1 active:cursor-grabbing"
            >
              <input
                value={box.name}
                onChange={(event) => updateBox(box.id, { name: event.target.value })}
                aria-label="Class name"
                className="w-full bg-transparent text-center text-[12px] font-bold text-pb-ink outline-none"
              />
            </div>
            <textarea
              value={box.body}
              onChange={(event) => updateBox(box.id, { body: event.target.value })}
              aria-label="Class members"
              placeholder="- field: Type"
              className="block h-[52px] w-full resize-none px-2 py-1.5 font-mono text-[11px] leading-normal text-pb-ink outline-none placeholder:text-pb-faint"
            />
          </div>
        ))}
      </div>
    </FloatingToolPanel>
  );
}
