'use client';

import { useEffect, useState } from 'react';
import { XIcon } from '../icons/XIcon';

export type MockExamQuestionNavState = 'current' | 'flagged' | 'answered' | 'unanswered';

function questionNavState(
  index: number,
  currentIndex: number,
  answeredIndexes: ReadonlySet<number>,
  flaggedIndexes: ReadonlySet<number>,
): MockExamQuestionNavState {
  if (index === currentIndex) return 'current';
  if (flaggedIndexes.has(index)) return 'flagged';
  if (answeredIndexes.has(index)) return 'answered';
  return 'unanswered';
}

const NAV_BUTTON_CLASSES: Record<MockExamQuestionNavState, string> = {
  current: 'bg-gold text-white shadow-sm',
  flagged: 'bg-[#fffbeb] text-[#8a6a1f] border border-[#fee685] hover:bg-[#fef3c7]',
  answered: 'bg-[#fff1c9] text-[#8a6a1f] border border-gold/30 hover:bg-[#ffe9a8]',
  unanswered: 'bg-[#f3f4f6] text-[#99a1af] hover:bg-[#e5e7eb]',
};

export interface MockExamSidebarProps {
  readonly examTitle: string;
  readonly examSubtitle: string;
  readonly totalQuestions: number;
  readonly answeredCount: number;
  readonly currentIndex: number;
  readonly answeredIndexes: ReadonlySet<number>;
  readonly flaggedIndexes: ReadonlySet<number>;
  readonly onJumpTo: (index: number) => void;
  readonly onSubmit: () => void;
  readonly onExit: () => void;
  /** Controls the below-desktop slide-over drawer. Ignored at desktop widths, where the sidebar
   *  always renders as a fixed rail. */
  readonly drawerOpen: boolean;
  readonly onDrawerClose: () => void;
}

/**
 * @description The Mock Exam sidebar (Figma 520:3594 and equivalents on all four type frames) —
 * "Mock Exam" label, exam title/subtitle/answered-count, a numbered question-nav grid with a
 * Current/Answered/Flagged legend, and pinned Submit Exam / Exit actions. Reusable across every
 * question type, since the shell swaps only its center panel.
 *
 * Renders as a fixed ~200px rail at desktop widths (`lg:`), and collapses into a right-anchored
 * slide-over drawer below that — both share the same inner content so the question-nav and Submit
 * Exam action stay reachable at every viewport size, per the responsive spec.
 */
export function MockExamSidebar(props: MockExamSidebarProps): React.JSX.Element {
  const { drawerOpen, onDrawerClose } = props;

  return (
    <>
      <aside className="hidden h-full w-[200px] shrink-0 flex-col border-l border-[#f3f4f6] bg-white lg:flex">
        <SidebarContent {...props} />
      </aside>

      <SidebarDrawer open={drawerOpen} onClose={onDrawerClose}>
        <SidebarContent {...props} />
      </SidebarDrawer>
    </>
  );
}

function SidebarContent({
  examTitle,
  examSubtitle,
  totalQuestions,
  answeredCount,
  currentIndex,
  answeredIndexes,
  flaggedIndexes,
  onJumpTo,
  onSubmit,
  onExit,
}: Omit<MockExamSidebarProps, 'drawerOpen' | 'onDrawerClose'>): React.JSX.Element {
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-[52px] shrink-0 items-end border-b border-[#f3f4f6] px-4 pb-3">
        <p className="text-[10px] font-bold tracking-wider text-[#d1d5dc] uppercase">Mock Exam</p>
      </div>

      <div className="flex shrink-0 flex-col border-b border-[#f3f4f6] px-4 py-3">
        <p className="text-xs font-semibold text-navy">{examTitle}</p>
        <p className="pt-0.5 text-[11px] text-[#99a1af]">{examSubtitle}</p>
        <p className="pt-2 text-[10px] text-[#99a1af]">
          <span className="font-semibold text-navy">{answeredCount}</span> / {totalQuestions}{' '}
          answered
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <p className="text-[10px] font-bold tracking-wider text-[#99a1af] uppercase">Questions</p>

        <div className="grid grid-cols-5 gap-1.5 pt-3">
          {Array.from({ length: totalQuestions }, (_, index) => {
            const state = questionNavState(index, currentIndex, answeredIndexes, flaggedIndexes);
            return (
              <button
                key={index}
                type="button"
                onClick={() => onJumpTo(index)}
                aria-current={state === 'current' ? 'step' : undefined}
                aria-label={`Question ${index + 1}${state === 'flagged' ? ' (flagged)' : state === 'answered' ? ' (answered)' : ''}`}
                className={`flex aspect-square items-center justify-center rounded-md text-[11px] font-bold transition-all duration-150 active:scale-90 ${NAV_BUTTON_CLASSES[state]}`}
              >
                {index + 1}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-1.5 pt-4">
          <LegendRow swatchClassName="bg-gold" label="Current" />
          <LegendRow swatchClassName="border border-gold/30 bg-[#fff1c9]" label="Answered" />
          <LegendRow swatchClassName="border border-[#fee685] bg-[#fffbeb]" label="Flagged" />
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-[#f3f4f6] p-4">
        <button
          type="button"
          onClick={onSubmit}
          className="h-9 rounded-lg bg-navy text-xs font-bold text-white transition-colors duration-150 hover:bg-navy-dark active:scale-[0.98]"
        >
          Submit Exam
        </button>
        <button
          type="button"
          onClick={onExit}
          className="h-9 rounded-lg border border-[#e5e7eb] text-xs font-semibold text-[#4a5565] transition-colors duration-150 hover:bg-[#f9fafb] active:scale-[0.98]"
        >
          Exit
        </button>
      </div>
    </div>
  );
}

function LegendRow({
  swatchClassName,
  label,
}: {
  swatchClassName: string;
  label: string;
}): React.JSX.Element {
  return (
    <span className="flex items-center gap-2 text-[10px] text-[#99a1af]">
      <span className={`size-3 rounded ${swatchClassName}`} />
      {label}
    </span>
  );
}

const DRAWER_CLOSE_ANIMATION_MS = 200;

/** Right-anchored slide-over for the sidebar below the desktop breakpoint. Mirrors `Modal`'s
 *  mount/close-animation lifecycle rather than reusing `Modal` directly, since this panel is
 *  edge-anchored (slides in from the right) instead of centered. */
function SidebarDrawer({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}): React.JSX.Element | null {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    setClosing(true);
    const timeout = setTimeout(() => setMounted(false), DRAWER_CLOSE_ANIMATION_MS);
    return () => clearTimeout(timeout);
  }, [open, mounted]);

  useEffect(() => {
    if (!mounted) return;
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mounted, onClose]);

  if (!mounted) return null;

  const backdropAnimation = closing
    ? 'motion-safe:animate-[modal-backdrop-out_200ms_ease-in_forwards]'
    : 'motion-safe:animate-[modal-backdrop-in_200ms_ease-out_forwards]';
  const panelAnimation = closing
    ? 'motion-safe:animate-[drawer-panel-out_200ms_ease-in_forwards]'
    : 'motion-safe:animate-[drawer-panel-in_220ms_ease-out_forwards]';

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/40 backdrop-blur-sm lg:hidden ${backdropAnimation}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Question navigator"
        className={`absolute inset-y-0 right-0 flex w-[85vw] max-w-[320px] flex-col bg-white shadow-2xl ${panelAnimation}`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close question navigator"
          className="absolute top-3 right-3 z-10 rounded-full bg-[#f3f4f6] p-1.5 text-[#4a5565] transition-colors duration-150 hover:bg-[#e5e7eb] active:scale-90"
        >
          <XIcon className="size-3.5" />
        </button>
        {children}
      </div>
    </div>
  );
}
