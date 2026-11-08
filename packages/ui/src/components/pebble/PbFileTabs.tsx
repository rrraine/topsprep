'use client';

import { useRef } from 'react';

export interface PbFileTabItem {
  id: string;
  label: string;
}

export interface PbFileTabsProps {
  items: PbFileTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  'aria-label': string;
  className?: string;
}

/**
 * @description Generic "file tab" row (Standards §6.9) — tabs sit on a card's top edge
 * (`margin-bottom: -1px`, `items-end` so shorter inactive tabs sit flush against the panel below
 * instead of floating above it), the active tab is taller and merges into the panel below it by
 * matching the panel's background. Every tab keeps a `border-pb-border` on all four sides; only
 * the active tab's bottom edge is overridden to the panel color — the border is never left to
 * default to `currentColor` (which would read as a stray black edge on the active tab). The row
 * also needs `relative z-[1]`: the panel below has its own `border-top` (part of its own 1px
 * border on all sides), and without a stacking-order bump the row — a plain, unpositioned sibling
 * — paints *under* that later-in-DOM panel, so the panel's gray top border shows right through
 * the active tab's color-matched bottom edge instead of being covered by it. The caller's panel
 * should start with `rounded-tl-none` to complete the folder-tab illusion (Standards: "the card's
 * top-left radius is 0"). Left/Right (and Home/End) arrow keys move focus
 * and switch tabs (roving `tabindex`, automatic activation — the standard ARIA tabs pattern). Hide
 * the whole row for new users with no data to switch between, per Standards §6.9. The Library's
 * domain tabs are a richer variant of this pattern built separately (mastery ring, match counts).
 * @param props - Tab items, active id, change handler, and a required `aria-label` for the list.
 */
export function PbFileTabs({
  items,
  activeId,
  onChange,
  className = '',
  ...rest
}: PbFileTabsProps): React.JSX.Element {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: React.KeyboardEvent): void {
    const currentIndex = items.findIndex((item) => item.id === activeId);
    if (currentIndex === -1) return;

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % items.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + items.length) % items.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = items.length - 1;

    if (nextIndex === null) return;
    const nextItem = items[nextIndex];
    if (!nextItem) return;
    event.preventDefault();
    onChange(nextItem.id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={rest['aria-label']}
      onKeyDown={handleKeyDown}
      className={`relative z-[1] mb-[-1px] flex items-end gap-1 ${className}`}
    >
      {items.map((item, index) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={`rounded-t-2xl border border-pb-border px-4 text-[13px] transition-[height,background] duration-200 ${
              active
                ? 'h-11 border-b-pb-surface bg-pb-surface font-bold text-pb-ink'
                : 'h-[38px] bg-pb-surface-2 font-semibold text-pb-muted hover:bg-pb-surface-3'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
