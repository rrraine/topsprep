'use client';

import { useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { Checkbox } from '../Checkbox';
import { ColumnsIcon } from '../icons/ColumnsIcon';

export interface ColumnOption {
  id: string;
  label: string;
}

export interface ColumnVisibilityPopoverProps {
  columns: ColumnOption[];
  visibleColumnIds: string[];
  onToggleColumn: (columnId: string) => void;
  onReset: () => void;
  /** A checked column can't be unchecked once only this many columns remain visible. */
  minVisible?: number;
}

/**
 * @description Icon-only toolbar button that opens a popover of checkboxes for toggling which
 * table columns are shown (e.g. Question, Topic, Type, Difficulty, Status, Last Updated for the
 * Content Bank table — the Actions column is always shown and isn't listed here). A checkbox
 * disables itself rather than unchecking once only `minVisible` columns remain, so the table can
 * never be hidden down to nothing. Selection state is fully controlled by the caller.
 * @param props - The toggleable columns, which are currently visible, and the toggle/reset
 * callbacks.
 */
export function ColumnVisibilityPopover({
  columns,
  visibleColumnIds,
  onToggleColumn,
  onReset,
  minVisible = 1,
}: ColumnVisibilityPopoverProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useClickOutside(rootRef, () => setOpen(false), open);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Toggle column visibility"
        className="pb-hit flex size-9 items-center justify-center rounded-full border border-pb-border bg-pb-surface text-pb-ink transition-[border-color] duration-200 hover:border-pb-ink"
      >
        <ColumnsIcon className="size-4" />
      </button>

      {open ? (
        <div className="absolute top-[calc(100%+10px)] right-0 z-[21] flex w-[min(288px,calc(100vw-2rem))] flex-col rounded-[20px] border border-pb-border bg-pb-surface shadow-pb-pop">
          <div className="flex items-center justify-between border-b border-pb-divider px-5 py-4">
            <p className="text-[13px] font-bold text-pb-ink">Column visibility</p>
            <button
              type="button"
              onClick={onReset}
              className="pb-hit rounded-full bg-pb-ink px-3.5 py-1.5 text-xs font-semibold text-pb-surface transition-[background-color] duration-200 hover:bg-pb-ink-hover"
            >
              Reset
            </button>
          </div>

          <div className="flex max-h-80 flex-col gap-0.5 overflow-y-auto p-2">
            {columns.map((column) => {
              const checked = visibleColumnIds.includes(column.id);
              const disabled = checked && visibleColumnIds.length <= minVisible;
              return (
                <div
                  key={column.id}
                  className="rounded-xl px-3 py-2.5 transition-colors duration-200 hover:bg-pb-surface-3"
                >
                  <Checkbox
                    checked={checked}
                    onChange={() => onToggleColumn(column.id)}
                    label={column.label}
                    disabled={disabled}
                  />
                </div>
              );
            })}
          </div>

          <div className="border-t border-pb-divider px-5 py-3">
            <p className="text-xs text-pb-muted">
              Showing <span className="font-semibold text-pb-ink">{visibleColumnIds.length}</span>{' '}
              of <span className="font-semibold text-pb-ink">{columns.length}</span> columns
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
