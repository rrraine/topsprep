'use client';

import { useState } from 'react';
import { MockExamCompilerTool } from '../mock-exam/MockExamCompilerTool';
import { MockExamDrawTool } from '../mock-exam/MockExamDrawTool';
import { MockExamDiagramTool } from '../mock-exam/MockExamDiagramTool';
import {
  MockExamToolButtons,
  ToolDock,
  rememberDockHeight,
  rememberedDockHeight,
  type DockedTool,
  type MockExamTool,
} from '../mock-exam/MockExamToolDock';
import { ExamCalculatorPopover } from './ExamToolsMenu';

export interface ExamTools {
  /** The footer's Calculator / Compiler / Diagram buttons (icon + label). */
  readonly buttons: React.ReactNode;
  /** The docked Compiler / Diagram panels — render directly under the question area. */
  readonly docks: React.ReactNode;
  /** The floating calculator — render once, anywhere in the page. */
  readonly popover: React.ReactNode;
}

const ALL_TOOLS: readonly MockExamTool[] = ['calculator', 'compiler', 'diagram', 'draw'];

/**
 * @description The exam tools every question page shares (Mock Exam, Zen / Targeted practice, the
 * Pre-assessment): one tool open at a time, the compiler and diagram docked under the question
 * area, the calculator floating. Docked tools stay mounted (hidden) once opened, so closing a panel
 * never throws away the student's code or drawing. The page decides where the three pieces go.
 * @param onRunCode - Runs scratch code for the Compiler.
 * @param enabledTools - Which tools to offer. Defaults to all four (incl. the Draw layer over the
 * question area); Mock Exam passes just
 * `['diagram']` to drop Calculator/Compiler there only.
 */
export function useExamTools(
  onRunCode: (language: string, sourceCode: string) => Promise<string>,
  enabledTools: readonly MockExamTool[] = ALL_TOOLS,
): ExamTools {
  const [tool, setTool] = useState<MockExamTool | null>(null);
  const [openedDocks, setOpenedDocks] = useState<ReadonlySet<DockedTool>>(new Set());
  const [dockHeights, setDockHeights] = useState<Record<DockedTool, number>>(() => ({
    compiler: rememberedDockHeight('compiler'),
    diagram: rememberedDockHeight('diagram'),
  }));

  function toggleTool(next: MockExamTool): void {
    setTool((current) => (current === next ? null : next));
    if (next === 'compiler' || next === 'diagram')
      setOpenedDocks((current) => new Set(current).add(next));
  }

  function changeDockHeight(dock: DockedTool, height: number): void {
    rememberDockHeight(dock, height);
    setDockHeights((current) => ({ ...current, [dock]: height }));
  }

  const close = (): void => setTool(null);

  return {
    buttons: <MockExamToolButtons tool={tool} onToggle={toggleTool} tools={enabledTools} />,
    docks: (
      <>
        {enabledTools.includes('compiler') && openedDocks.has('compiler') ? (
          <div className={tool === 'compiler' ? 'flex shrink-0 flex-col' : 'hidden'}>
            <ToolDock
              label="Compiler"
              height={dockHeights.compiler}
              onHeightChange={(height) => changeDockHeight('compiler', height)}
            >
              <MockExamCompilerTool onRunCode={onRunCode} onClose={close} />
            </ToolDock>
          </div>
        ) : null}
        {enabledTools.includes('diagram') && openedDocks.has('diagram') ? (
          <div className={tool === 'diagram' ? 'flex shrink-0 flex-col' : 'hidden'}>
            <ToolDock
              label="Diagram"
              height={dockHeights.diagram}
              onHeightChange={(height) => changeDockHeight('diagram', height)}
            >
              <MockExamDiagramTool onClose={close} />
            </ToolDock>
          </div>
        ) : null}
      </>
    ),
    popover: (
      <>
        {enabledTools.includes('calculator') && tool === 'calculator' ? (
          <ExamCalculatorPopover onClose={close} />
        ) : null}
        {/* Not offered in the Mock Exam. Stays mounted while hidden so strokes survive closing. */}
        {enabledTools.includes('draw') ? (
          <MockExamDrawTool active={tool === 'draw'} onClose={close} />
        ) : null}
      </>
    ),
  };
}
