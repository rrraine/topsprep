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
        className="flex size-[30px] items-center justify-center rounded-lg border border-[#e5e7eb] text-[#4a5565] hover:bg-[#f9fafb]"
      >
        <ColumnsIcon className="size-4" />
      </button>

      {open ? (
        <div className="absolute top-[calc(100%+8px)] right-0 z-20 flex w-72 flex-col rounded-xl bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-[#f3f4f6] px-5 py-4">
            <p className="font-heading text-base font-semibold text-[#101828]">Column Visibility</p>
            <button
              type="button"
              onClick={onReset}
              className="rounded-lg bg-[#f5b731] px-3 py-1.5 text-xs font-semibold text-[#101828] hover:brightness-95"
            >
              Reset
            </button>
          </div>

          <div className="flex max-h-80 flex-col gap-0.5 overflow-y-auto p-2">
            {columns.map((column) => {
              const checked = visibleColumnIds.includes(column.id);
              const disabled = checked && visibleColumnIds.length <= minVisible;
              return (
                <div key={column.id} className="rounded-lg px-3 py-2.5 hover:bg-[#f9fafb]">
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

          <div className="border-t border-[#f3f4f6] px-5 py-3">
            <p className="text-xs text-[#99a1af]">
              Showing{' '}
              <span className="font-semibold text-[#4a5565]">{visibleColumnIds.length}</span> of{' '}
              <span className="font-semibold text-[#4a5565]">{columns.length}</span> columns
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
