import { GridIcon } from '../icons/GridIcon';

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
 * @description Placeholder for the draw.io canvas embed (Programming's `<CodeExecutionPanelSlot />`
 * sibling for Diagramming items). Renders a bordered, labeled box in place of the real iframe —
 * see the `DiagramCanvasSlotProps` doc comment for the props the real embed should accept.
 */
export function DiagramCanvasSlot({ className = '' }: DiagramCanvasSlotProps): React.JSX.Element {
  return (
    <div
      className={`flex h-full min-h-[279px] w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-[#e5e7eb] bg-[#f9fafb] ${className}`}
    >
      <div className="flex size-11 items-center justify-center rounded-full bg-white shadow-sm">
        <GridIcon className="size-5 text-[#99a1af]" />
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-[#4a5565]">Diagram canvas</p>
        <p className="mt-0.5 max-w-[280px] text-xs text-[#99a1af]">
          The draw.io editor will load here. Self-assessed against a reference diagram after you
          submit — not auto-graded.
        </p>
      </div>
    </div>
  );
}
