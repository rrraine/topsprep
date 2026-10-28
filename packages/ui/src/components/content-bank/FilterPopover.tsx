'use client';

import { useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { Checkbox } from '../Checkbox';
import { FunnelIcon } from '../icons/FunnelIcon';
import { PlusIcon } from '../icons/PlusIcon';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterGroup {
  id: string;
  label: string;
  options: FilterOption[];
}

export interface FilterPopoverProps {
  groups: FilterGroup[];
  /** Selected option values per group id. A group with no entry (or an empty array) means "all". */
  selected: Record<string, string[]>;
  onToggleOption: (groupId: string, value: string) => void;
  onClearAll: () => void;
}

/**
 * @description "Filter by" toolbar button that opens a popover of accordion filter groups (Topic,
 * Type, Difficulty, Status for the Content Bank table). Each group expands independently to reveal
 * its checkbox options; a badge on the group header shows how many of its options are selected.
 * Selection state is fully controlled by the caller — this component only renders the groups and
 * reports toggles/clears.
 * @param props - The filter groups to render, the current selection, and change callbacks.
 */
// Below this many options, a search box is just extra clutter for a group an admin can scan at a
// glance (Type, Difficulty, Status); above it (Topic, with hundreds of real syllabus topics),
// scrolling a flat checkbox list to find one is impractical without narrowing it first.
const SEARCHABLE_OPTION_THRESHOLD = 8;

export function FilterPopover({
  groups,
  selected,
  onToggleOption,
  onClearAll,
}: FilterPopoverProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const [expandedGroupIds, setExpandedGroupIds] = useState<string[]>([]);
  const [searchByGroupId, setSearchByGroupId] = useState<Record<string, string>>({});
  const rootRef = useRef<HTMLDivElement>(null);
  useClickOutside(rootRef, () => setOpen(false), open);

  const activeCount = Object.values(selected).reduce((sum, values) => sum + values.length, 0);

  function toggleExpanded(groupId: string): void {
    setExpandedGroupIds((prev) =>
      prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId],
    );
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="pb-hit flex h-9 items-center gap-2 rounded-full border border-pb-border bg-pb-surface px-3.5 text-xs font-semibold text-pb-ink transition-[border-color] duration-200 hover:border-pb-ink"
      >
        <FunnelIcon className="size-3.5" />
        Filter by
        {activeCount > 0 ? (
          <span className="flex size-4 items-center justify-center rounded-full bg-pb-green-500 text-[10px] font-bold text-pb-ink">
            {activeCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute top-[calc(100%+10px)] left-0 z-[21] flex w-[min(320px,calc(100vw-2rem))] flex-col rounded-[20px] border border-pb-border bg-pb-surface shadow-pb-pop">
          <div className="flex items-center justify-between border-b border-pb-divider px-5 py-4">
            <p className="text-[13px] font-bold text-pb-ink">Filters</p>
            <button
              type="button"
              onClick={onClearAll}
              disabled={activeCount === 0}
              className="pb-hit text-xs font-medium text-pb-green-700 hover:underline disabled:pointer-events-none disabled:opacity-40"
            >
              Clear all
            </button>
          </div>

          <div className="flex max-h-96 flex-col overflow-y-auto">
            {groups.map((group) => {
              const expanded = expandedGroupIds.includes(group.id);
              const groupSelectedCount = selected[group.id]?.length ?? 0;
              const isSearchable = group.options.length > SEARCHABLE_OPTION_THRESHOLD;
              const search = searchByGroupId[group.id]?.trim().toLowerCase() ?? '';
              const visibleOptions =
                isSearchable && search
                  ? group.options.filter((option) => option.label.toLowerCase().includes(search))
                  : group.options;

              return (
                <div key={group.id} className="border-b border-pb-border last:border-b-0">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(group.id)}
                    aria-expanded={expanded}
                    className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors duration-200 hover:bg-pb-surface-2"
                  >
                    <span className="flex items-center gap-2 text-[13px] font-semibold text-pb-ink">
                      {group.label}
                      {groupSelectedCount > 0 ? (
                        <span className="rounded-full bg-pb-green-50 px-1.5 py-0.5 text-[11px] font-semibold text-pb-green-700">
                          {groupSelectedCount}
                        </span>
                      ) : null}
                    </span>
                    <PlusIcon
                      className={`size-4 shrink-0 text-pb-muted transition-transform duration-150 ${
                        expanded ? 'rotate-45' : ''
                      }`}
                    />
                  </button>

                  {expanded ? (
                    <div className="flex flex-col gap-2.5 px-5 pb-4">
                      {isSearchable ? (
                        <input
                          type="text"
                          value={searchByGroupId[group.id] ?? ''}
                          onChange={(event) =>
                            setSearchByGroupId((prev) => ({
                              ...prev,
                              [group.id]: event.target.value,
                            }))
                          }
                          placeholder={`Search ${group.label.toLowerCase()}…`}
                          className="h-9 w-full rounded-full border border-pb-border bg-pb-surface px-4 text-xs text-pb-ink outline-none transition-[border-color] duration-200 placeholder:text-pb-faint focus:border-pb-ink"
                        />
                      ) : null}
                      <div className="flex max-h-56 flex-col gap-2.5 overflow-y-auto">
                        {visibleOptions.length > 0 ? (
                          visibleOptions.map((option) => (
                            <Checkbox
                              key={option.value}
                              checked={selected[group.id]?.includes(option.value) ?? false}
                              onChange={() => onToggleOption(group.id, option.value)}
                              label={option.label}
                            />
                          ))
                        ) : (
                          <p className="py-1 text-xs text-pb-muted">No matches.</p>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
