'use client';

import type { MockExamSubjectGroup } from './MockExamSidebar';

export interface MockExamModuleTabsProps {
  groups: readonly MockExamSubjectGroup[];
  /** The subject the current question belongs to. */
  activeCode: string | undefined;
  /** Jumps to that subject's first question. */
  onSelect: (group: MockExamSubjectGroup) => void;
}

/**
 * @description The right-edge domain tabs (prototype `exShowNav` nav; SCREEN_SPECS.md §S8): a
 * 60px light-grey rail of M1–M4 tabs that jump to each domain's first question. The current
 * question's domain is outlined ink on the base surface.
 */
export function MockExamModuleTabs({
  groups,
  activeCode,
  onSelect,
}: MockExamModuleTabsProps): React.JSX.Element {
  return (
    <nav
      aria-label="Domains"
      className="hidden flex-col gap-1.5 border-l border-pb-border bg-pb-surface-2 px-2 py-3.5 lg:col-start-3 lg:row-start-1 lg:flex"
    >
      {groups.map((group) => {
        const active = group.code === activeCode;
        return (
          <button
            key={group.code}
            type="button"
            onClick={() => onSelect(group)}
            aria-label={group.name}
            aria-current={active ? 'true' : undefined}
            title={group.name}
            className={`h-11 rounded-xl border text-[13px] transition-colors duration-200 hover:border-pb-ink ${
              active
                ? 'border-pb-ink bg-pb-surface font-bold text-pb-ink'
                : 'border-transparent bg-transparent font-medium text-pb-muted'
            }`}
          >
            {group.code}
          </button>
        );
      })}
    </nav>
  );
}
