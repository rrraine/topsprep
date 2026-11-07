'use client';

import type { NotificationItem } from '@topsprep/types';
import { useLayoutEffect, useState } from 'react';
import { HelpIcon } from '../icons/HelpIcon';
import { NotificationBell } from '../notifications/NotificationBell';
import { PbA11yGlobalKeys } from './PbA11yGlobalKeys';
import { PbBrandMark, PbWordmark } from './PbBrand';
import { PbIconButton } from './PbIconButton';
import { PbProfileMenu, type PbAccountTabId } from './PbProfileMenu';
import { PbSidebarNav, type PbSidebarNavItem } from './PbSidebarNav';

export interface PebbleStudentShellProps {
  navItems: PbSidebarNavItem[];
  activeNavId: string;
  onNavigate: (id: string) => void;
  identity: { name: string; email: string; initials: string };
  dark: boolean;
  onToggleDark: (dark: boolean) => void;
  notificationItems: NotificationItem[];
  onMarkAllNotificationsRead?: () => void;
  onNotificationItemClick?: (item: NotificationItem) => void;
  notificationsHaveError?: boolean;
  /** Opens `/account/:tab` on that tab from the profile menu (Standards §G). */
  onProfileTabClick?: (tab: PbAccountTabId) => void;
  onLogoutClick?: () => void;
  /** The header's "?" button, present in nearly every screenshot — entry point for the guided
   * tour. Optional until that feature exists; the button still renders (it's part of the shell's
   * chrome), just does nothing without a handler. */
  onHelpClick?: () => void;
  children: React.ReactNode;
}

const SIDEBAR_COLLAPSED_KEY = 'pebble-sidebar-collapsed';

function readStoredCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
  } catch {
    // Storage may be unavailable (private mode, blocked site data) — the toggle still works for
    // this page load, it just won't be remembered.
  }
  // Keeps the `<html>` attribute `pebble.css` sizes the collapsed sidebar off (set once at
  // document load by the init script in apps/student/app/layout.tsx) in sync with an in-session
  // toggle, so a later page navigation — which remounts this component and its own `collapsed`
  // state — still has the right width painted before its React state resyncs.
  document.documentElement.setAttribute('data-sidebar-collapsed', collapsed ? '1' : '0');
}

/**
 * @description The student app's shell (prototype's `isApp` block): a collapsible sticky sidebar
 * (logo, nav, collapse toggle) and a `<main>` with the dotted-grid background, the floating
 * notification bell + profile menu (Standards §4.2: `top:40px`, bell `right:92px`, profile
 * `right:32px`), and a `container-xl` (1280px) content column. Every student page renders inside
 * this instead of repeating sidebar/bell/logout wiring itself.
 * @param props - Nav data/active id, identity, dark-mode state, notification data, and the
 * profile/logout callbacks.
 */
export function PebbleStudentShell({
  navItems,
  activeNavId,
  onNavigate,
  identity,
  dark,
  onToggleDark,
  notificationItems,
  onMarkAllNotificationsRead,
  onNotificationItemClick,
  notificationsHaveError = false,
  onProfileTabClick,
  onLogoutClick,
  onHelpClick,
  children,
}: PebbleStudentShellProps): React.JSX.Element {
  // Every page wraps itself in this shell independently (no shared layout.tsx across these
  // routes), so navigating between pages fully unmounts and remounts it. Starts `false`
  // (uncollapsed) so the very first server-rendered paint stays deterministic — reading
  // `localStorage` in the initializer itself would read the right value immediately but mismatch
  // what the server sent, which React flags as a hydration error on that first load. Syncing in
  // `useLayoutEffect` (not `useEffect`) fixes the actual bug being chased here: `useLayoutEffect`
  // commits before the browser paints, on every mount — including a remount from navigating to
  // another page — so the corrected width is what the user sees on the very first frame, instead
  // of visibly flashing open and then collapsed a frame later the way a plain `useEffect` (which
  // runs after paint) did.
  const [collapsed, setCollapsed] = useState(false);

  useLayoutEffect(() => {
    setCollapsed(readStoredCollapsed());
  }, []);

  const toggleCollapsed = (): void => {
    setCollapsed((prev) => {
      const next = !prev;
      writeStoredCollapsed(next);
      return next;
    });
  };

  return (
    <div className="flex min-h-screen bg-pb-surface">
      <PbA11yGlobalKeys />

      <aside
        data-pebble-sidebar
        onClick={(event) => {
          // Clicking empty sidebar space (not a nav row, button or the logo) also toggles it.
          if (event.target === event.currentTarget) toggleCollapsed();
        }}
        // Same padding in both states, so the logo and nav icons never shift — only the width
        // animates, and labels fade out behind the clipped edge (no horizontal scrollbar).
        className={`sticky top-0 flex h-screen shrink-0 flex-col gap-7 overflow-x-hidden overflow-y-auto border-r border-pb-divider bg-pb-surface px-4 py-7 transition-[width] duration-300 ease-out motion-reduce:transition-none print:hidden ${
          collapsed ? 'w-[80px]' : 'w-[clamp(195px,13vw,260px)]'
        }`}
      >
        <div className="flex items-center gap-3 px-2">
          <span className="flex w-[36px] shrink-0 justify-center">
            <PbBrandMark size={36} />
          </span>
          <span
            data-sidebar-label
            aria-hidden={collapsed}
            className={`flex-1 whitespace-nowrap transition-opacity duration-200 ${
              collapsed ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <PbWordmark className="text-[18px]" />
          </span>
        </div>

        <div aria-hidden="true" className="h-px shrink-0 bg-pb-border" />

        <div className="flex flex-col gap-4">
          <PbSidebarNav
            items={navItems.filter((item) => item.id !== 'settings')}
            activeId={activeNavId}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />

          {/* Standards §G: "...then a separator, then Settings." The Settings item carries
           * `sep`, so PbSidebarNav draws that one separator itself. */}
          {navItems.some((item) => item.id === 'settings') ? (
            <PbSidebarNav
              items={navItems.filter((item) => item.id === 'settings')}
              activeId={activeNavId}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ) : null}
        </div>

        {/* Empty space below the nav — also toggles the sidebar on click, same as the icon
         * button below it. Decorative only (the icon button is the real control), so it's not
         * in the tab order. */}
        <div aria-hidden="true" onClick={toggleCollapsed} className="flex-1 cursor-pointer" />

        <PbIconButton
          size={30}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={toggleCollapsed}
          className={`transition-[margin] duration-300 ease-out motion-reduce:transition-none ${
            collapsed ? 'mr-[9px] self-end' : 'mr-0 self-end'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className={`size-3.5 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
          >
            <path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </PbIconButton>
      </aside>

      <main className="relative min-w-0 flex-1 overflow-hidden px-8 pt-12 pb-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-10"
          style={{
            backgroundImage: 'radial-gradient(var(--pb-ink) 1.2px, transparent 1.7px)',
            backgroundSize: '26px 26px',
            backgroundPosition: '13px 13px',
          }}
        />

        {/* Help, bell and profile. From `md` up they float at the top right (Standards §4.2:
         * `top:40px`, profile `right:32px`). Below it they'd sit on top of the page title, so they
         * become a normal right-aligned row above the content instead. */}
        <div className="relative z-[2] mb-5 flex items-center justify-end gap-3 md:absolute md:top-10 md:right-8 md:mb-0 print:hidden">
          <PbIconButton aria-label="Help" onClick={onHelpClick}>
            <HelpIcon className="size-[18px]" />
          </PbIconButton>

          <NotificationBell
            items={notificationItems}
            onMarkAllRead={onMarkAllNotificationsRead}
            onItemClick={onNotificationItemClick}
            hasError={notificationsHaveError}
            variant="pebble"
          />

          <PbProfileMenu
            name={identity.name}
            email={identity.email}
            initials={identity.initials}
            dark={dark}
            onToggleDark={onToggleDark}
            onTabClick={onProfileTabClick}
            onLogoutClick={onLogoutClick}
          />
        </div>

        <div className="relative mx-auto max-w-[1280px]">{children}</div>
      </main>
    </div>
  );
}
