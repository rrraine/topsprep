'use client';

import { useState } from 'react';
import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { CursorArrowIcon } from '../icons/CursorArrowIcon';
import { DiamondShapeIcon } from '../icons/DiamondShapeIcon';
import { ExpandIcon } from '../icons/ExpandIcon';
import { GridIcon } from '../icons/GridIcon';
import { ParallelogramShapeIcon } from '../icons/ParallelogramShapeIcon';
import { RectangleShapeIcon } from '../icons/RectangleShapeIcon';
import { TerminalShapeIcon } from '../icons/TerminalShapeIcon';
import { XIcon } from '../icons/XIcon';

/**
 * Integration seam for the eventual draw.io/diagrams.net embed. `<DiagramCanvasSlot />` stubs the
 * body — a real embed should replace it with an `<iframe>` pointed at a self-hosted draw.io
 * instance, driven by the `postMessage` protocol (`configure`/`load`/`autosave` events) to read
 * and write `xmlValue`. Diagramming items are self-assessed against a reference diagram, not
 * auto-graded (design rule), so there is deliberately no pass/fail affordance here — only a link
 * out to the reference once one exists.
 */
export interface DiagramCanvasSlotProps {
  /** draw.io XML for the student's current diagram — `null` until the embed loads a first save. */
  readonly xmlValue: string | null;
  /** Fired with the new XML on every draw.io `autosave` postMessage event, once wired up. */
  readonly onChange: (xml: string) => void;
  /** URL of the reference diagram the student self-assesses against after submission — not
   *  rendered during the attempt, per the "no feedback mid-attempt" rule. */
  readonly referenceDiagramUrl?: string;
  readonly className?: string;
}

/**
 * @description Placeholder for the draw.io canvas embed (Figma's "DiagramEditor" — Mock Exam's
 * Diagramming panel and Practice/Zen's `<DiagrammingPractice />` both use this). The toolbar row
 * (Select/Process/Decision/Terminal/I-O/Connect) is a static illustrative mockup of draw.io's own
 * embedded toolbar, not real app-level UI — draw.io ships its own complete toolbar once embedded
 * in iframe mode, so none of these buttons are wired to anything; the whole toolbar+canvas block
 * gets replaced wholesale by the real iframe later (see `DiagramCanvasSlotProps` for the props it
 * should read/write then).
 *
 * Includes an expand affordance (top-right of the toolbar) that presents the same slot full-screen
 * — draw.io canvases need real room to work in, and a fixed-position overlay toggle keeps whatever
 * element eventually holds the real iframe mounted continuously across expand/collapse, rather
 * than swapping between two separately-rendered copies, so no draw.io state is lost.
 */
export function DiagramCanvasSlot({
  referenceDiagramUrl,
  className = '',
}: DiagramCanvasSlotProps): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);

  const body = (
    <div
      className={`flex w-full flex-col overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white ${
        expanded ? 'h-full' : 'min-h-[280px] sm:min-h-[320px]'
      } ${className}`}
    >
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f3f4f6] bg-[#f9fafb]/70 px-3 py-2">
        <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gold px-2.5 py-1.5 text-xs font-semibold text-navy shadow-sm">
          <CursorArrowIcon className="size-3.5" />
          Select
        </span>
        <span aria-hidden="true" className="h-5 w-px shrink-0 bg-[#e5e7eb]" />
        <ToolbarShapeButton icon={<RectangleShapeIcon className="size-4" />} label="Process" />
        <ToolbarShapeButton icon={<DiamondShapeIcon className="size-4" />} label="Decision" />
        <ToolbarShapeButton icon={<TerminalShapeIcon className="size-4" />} label="Terminal" />
        <ToolbarShapeButton icon={<ParallelogramShapeIcon className="size-4" />} label="I/O" />
        <span aria-hidden="true" className="h-5 w-px shrink-0 bg-[#e5e7eb]" />
        <span className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-2.5 py-1.5 text-xs font-semibold text-[#6a7282]">
          <ArrowRightIcon className="size-3.5" />
          Connect
        </span>
        <div className="flex flex-1 justify-end">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-label={expanded ? 'Exit full-screen' : 'Expand canvas'}
            className="flex items-center justify-center rounded-lg p-1.5 text-[#6a7282] transition-colors duration-150 hover:bg-[#f3f4f6] active:scale-90"
          >
            {expanded ? <XIcon className="size-4" /> : <ExpandIcon className="size-4" />}
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-2 bg-white p-6 text-center">
        <GridIcon className="size-8 text-[#d1d5dc]" />
        <p className="text-sm font-medium text-[#99a1af]">Select a shape and click to place it</p>
        <p className="text-xs text-[#d1d5dc]">
          Double-click a shape to label it · Connect draws arrows
        </p>
        {referenceDiagramUrl ? (
          <p className="pt-1 text-[10px] text-[#d1d5dc]">
            Reference diagram available for comparison after you finish.
          </p>
        ) : null}
      </div>
    </div>
  );

  if (!expanded) return body;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/40 p-4 backdrop-blur-sm motion-safe:animate-[modal-backdrop-in_200ms_ease-out_forwards]">
      <div className="mx-auto flex w-full max-w-5xl flex-1 motion-safe:animate-[modal-panel-in_220ms_ease-out_forwards]">
        {body}
      </div>
    </div>
  );
}

function ToolbarShapeButton({
  icon,
  label,
}: {
  icon: React.ReactNode;
  label: string;
}): React.JSX.Element {
  return (
    <span className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-2.5 py-1.5 text-xs font-semibold text-[#6a7282]">
      {icon}
      {label}
    </span>
  );
}
