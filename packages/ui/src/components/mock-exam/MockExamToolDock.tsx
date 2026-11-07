'use client';

import { useRef } from 'react';
import { XIcon } from '../icons/XIcon';

/** The Mock Exam footer's tools. Calculator is a floating popover; the other two are docked. */
export type MockExamTool = 'calculator' | 'compiler' | 'diagram' | 'draw';
export type DockedTool = 'compiler' | 'diagram';

export const DOCK_MIN_HEIGHT = 140;
/** Largest the dock may grow, as a fraction of the viewport height (`max-h-[70vh]`). */
const DOCK_MAX_VIEWPORT_FRACTION = 0.7;
export const DOCK_DEFAULT_HEIGHT: Record<DockedTool, number> = { compiler: 300, diagram: 400 };

/** Dock heights the student has dragged to, kept for as long as the app stays open (a page reload
 *  starts over) so reopening a tool — even after leaving and re-entering the exam — keeps its size. */
const dockHeightMemory: Partial<Record<DockedTool, number>> = {};

/** The remembered height for a docked tool, or its default. */
export function rememberedDockHeight(tool: DockedTool): number {
  return dockHeightMemory[tool] ?? DOCK_DEFAULT_HEIGHT[tool];
}

/** Remembers a docked tool's height for the rest of the session. */
export function rememberDockHeight(tool: DockedTool, height: number): void {
  dockHeightMemory[tool] = height;
}

/** Clamps a dock height to 140px – 70vh. Reads the viewport, so call it from events, not render. */
export function clampDockHeight(height: number): number {
  const max = Math.max(DOCK_MIN_HEIGHT, window.innerHeight * DOCK_MAX_VIEWPORT_FRACTION);
  return Math.round(Math.min(Math.max(height, DOCK_MIN_HEIGHT), max));
}

/** The dock's own max height (70vh), for the resize handle's `aria-valuemax`. Falls back to
 *  `DOCK_MIN_HEIGHT` during SSR, same as `clampDockHeight`. */
export function maxDockHeight(): number {
  return typeof window === 'undefined'
    ? DOCK_MIN_HEIGHT
    : Math.max(DOCK_MIN_HEIGHT, window.innerHeight * DOCK_MAX_VIEWPORT_FRACTION);
}

// --- Icons -------------------------------------------------------------------------------------

const GLYPH_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function CalculatorGlyph({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg {...GLYPH_PROPS} className={className}>
      <rect x="5" y="3" width="14" height="18" rx="3" />
      <path d="M9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" />
    </svg>
  );
}

export function CodeGlyph({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg {...GLYPH_PROPS} className={className}>
      <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />
    </svg>
  );
}

export function DiagramGlyph({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg {...GLYPH_PROPS} className={className}>
      <rect x="3" y="3" width="7" height="6" rx="1.5" />
      <rect x="14" y="15" width="7" height="6" rx="1.5" />
      <path d="M6.5 9v5.5a1 1 0 0 0 1 1H14" />
    </svg>
  );
}

export function DrawGlyph({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg {...GLYPH_PROPS} className={className}>
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

const TOOL_BUTTONS: ReadonlyArray<{
  id: MockExamTool;
  label: string;
  Glyph: (props: { className?: string }) => React.JSX.Element;
}> = [
  { id: 'calculator', label: 'Calculator', Glyph: CalculatorGlyph },
  { id: 'compiler', label: 'Compiler', Glyph: CodeGlyph },
  { id: 'diagram', label: 'Diagram', Glyph: DiagramGlyph },
  { id: 'draw', label: 'Draw', Glyph: DrawGlyph },
];

export interface MockExamToolButtonsProps {
  /** The tool currently open, or `null`. */
  tool: MockExamTool | null;
  /** Clicking the open tool's button closes it; clicking another opens that one instead. */
  onToggle: (tool: MockExamTool) => void;
  /** Which tools to show. Defaults to all four. */
  tools?: readonly MockExamTool[];
}

/**
 * @description The exam footer's tool buttons — up to Calculator, Compiler, Diagram — as pills with
 * the icon and its label side by side (the open one outlined ink on light mint). Controlled: the shell owns which tool is
 * open, because the docked panels render in the main column, not in the footer.
 * @param props - The open tool, the toggle handler, and which tools to show.
 */
export function MockExamToolButtons({
  tool,
  onToggle,
  tools = ['calculator', 'compiler', 'diagram', 'draw'],
}: MockExamToolButtonsProps): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-2">
      {TOOL_BUTTONS.filter(({ id }) => tools.includes(id)).map(({ id, label, Glyph }) => (
        <button
          key={id}
          type="button"
          aria-pressed={tool === id}
          onClick={() => onToggle(id)}
          className={`flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[12px] font-semibold whitespace-nowrap text-pb-ink transition-colors duration-200 hover:border-pb-ink ${
            tool === id ? 'border-pb-ink bg-pb-green-50' : 'border-pb-border bg-pb-surface'
          }`}
        >
          <Glyph className="size-[18px] shrink-0" />
          {label}
        </button>
      ))}
    </div>
  );
}

// --- Dock --------------------------------------------------------------------------------------

export interface ToolDockProps {
  /** Accessible name of the panel, e.g. "Compiler". */
  label: string;
  height: number;
  onHeightChange: (height: number) => void;
  children: React.ReactNode;
}

const KEYBOARD_STEP_PX = 20;

/**
 * @description A tool panel docked at the bottom of the Mock Exam's main column, under the question
 * area (it never touches the question list or the module tabs). A 44px grip pill on its top edge
 * drags the height — pointer events, `row-resize` cursor — clamped to 140px – 70vh; the question
 * area above shrinks to fit. Flat: `--pb-surface` with a 1px top border, no shadow. The grip is
 * also a keyboard-operable separator (Arrow Up/Down).
 * @param props - Panel name, controlled height, and the tool's own header + body.
 */
export function ToolDock({
  label,
  height,
  onHeightChange,
  children,
}: ToolDockProps): React.JSX.Element {
  const drag = useRef<{ startY: number; startHeight: number } | null>(null);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    drag.current = { startY: event.clientY, startHeight: height };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    const active = drag.current;
    if (!active) return;
    // Dragging up (smaller clientY) makes the panel taller.
    onHeightChange(clampDockHeight(active.startHeight + (active.startY - event.clientY)));
  }

  function endDrag(): void {
    drag.current = null;
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const delta = event.key === 'ArrowUp' ? KEYBOARD_STEP_PX : -KEYBOARD_STEP_PX;
    onHeightChange(clampDockHeight(height + delta));
  }

  return (
    <section
      aria-label={label}
      style={{ height }}
      className="relative flex max-h-[70vh] min-h-[140px] shrink-0 flex-col border-t border-pb-border bg-pb-surface"
    >
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={`Resize ${label} panel`}
        aria-valuenow={height}
        aria-valuemin={DOCK_MIN_HEIGHT}
        aria-valuemax={maxDockHeight()}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        className="group absolute top-0 left-1/2 z-10 flex h-5 w-14 -translate-x-1/2 -translate-y-1/2 cursor-row-resize touch-none items-center justify-center outline-none"
      >
        <span className="h-1.5 w-11 rounded-full bg-pb-border-strong transition-colors duration-200 group-hover:bg-pb-ink group-focus-visible:bg-pb-ink" />
      </div>
      {children}
    </section>
  );
}

export interface DockHeaderProps {
  icon: React.ReactNode;
  title: string;
  onClose: () => void;
  /** The tool's own controls, laid out after the title (add a `flex-1` spacer to push some right). */
  children?: React.ReactNode;
}

/**
 * @description The docked panel's 48px header row: tool icon, title, the tool's controls, and an X
 * close button with a 44px hit area.
 */
export function DockHeader({ icon, title, onClose, children }: DockHeaderProps): React.JSX.Element {
  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-b border-pb-border pr-1.5 pl-4">
      <span className="flex shrink-0 items-center gap-2 text-[13px] font-bold text-pb-ink">
        {icon}
        {title}
      </span>
      {children}
      <button
        type="button"
        onClick={onClose}
        aria-label={`Close ${title}`}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3 hover:text-pb-ink"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
