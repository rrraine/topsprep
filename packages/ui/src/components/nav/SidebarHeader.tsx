import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';
import { TopsPrepMark } from '../icons/TopsPrepMark';

export interface SidebarHeaderProps {
  logoLabel: string;
  /** Small pill next to the wordmark, e.g. "Admin". Omitted entirely when not provided. */
  roleBadge?: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

/**
 * @description Sidebar header row shared by both apps: gold rounded-square logo mark, the
 * TOPSPREP wordmark, an optional role badge (Admin only), and a circular collapse-toggle button.
 * The logo mark shape is unified as rounded-square for both apps per product decision — the
 * Admin wireframe's circular variant was a one-off inconsistency. When collapsed, the wordmark
 * and badge hide and the toggle button moves under the logo so it stays reachable.
 * @param props - Wordmark/badge copy and collapse state.
 */
export function SidebarHeader({
  logoLabel,
  roleBadge,
  collapsed,
  onToggleCollapsed,
}: SidebarHeaderProps): React.JSX.Element {
  const toggleButton = (
    <button
      type="button"
      onClick={onToggleCollapsed}
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282] transition-colors hover:bg-[#e5e7eb]"
    >
      <ChevronLeftIcon
        className={`size-3.5 transition-transform ${collapsed ? 'rotate-180' : ''}`}
      />
    </button>
  );

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 py-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gold">
          <TopsPrepMark className="size-5" />
        </span>
        {toggleButton}
      </div>
    );
  }

  return (
    <div className="flex h-14 items-center justify-between px-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gold">
          <TopsPrepMark className="size-5" />
        </span>
        <div className="flex min-w-0 items-center gap-1.5">
          <p className="truncate font-heading text-sm font-bold tracking-tight text-[#101828]">
            {logoLabel}
          </p>
          {roleBadge ? (
            <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#a3720f] uppercase">
              {roleBadge}
            </span>
          ) : null}
        </div>
      </div>

      {toggleButton}
    </div>
  );
}
