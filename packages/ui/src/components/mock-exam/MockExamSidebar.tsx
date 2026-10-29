'use client';

import { useState } from 'react';
import { FlagIcon } from '../icons/FlagIcon';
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

/** One module's slice of the paper, in question order — e.g. `{ code: 'M1', name: 'Software
 * Development', itemCount: 4 }` meaning questions 0-3 belong to M1, matching
 * `MockExamStructure.subjects`' own shape. Optional: real attempts don't carry this yet (the
 * backend's attempt response has no per-question subject tag), so the sidebar falls back to a
 * flat ungrouped grid when it's omitted — see this component's doc comment. */
export interface MockExamSidebarSubject {
  code: string;
  name: string;
  itemCount: number;
}

export interface MockExamSidebarProps {
  readonly examTitle: string;
  readonly examSubtitle: string;
  readonly totalQuestions: number;
  readonly answeredCount: number;
  readonly currentIndex: number;
  readonly answeredIndexes: ReadonlySet<number>;
  readonly flaggedIndexes: ReadonlySet<number>;
  /** Display label per question, in question order, e.g. "Multiple choice" — shown in the
   *  grouped question-list row. Ignored when `subjects` is omitted. */
  readonly questionTypeLabels?: readonly string[];
  /** Enables the module-grouped "Question list" + "Tracking progress" view
   *  (`screenshots/15-mock-exam.jpg`) instead of the flat numbered grid. */
  readonly subjects?: readonly MockExamSidebarSubject[];
  readonly onJumpTo: (index: number) => void;
  readonly onSubmit: () => void;
  readonly onExit: () => void;
  /** Controls the below-desktop slide-over drawer. Ignored at desktop widths, where the sidebar
   *  always renders as a fixed rail. */
  readonly drawerOpen: boolean;
  readonly onDrawerClose: () => void;
}

interface SubjectRange {
  subject: MockExamSidebarSubject;
  start: number;
  end: number;
}

function subjectRanges(subjects: readonly MockExamSidebarSubject[]): SubjectRange[] {
  let start = 0;
  return subjects.map((subject) => {
    const range = { subject, start, end: start + subject.itemCount };
    start = range.end;
    return range;
  });
}

/**
 * @description The Mock Exam sidebar (`screenshots/15-mock-exam.jpg`, SCREEN_SPECS.md §S8). Two
 * modes:
 * - **Grouped** (when `subjects` is passed): a collapsible "Question list" per module (each item
 *   row shows its number and type) and a "Tracking progress" table (Module/Left/Review/Total +
 *   an "All" row). This is what the reference screenshot shows.
 * - **Flat** (the default, `subjects` omitted): the original ungrouped numbered grid. Real Mock
 *   Exam attempts run in this mode today — the backend's attempt response has no per-question
 *   subject tag yet, so there's nothing to group by outside of mock/demo data. The grouped view
 *   is fully built and will switch on automatically the moment a caller can supply `subjects`.
 *
 * Renders as a fixed ~200px rail at desktop widths (`lg:`), and collapses into a right-anchored
 * slide-over drawer below that — both share the same inner content.
 */
export function MockExamSidebar(props: MockExamSidebarProps): React.JSX.Element {
  const { drawerOpen, onDrawerClose } = props;

  return (
    <>
      <aside className="hidden h-full w-[220px] shrink-0 flex-col border-l border-pb-border bg-pb-surface lg:flex">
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
  questionTypeLabels,
  subjects,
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
        {subjects && subjects.length > 0 ? (
          <GroupedQuestionNav
            subjects={subjects}
            questionTypeLabels={questionTypeLabels ?? []}
            currentIndex={currentIndex}
            answeredIndexes={answeredIndexes}
            flaggedIndexes={flaggedIndexes}
            onJumpTo={onJumpTo}
          />
        ) : (
          <FlatQuestionNav
            totalQuestions={totalQuestions}
            currentIndex={currentIndex}
            answeredIndexes={answeredIndexes}
            flaggedIndexes={flaggedIndexes}
            onJumpTo={onJumpTo}
          />
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-pb-border p-4">
        <button
          type="button"
          onClick={onSubmit}
          className="h-9 rounded-full bg-pb-green-700 text-xs font-bold text-pb-surface transition-colors duration-150 hover:bg-pb-green-800 active:scale-[0.98]"
        >
          Finish session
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

function FlatQuestionNav({
  totalQuestions,
  currentIndex,
  answeredIndexes,
  flaggedIndexes,
  onJumpTo,
}: {
  totalQuestions: number;
  currentIndex: number;
  answeredIndexes: ReadonlySet<number>;
  flaggedIndexes: ReadonlySet<number>;
  onJumpTo: (index: number) => void;
}): React.JSX.Element {
  return (
    <>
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
        <LegendRow swatchClassName="border border-pb-green-300 bg-pb-green-100" label="Answered" />
        <LegendRow swatchClassName="border border-pb-red-300 bg-pb-red-50" label="Flagged" />
      </div>
    </>
  );
}

function GroupedQuestionNav({
  subjects,
  questionTypeLabels,
  currentIndex,
  answeredIndexes,
  flaggedIndexes,
  onJumpTo,
}: {
  subjects: readonly MockExamSidebarSubject[];
  questionTypeLabels: readonly string[];
  currentIndex: number;
  answeredIndexes: ReadonlySet<number>;
  flaggedIndexes: ReadonlySet<number>;
  onJumpTo: (index: number) => void;
}): React.JSX.Element {
  const ranges = subjectRanges(subjects);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const totals = ranges.reduce(
    (acc, { subject }) => ({
      left: acc.left,
      review: acc.review,
      total: acc.total + subject.itemCount,
    }),
    { left: 0, review: 0, total: 0 },
  );
  for (const { start, end } of ranges) {
    for (let index = start; index < end; index += 1) {
      if (!answeredIndexes.has(index)) totals.left += 1;
      if (flaggedIndexes.has(index)) totals.review += 1;
    }
  }

  return (
    <>
      <div className="mb-1 flex items-center justify-between">
        <p className="text-[10px] font-bold tracking-wider text-pb-faint uppercase">
          Question list
        </p>
      </div>

      <div className="flex flex-col gap-1">
        {ranges.map(({ subject, start, end }) => {
          const isCollapsed = collapsed.has(subject.code);
          return (
            <div key={subject.code}>
              <button
                type="button"
                onClick={() =>
                  setCollapsed((previous) => {
                    const next = new Set(previous);
                    if (next.has(subject.code)) next.delete(subject.code);
                    else next.add(subject.code);
                    return next;
                  })
                }
                className="flex w-full items-center gap-1.5 py-1.5 text-left text-xs font-bold text-pb-ink"
              >
                <span className="w-3 text-pb-faint">{isCollapsed ? '+' : '−'}</span>
                {subject.code} {subject.name}
              </button>

              {isCollapsed ? null : (
                <div className="flex flex-col gap-1 pb-1 pl-4">
                  {Array.from({ length: end - start }, (_, offset) => {
                    const index = start + offset;
                    const state = questionNavState(
                      index,
                      currentIndex,
                      answeredIndexes,
                      flaggedIndexes,
                    );
                    return (
                      <button
                        key={index}
                        type="button"
                        onClick={() => onJumpTo(index)}
                        aria-current={state === 'current' ? 'step' : undefined}
                        className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition-colors duration-150 ${
                          state === 'current'
                            ? 'bg-pb-green-50 font-bold text-pb-ink'
                            : 'text-pb-muted hover:bg-pb-surface-2'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-3.5 shrink-0 rounded-full border ${
                            state === 'answered' || state === 'current'
                              ? 'border-pb-green-500 bg-pb-green-500'
                              : state === 'flagged'
                                ? 'border-pb-red-300 bg-pb-red-50'
                                : 'border-pb-border-strong bg-pb-surface'
                          }`}
                        />
                        <span className="min-w-0 flex-1 truncate">No.{offset + 1}</span>
                        <span className="shrink-0 text-pb-faint">
                          {questionTypeLabels[index] ?? ''}
                        </span>
                        {flaggedIndexes.has(index) ? (
                          <FlagIcon className="size-2.5 shrink-0 text-pb-red-600" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 border-t border-pb-divider pt-3">
        <p className="mb-2 text-[10px] font-bold tracking-wider text-pb-faint uppercase">
          Tracking progress
        </p>
        <table className="w-full text-[10px]">
          <thead>
            <tr className="text-pb-faint">
              <th className="pb-1 text-left font-semibold">Module</th>
              <th className="pb-1 text-right font-semibold">Left</th>
              <th className="pb-1 text-right font-semibold">Review</th>
              <th className="pb-1 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {ranges.map(({ subject, start, end }) => {
              let left = 0;
              let review = 0;
              for (let index = start; index < end; index += 1) {
                if (!answeredIndexes.has(index)) left += 1;
                if (flaggedIndexes.has(index)) review += 1;
              }
              return (
                <tr key={subject.code} className="border-t border-pb-divider">
                  <td className="truncate py-1 text-pb-ink">
                    {subject.code} {subject.name}
                  </td>
                  <td className="py-1 text-right text-pb-ink tabular-nums">{left}</td>
                  <td className="py-1 text-right text-pb-ink tabular-nums">{review}</td>
                  <td className="py-1 text-right text-pb-ink tabular-nums">{subject.itemCount}</td>
                </tr>
              );
            })}
            <tr className="border-t border-pb-border font-bold">
              <td className="py-1 text-pb-ink">All</td>
              <td className="py-1 text-right text-pb-ink tabular-nums">{totals.left}</td>
              <td className="py-1 text-right text-pb-ink tabular-nums">{totals.review}</td>
              <td className="py-1 text-right text-pb-ink tabular-nums">{totals.total}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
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
