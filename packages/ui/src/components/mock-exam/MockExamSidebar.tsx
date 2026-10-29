'use client';

import { SidebarDrawer } from '../shared/SidebarDrawer';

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
  current: 'bg-pb-green-700 text-pb-surface',
  flagged: 'bg-pb-red-50 text-pb-red-700 border border-pb-red-300 hover:brightness-95',
  answered: 'bg-pb-green-100 text-pb-green-700 border border-pb-green-300 hover:bg-pb-green-150',
  unanswered: 'bg-pb-surface-3 text-pb-faint hover:bg-pb-border',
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
      <aside className="hidden h-full w-[200px] shrink-0 flex-col border-l border-pb-border bg-pb-surface lg:flex">
        <SidebarContent {...props} />
      </aside>

      <SidebarDrawer open={drawerOpen} onClose={onDrawerClose} label="Question navigator">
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
      <div className="flex h-[52px] shrink-0 items-end border-b border-pb-border px-4 pb-3">
        <p className="text-[10px] font-bold tracking-wider text-pb-faint uppercase">Mock Exam</p>
      </div>

      <div className="flex shrink-0 flex-col border-b border-pb-border px-4 py-3">
        <p className="text-xs font-semibold text-pb-ink">{examTitle}</p>
        <p className="pt-0.5 text-[11px] text-pb-faint">{examSubtitle}</p>
        <p className="pt-2 text-[10px] text-pb-faint">
          <span className="font-semibold text-pb-ink">{answeredCount}</span> / {totalQuestions}{' '}
          answered
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <p className="text-[10px] font-bold tracking-wider text-pb-faint uppercase">Questions</p>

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
          <LegendRow swatchClassName="bg-pb-green-700" label="Current" />
          <LegendRow
            swatchClassName="border border-pb-green-300 bg-pb-green-100"
            label="Answered"
          />
          <LegendRow swatchClassName="border border-pb-red-300 bg-pb-red-50" label="Flagged" />
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-pb-border p-4">
        <button
          type="button"
          onClick={onSubmit}
          className="h-9 rounded-lg bg-pb-ink text-xs font-bold text-pb-surface transition-colors duration-150 hover:bg-pb-ink-hover active:scale-[0.98]"
        >
          Submit Exam
        </button>
        <button
          type="button"
          onClick={onExit}
          className="h-9 rounded-lg border border-pb-border text-xs font-semibold text-pb-muted transition-colors duration-150 hover:bg-pb-surface-2 active:scale-[0.98]"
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
    <span className="flex items-center gap-2 text-[10px] text-pb-faint">
      <span className={`size-3 rounded ${swatchClassName}`} />
      {label}
    </span>
  );
}
