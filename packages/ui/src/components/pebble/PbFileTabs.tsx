'use client';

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
 * (`margin-bottom: -1px`), the active tab is taller and merges into the panel below it by
 * matching the panel's background. The caller's panel should start with `rounded-tl-none` to
 * complete the folder-tab illusion (Standards: "the card's top-left radius is 0"). The Library's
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
  return (
    <div
      role="tablist"
      aria-label={rest['aria-label']}
      className={`mb-[-1px] flex gap-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`rounded-t-2xl border px-4 text-[13px] transition-[height,background] duration-200 ${
              active
                ? 'h-11 border-b-pb-surface bg-pb-surface font-bold text-pb-ink'
                : 'h-[38px] border-pb-border bg-pb-surface-2 font-semibold text-pb-muted hover:bg-pb-surface-3'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
