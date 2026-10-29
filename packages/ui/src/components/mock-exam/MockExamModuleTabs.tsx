'use client';

import type { MockExamSidebarSubject } from './MockExamSidebar';

export interface MockExamModuleTabsProps {
  subjects: readonly MockExamSidebarSubject[];
  /** The module the current question belongs to. */
  activeCode: string;
  /** Jumps to that module's first question. */
  onSelect: (subjectCode: string) => void;
}

/**
 * @description The right-edge module-jump rail (`screenshots/15-mock-exam.jpg`): a thin vertical
 * strip of M1-M4 tabs past the question-list sidebar, letting the student jump straight to a
 * domain's first question. Only rendered when the caller can supply `subjects` — see
 * `MockExamSidebar`'s doc comment on why real attempts don't have this grouping data yet.
 */
export function MockExamModuleTabs({
  subjects,
  activeCode,
  onSelect,
}: MockExamModuleTabsProps): React.JSX.Element {
  return (
    <div className="hidden w-12 shrink-0 flex-col items-center gap-2 border-l border-pb-border bg-pb-surface py-4 lg:flex">
      {subjects.map((subject) => (
        <button
          key={subject.code}
          type="button"
          onClick={() => onSelect(subject.code)}
          aria-pressed={subject.code === activeCode}
          className={`flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-bold transition-colors duration-150 ${
            subject.code === activeCode
              ? 'bg-pb-ink text-pb-surface'
              : 'text-pb-muted hover:bg-pb-surface-2'
          }`}
        >
          {subject.code}
        </button>
      ))}
    </div>
  );
}
