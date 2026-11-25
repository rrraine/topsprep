'use client';

import type { MockExamQuestion } from '@topsprep/types';
import { useState } from 'react';
import { MOCK_EXAM_SUBJECT_SHORT_NAME } from '../../constants/mock-exam.constant';
import { isQuestionListNavKey, nextQuestionListIndex } from './question-list-nav';

/** One official subject's slice of the paper, in paper order. */
export interface MockExamSubjectGroup {
  code: string;
  name: string;
  /** Paper indexes (0-based) of this subject's questions. */
  indexes: number[];
}

/** What one question-list row needs: the Mock Exam's own questions fit as they are, and the
 *  Simulation Exam passes the same fields from its practice items. */
export interface MockExamSidebarQuestion {
  readonly id: string;
  /** The item's type as shown in the row, e.g. "Multiple choice". */
  readonly typeLabel: string;
  readonly points: number;
  /** Only read when the list is grouped by subject. */
  readonly subjectCode?: string;
}

/** Groups the paper's questions by subject, keeping the order subjects first appear in. */
export function groupQuestionsBySubject(
  questions: readonly MockExamQuestion[],
): MockExamSubjectGroup[] {
  const groups: MockExamSubjectGroup[] = [];
  questions.forEach((question, index) => {
    const group = groups.find((candidate) => candidate.code === question.subjectCode);
    if (group) group.indexes.push(index);
    else groups.push({ code: question.subjectCode, name: question.subjectName, indexes: [index] });
  });
  return groups;
}

export interface MockExamSidebarProps {
  readonly questions: readonly MockExamSidebarQuestion[];
  /** The M1–M4 groups (Mock Exam). Omit for one flat list in paper order with no subject
   *  headings (Simulation Exam, whose paper doesn't follow the M1–M4 order). */
  readonly groups?: readonly MockExamSubjectGroup[];
  readonly currentIndex: number;
  readonly answeredIndexes: ReadonlySet<number>;
  /** Rows that are only partly answered (a Simulation Exam number split into parts, some of them
   *  answered). Shown with a dash in the box; they still count as left in the tracking table. */
  readonly partialIndexes?: ReadonlySet<number>;
  readonly flaggedIndexes: ReadonlySet<number>;
  readonly onJumpTo: (index: number) => void;
}

function ExpandSign({ open }: { open: boolean }): React.JSX.Element {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center rounded-[5px] border border-pb-border-strong text-[11px] leading-none font-bold">
      {open ? '−' : '+'}
    </span>
  );
}

const TRACKING_GRID = 'grid grid-cols-[minmax(0,1fr)_46px_46px_40px]';

/** Arrow Up/Down, Home and End move focus between the visible question rows. */
function handleListKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
  if (!isQuestionListNavKey(event.key)) return;
  const rows = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-question-row]'),
  );
  const focused = rows.findIndex((row) => row === document.activeElement);
  // Only steer focus that is already on a question row (group toggles keep their own keys).
  if (focused === -1) return;
  const next = nextQuestionListIndex(event.key, focused, rows.length);
  if (next === -1) return;
  event.preventDefault();
  rows[next]?.focus();
}

/**
 * @description The exam's left panel (prototype `exShowSide` aside; SCREEN_SPECS.md §S8): a
 * "Question list" (each row: answered checkbox, "No.N", item type, red flag dot, points) and a
 * "Tracking progress" table (Left · Review · Total) pinned to the bottom. With `groups` (the Mock
 * Exam) the rows sit in collapsible M1–M4 groups with an expand/collapse-all toggle, the current
 * question's group open, and the table has one row per module plus "All". Without `groups` (the
 * Simulation Exam) it is one flat list in paper order and the table has only the "All" row. The
 * current row carries `aria-current`; Arrow Up/Down, Home and End move between rows.
 */
export function MockExamSidebar({
  questions,
  groups,
  currentIndex,
  answeredIndexes,
  partialIndexes,
  flaggedIndexes,
  onJumpTo,
}: MockExamSidebarProps): React.JSX.Element {
  const activeCode = questions[currentIndex]?.subjectCode;
  const [openOverrides, setOpenOverrides] = useState<Record<string, boolean>>({});
  const isOpen = (code: string): boolean => openOverrides[code] ?? code === activeCode;
  const allOpen = (groups ?? []).every((group) => isOpen(group.code));
  const allLabel = allOpen ? 'Collapse all' : 'Expand all';

  const totalLeft = questions.length - answeredIndexes.size;

  function renderRow(index: number): React.JSX.Element | null {
    const question = questions[index];
    if (!question) return null;
    const current = index === currentIndex;
    const done = answeredIndexes.has(index);
    const partial = !done && (partialIndexes?.has(index) ?? false);
    const flagged = flaggedIndexes.has(index);
    return (
      <button
        key={question.id}
        type="button"
        data-question-row
        onClick={() => onJumpTo(index)}
        aria-current={current ? 'step' : undefined}
        aria-label={`Question ${index + 1}, ${question.typeLabel}, ${question.points} points${
          done ? ', answered' : partial ? ', partly answered' : ', not answered'
        }${flagged ? ', flagged' : ''}`}
        className={`flex w-full items-center gap-2 rounded-[10px] border px-2 py-1.5 text-left text-[12px] text-pb-ink transition-colors duration-200 ${
          current
            ? 'border-pb-track-row-border bg-pb-track-row font-bold hover:brightness-95'
            : 'border-transparent font-medium hover:bg-pb-surface-2'
        }`}
      >
        <span
          className={`flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border text-[10px] font-bold ${
            done
              ? 'border-pb-track-done bg-pb-track-done text-pb-surface'
              : partial
                ? 'border-pb-track-done bg-pb-surface text-pb-track-done'
                : 'border-pb-border-strong bg-pb-surface text-pb-surface'
          }`}
        >
          {done ? '✓' : partial ? '–' : ''}
        </span>
        <span className="shrink-0 whitespace-nowrap">No.{index + 1}</span>
        <span className="min-w-0 flex-1 truncate font-medium text-pb-muted">
          {question.typeLabel}
        </span>
        <span className="flex w-2 shrink-0 justify-center">
          {flagged ? <span className="size-1.5 rounded-full bg-pb-red-600" /> : null}
        </span>
        <span className="shrink-0 text-[11px] font-bold whitespace-nowrap text-pb-green-700">
          {question.points}P
        </span>
      </button>
    );
  }

  return (
    <aside className="hidden min-h-0 flex-col border-r border-pb-border bg-pb-surface lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex">
      <div
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-auto px-3.5 pt-[18px] pb-3"
        onKeyDown={handleListKeyDown}
      >
        <div className="flex min-h-7 items-center justify-between gap-2 pb-1.5 pl-1.5">
          <span id="exam-question-list-label" className="text-[12px] font-bold text-pb-ink">
            Question list
          </span>
          {groups ? (
            <button
              type="button"
              onClick={() =>
                setOpenOverrides(Object.fromEntries(groups.map((group) => [group.code, !allOpen])))
              }
              aria-label={allLabel}
              title={allLabel}
              className="flex size-7 items-center justify-center rounded-lg text-pb-ink transition-colors duration-200 hover:bg-pb-surface-2"
            >
              <ExpandSign open={allOpen} />
            </button>
          ) : null}
        </div>

        {groups ? (
          groups.map((group) => {
            const open = isOpen(group.code);
            const active = group.code === activeCode;
            return (
              <div key={group.code} className="flex flex-col gap-0.5">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() =>
                    setOpenOverrides((current) => ({ ...current, [group.code]: !open }))
                  }
                  className={`flex w-full items-center gap-2 rounded-[10px] px-1.5 py-[7px] text-left text-[12px] text-pb-ink transition-colors duration-200 hover:bg-pb-surface-2 ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  <ExpandSign open={open} />
                  <span className="font-bold text-pb-muted">{group.code}</span>
                  <span className="min-w-0 truncate">{group.name}</span>
                </button>
                {open ? (
                  <div className="flex flex-col gap-0.5 pl-[22px]">
                    {group.indexes.map((index) => renderRow(index))}
                  </div>
                ) : null}
              </div>
            );
          })
        ) : (
          <nav aria-labelledby="exam-question-list-label" className="flex flex-col gap-0.5">
            {questions.map((_, index) => renderRow(index))}
          </nav>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-pb-border px-3.5 pt-3.5 pb-4">
        <div className="px-1.5 text-[12px] font-bold text-pb-ink">Tracking progress</div>
        <div className="overflow-hidden rounded-[14px] border border-pb-border text-[11px] text-pb-ink">
          <div
            className={`${TRACKING_GRID} border-b border-pb-border bg-pb-surface-2 font-semibold text-pb-muted`}
          >
            <span className="px-2.5 py-1.5">{groups ? 'Module' : 'Paper'}</span>
            <span className="py-[7px] text-center">Left</span>
            <span className="py-[7px] text-center">Review</span>
            <span className="py-[7px] text-center">Total</span>
          </div>
          {(groups ?? []).map((group) => {
            const left = group.indexes.filter((index) => !answeredIndexes.has(index)).length;
            const review = group.indexes.filter((index) => flaggedIndexes.has(index)).length;
            return (
              <div
                key={group.code}
                className={`${TRACKING_GRID} border-b border-pb-divider tabular-nums`}
              >
                <span className="truncate px-2.5 py-1.5">
                  <b className="font-bold">{group.code}</b>{' '}
                  {MOCK_EXAM_SUBJECT_SHORT_NAME[group.code] ?? group.name}
                </span>
                <span className="py-1.5 text-center font-semibold">{left}</span>
                <span
                  className={`py-1.5 text-center font-semibold ${
                    review > 0 ? 'text-pb-red-600' : 'text-pb-disabled'
                  }`}
                >
                  {review}
                </span>
                <span className="py-1.5 text-center text-pb-muted">{group.indexes.length}</span>
              </div>
            );
          })}
          <div className={`${TRACKING_GRID} bg-pb-track-row font-bold tabular-nums`}>
            <span className="px-2.5 py-1.5">All</span>
            <span className="py-[7px] text-center">{totalLeft}</span>
            <span className="py-[7px] text-center">{flaggedIndexes.size}</span>
            <span className="py-[7px] text-center">{questions.length}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
