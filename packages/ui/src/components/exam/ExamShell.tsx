'use client';

import { PbBrandMark } from '../pebble/PbBrand';
import { ExamZoomControl } from './ExamZoomControl';

export interface ExamShellProps {
  /** Centered in the header, e.g. "Diagnostic assessment". */
  title: string;
  zoomLevel: number;
  onZoomChange: (level: number) => void;
  /** Footer, bottom-left — e.g. the tool buttons from `useExamTools`. */
  footerStart?: React.ReactNode;
  /** Footer, centered — e.g. `ExamQuestionDots`. */
  footerCenter?: React.ReactNode;
  /** Footer, bottom-right — e.g. the End session button. */
  footerEnd?: React.ReactNode;
  /** Docked tool panels, shown between the question area and the footer (`useExamTools().docks`). */
  dock?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * @description Full-screen exam frame (prototype `isExam`): a 64px header bar with the Pebble mark
 * at the left, the title centered, and the text-size control at the right; a scrolling main area;
 * and a 64px footer bar mirroring the header — tools at the left, the question indicator in the
 * middle, the finish action at the right. No sidebar.
 * @param props - Title, zoom state, the three footer slots, and the main content.
 */
export function ExamShell({
  title,
  zoomLevel,
  onZoomChange,
  footerStart,
  footerCenter,
  footerEnd,
  dock,
  children,
}: ExamShellProps): React.JSX.Element {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-pb-surface text-pb-ink">
      <header className="relative grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3.5 border-b border-pb-border bg-pb-surface px-5">
        <div className="flex items-center">
          <PbBrandMark size={26} />
        </div>
        <h1 className="truncate text-center text-[15px] font-bold tracking-[-0.01em]">{title}</h1>
        <div className="flex justify-end">
          <ExamZoomControl level={zoomLevel} onChange={onZoomChange} />
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>

      {dock}

      <footer className="grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-pb-border bg-pb-surface px-5">
        <div className="flex items-center">{footerStart}</div>
        <div className="flex min-w-0 justify-center">{footerCenter}</div>
        <div className="flex items-center justify-end">{footerEnd}</div>
      </footer>
    </div>
  );
}
