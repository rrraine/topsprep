'use client';

import { useState } from 'react';
import { MenuIcon } from '../icons/MenuIcon';
import { TopsPrepMark } from '../icons/TopsPrepMark';
import { XIcon } from '../icons/XIcon';
import { SidebarHeader } from './SidebarHeader';
import { SidebarNavGroup, type SidebarNavGroupData } from './SidebarNavGroup';
import { SidebarSearchInput } from './SidebarSearchInput';
import { SidebarUserFooter, type SidebarUserFooterData } from './SidebarUserFooter';

export type AppSidebarRole = 'student' | 'admin';

export interface AppSidebarProps {
  role: AppSidebarRole;
  logoLabel?: string;
  navGroups: SidebarNavGroupData[];
  activeItemId: string;
  onNavigate: (id: string) => void;
  user: SidebarUserFooterData;
  /** "Profile" option in the user footer's popover. Omitted entirely when not provided (no-op). */
  onProfileClick?: () => void;
  /** "Logout" option in the user footer's popover. Omitted entirely when not provided (no-op). */
  onLogoutClick?: () => void;
  /** Student only — ignored when `role` is "admin", per the wireframes. */
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
}

/**
 * @description Shared left sidebar/app shell nav for both the Student and Admin apps. Renders
 * role-specific chrome (the "Admin" badge and no search box for admin, search box for student)
 * around a common structure: header with logo + collapse toggle, nav groups, and a bottom-pinned
 * user footer that opens a small "Profile"/"Logout" popover menu (upward, since the footer is
 * pinned to the bottom of the sidebar) — the same self-contained trigger+popover+click-outside
 * pattern as `NotificationBell`/`ColumnVisibilityPopover`. Nav items and active state are fully
 * controlled by the host app — this component doesn't do any routing itself, it just calls
 * `onNavigate(id)` and expects the caller to update `activeItemId` (typically from
 * `usePathname()`) and push the route; the same is true of `onProfileClick`/`onLogoutClick`.
 *
 * Below the `lg` breakpoint the sidebar becomes an off-canvas drawer: a fixed top bar (hamburger +
 * wordmark) replaces it in the layout, and opening the drawer overlays the page behind a backdrop.
 * The drawer closes on backdrop click, its own close button, or navigating to an item. A host page
 * needs `pt-14 lg:pt-0` (or equivalent) on its top-level content wrapper so that fixed top bar
 * doesn't cover its own header below `lg`.
 *
 * This is a scaffold: it renders the shell correctly, supports collapse/expand, and the user
 * footer's Profile/Logout popover, but doesn't wire in real search behavior or notification
 * state — those are follow-up work.
 * @param props - Role, nav data, active item, and the callbacks the host app wires up.
 */
export function AppSidebar({
  role,
  logoLabel = 'TOPSPREP',
  navGroups,
  activeItemId,
  onNavigate,
  user,
  onProfileClick,
  onLogoutClick,
  searchPlaceholder,
  onSearchChange,
}: Readonly<AppSidebarProps>): React.JSX.Element {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavigate = (id: string): void => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 border-b border-[#f3f4f6] bg-white px-4 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[#6a7282] hover:bg-[#f3f4f6]"
        >
          <MenuIcon className="size-5" />
        </button>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gold">
          <TopsPrepMark className="size-5" />
        </span>
        <p className="truncate font-heading text-sm font-bold tracking-tight text-[#101828]">
          {logoLabel}
        </p>
        {role === 'admin' ? (
          <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#a3720f] uppercase">
            Admin
          </span>
        ) : null}
      </div>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[220px] shrink-0 flex-col border-r border-[#f3f4f6] bg-white shadow-xl transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:z-0 lg:translate-x-0 lg:shadow-none ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[72px]' : ''}`}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282] lg:hidden"
        >
          <XIcon className="size-4" />
        </button>

        <SidebarHeader
          logoLabel={logoLabel}
          roleBadge={role === 'admin' ? 'Admin' : undefined}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((prev) => !prev)}
        />

        {role === 'student' && !collapsed ? (
          <SidebarSearchInput placeholder={searchPlaceholder} onChange={onSearchChange} />
        ) : null}

        <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-1">
          {navGroups.map((group, index) => (
            <SidebarNavGroup
              key={group.label ?? index}
              group={group}
              activeItemId={activeItemId}
              collapsed={collapsed}
              onNavigate={handleNavigate}
            />
          ))}
        </nav>

        <SidebarUserFooter
          user={user}
          collapsed={collapsed}
          onProfileClick={onProfileClick}
          onLogoutClick={onLogoutClick}
        />
      </aside>
    </>
  );
}
