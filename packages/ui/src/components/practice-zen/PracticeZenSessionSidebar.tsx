'use client';

import type { PracticeQuestionNavItem, PracticeQuestionType } from '@topsprep/types';
import { SidebarDrawer } from '../shared/SidebarDrawer';

export type PracticeQuestionNavState = 'current' | 'flagged' | 'answered' | 'unanswered';

function questionNavState(
  questionId: string,
  currentQuestionId: string,
  answeredQuestionIds: ReadonlySet<string>,
  flaggedQuestionIds: ReadonlySet<string>,
): PracticeQuestionNavState {
  if (questionId === currentQuestionId) return 'current';
  if (flaggedQuestionIds.has(questionId)) return 'flagged';
  if (answeredQuestionIds.has(questionId)) return 'answered';
  return 'unanswered';
}

const NAV_BUTTON_CLASSES: Record<PracticeQuestionNavState, string> = {
  current: 'bg-gold text-white shadow-sm',
  flagged: 'bg-[#fffbeb] text-[#8a6a1f] border border-[#fee685] hover:bg-[#fef3c7]',
  answered: 'bg-[#fff1c9] text-[#8a6a1f] border border-gold/30 hover:bg-[#ffe9a8]',
  unanswered: 'bg-[#f3f4f6] text-[#99a1af] hover:bg-[#e5e7eb]',
};

const ITEM_TYPE_DOT_CLASSES: Record<PracticeQuestionType, string> = {
  mcq: 'bg-[#00d492]',
  'short-answer': 'bg-[#00d3f3]',
  diagramming: 'bg-[#c27aff]',
  programming: 'bg-[#51a2ff]',
};

const ITEM_TYPE_LABELS: Record<PracticeQuestionType, string> = {
  mcq: 'Multiple Choice',
  'short-answer': 'Short Answer',
  diagramming: 'Diagramming',
  programming: 'Programming',
};

export interface PracticeZenSessionSidebarProps {
  readonly sessionTitle: string;
  /** e.g. "Zen Mode" or "Study Area". */
  readonly modeLabel: string;
  readonly sessionNumber: number;
  readonly questions: readonly PracticeQuestionNavItem[];
  readonly currentQuestionId: string;
  readonly answeredQuestionIds: ReadonlySet<string>;
  readonly flaggedQuestionIds: ReadonlySet<string>;
  readonly onJumpTo: (questionId: string) => void;
  readonly onExit: () => void;
  /** Controls the below-desktop slide-over drawer. Ignored at desktop widths, where the sidebar
   *  always renders as a fixed rail. */
  readonly drawerOpen: boolean;
  readonly onDrawerClose: () => void;
}

/**
 * @description Study Area/Zen Mode's session sidebar (Figma 520:128 and equivalents on all three
 * Short Answer frames) — "Session" label, session title/mode/position, a numbered question-nav
 * grid decorated with a per-item-type color dot (Zen sessions mix item types), a
 * Current/Answered/Flagged legend, an Item Types legend, and a single Finish Session action. No
 * Submit button — unlike Mock Exam, there's no attempt to submit; progress saves per item.
 *
 * Renders as a fixed ~200px rail at desktop widths (`lg:`), and collapses into a right-anchored
 * slide-over drawer below that, mirroring `<MockExamSidebar />`'s responsive behavior.
 */
export function PracticeZenSessionSidebar(
  props: PracticeZenSessionSidebarProps,
): React.JSX.Element {
  const { drawerOpen, onDrawerClose } = props;

  return (
    <>
      <aside className="hidden h-full w-[200px] shrink-0 flex-col border-l border-[#f3f4f6] bg-white lg:flex">
        <SidebarContent {...props} />
      </aside>

      <SidebarDrawer open={drawerOpen} onClose={onDrawerClose} label="Session navigator">
        <SidebarContent {...props} />
      </SidebarDrawer>
    </>
  );
}

function SidebarContent({
  sessionTitle,
  modeLabel,
  sessionNumber,
  questions,
  currentQuestionId,
  answeredQuestionIds,
  flaggedQuestionIds,
  onJumpTo,
  onExit,
}: Omit<PracticeZenSessionSidebarProps, 'drawerOpen' | 'onDrawerClose'>): React.JSX.Element {
  const presentTypes = Array.from(new Set(questions.map((question) => question.type)));

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-[52px] shrink-0 items-end border-b border-[#f3f4f6] px-4 pb-3">
        <p className="text-[10px] font-bold tracking-wider text-[#d1d5dc] uppercase">Session</p>
      </div>

      <div className="flex shrink-0 flex-col border-b border-[#f3f4f6] px-4 py-3">
        <p className="text-xs font-semibold text-navy">{sessionTitle}</p>
        <p className="pt-0.5 text-[11px] text-[#99a1af]">
          {modeLabel} · Session {sessionNumber}
        </p>
        <p className="pt-2 text-[10px] text-[#99a1af]">
          <span className="font-semibold text-navy">{answeredQuestionIds.size}</span> /{' '}
          {questions.length} answered
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <p className="text-[10px] font-bold tracking-wider text-[#99a1af] uppercase">Questions</p>

        <div className="grid grid-cols-5 gap-1.5 pt-3">
          {questions.map((question, index) => {
            const state = questionNavState(
              question.id,
              currentQuestionId,
              answeredQuestionIds,
              flaggedQuestionIds,
            );
            return (
              <button
                key={question.id}
                type="button"
                onClick={() => onJumpTo(question.id)}
                aria-current={state === 'current' ? 'step' : undefined}
                aria-label={`Question ${index + 1}${state === 'flagged' ? ' (flagged)' : state === 'answered' ? ' (answered)' : ''}`}
                className={`relative flex aspect-square items-center justify-center rounded-md text-[11px] font-bold transition-all duration-150 active:scale-90 ${NAV_BUTTON_CLASSES[state]}`}
              >
                {index + 1}
                <span
                  aria-hidden="true"
                  className={`absolute -top-0.5 right-1.5 size-1.5 rounded-full ${ITEM_TYPE_DOT_CLASSES[question.type]}`}
                />
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-1.5 pt-4">
          <LegendRow swatchClassName="bg-gold" label="Current" />
          <LegendRow swatchClassName="border border-gold/30 bg-[#fff1c9]" label="Answered" />
          <LegendRow swatchClassName="border border-[#fee685] bg-[#fffbeb]" label="Flagged" />
        </div>

        {presentTypes.length > 0 ? (
          <div className="flex flex-col gap-1.5 border-t border-[#f3f4f6] pt-3 mt-3">
            <p className="text-[10px] font-bold tracking-wider text-[#d1d5dc] uppercase">
              Item types
            </p>
            {presentTypes.map((type) => (
              <span key={type} className="flex items-center gap-2 text-[10px] text-[#99a1af]">
                <span className={`size-1.5 rounded-full ${ITEM_TYPE_DOT_CLASSES[type]}`} />
                {ITEM_TYPE_LABELS[type]}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-[#f3f4f6] p-4">
        <button
          type="button"
          onClick={onExit}
          className="h-9 w-full rounded-lg border border-[#e5e7eb] text-xs font-semibold text-[#4a5565] transition-colors duration-150 hover:bg-[#f9fafb] active:scale-[0.98]"
        >
          Finish Session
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
