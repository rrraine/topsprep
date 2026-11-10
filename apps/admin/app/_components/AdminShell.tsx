'use client';

import {
  ChevronLeftIcon,
  HelpIcon,
  LogoutIcon,
  MenuIcon,
  PB_MENU_ROW,
  PB_POPOVER,
  PbIconButton,
  XIcon,
  useClickOutside,
  useSessionIdentity,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import { clearSessionCookie, deriveSidebarIdentity } from '@topsprep/ui/session';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { logout } from '../../lib/auth-api';
import {
  ADMIN_NAV_ITEMS,
  SETTINGS_TABS,
  settingsHref,
  type AdminNavId,
} from '../constants/nav-routes.constant';
import { ADMIN_APP_ROLE_LABEL, canAccessPath } from '../constants/role-access.constant';
import { AdminNotificationBell } from './AdminNotificationBell';
import { useAdminRole } from './AdminRoleProvider';
import { PebbleIcon } from './brand/PebbleIcon';
import { PebbleLogo } from './brand/PebbleLogo';

export interface AdminShellIdentity {
  name: string;
  initials: string;
  email?: string;
}

export interface AdminShellProps {
  /** Highlighted sidebar item, or `null` on a page that isn't in the sidebar. */
  activeNavId: AdminNavId | null;
  title: ReactNode;
  description?: ReactNode;
  /** Rendered before the title, e.g. a round back button. */
  titleLeading?: ReactNode;
  /** Overrides the session identity shown in the profile menu (Settings shows freshly saved data). */
  identity?: Partial<AdminShellIdentity>;
  /**
   * From `lg` up, pins the shell to the viewport height so a child with `min-h-0 flex-1` (the
   * Content Bank and User Management tables) scrolls inside the page instead of the window.
   */
  fillHeight?: boolean;
  /** Shows the header's "?" button, which opens this page's guided tour. Omit on pages without
   *  one. */
  onHelpClick?: () => void;
  children: ReactNode;
}

/**
 * @description Pebble app shell for every signed-in Admin page (design handoff README §1–2):
 * a sticky 236px sidebar (84px collapsed) with the logo and nav, a main area on the dotted texture
 * with 48/32/64px padding, the notifications + profile buttons pinned top-right in line with the
 * page title, and a one-`h1` page header. Below `lg` the sidebar becomes an off-canvas drawer
 * behind a top bar that holds the menu button, logo, and the same two header buttons.
 *
 * Owns sign-out and nav routing, so pages only pass their content. The nav lists only the pages
 * the signed-in role can open (`canAccessPath`), so an Admin reviewer never sees User Management.
 * @param props - Active nav item, page header copy, optional identity override, and content.
 */
export function AdminShell({
  activeNavId,
  title,
  description,
  titleLeading,
  identity: identityOverride,
  fillHeight = false,
  onHelpClick,
  children,
}: AdminShellProps): React.JSX.Element {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const role = useAdminRole();
  const navItems = ADMIN_NAV_ITEMS.filter((item) => canAccessPath(role, item.href));
  const roleLabel = ADMIN_APP_ROLE_LABEL[role];
  const sessionIdentity = useSessionIdentity();
  const sessionSidebar = deriveSidebarIdentity(sessionIdentity, roleLabel);
  const identity: AdminShellIdentity = {
    name: identityOverride?.name || sessionSidebar.name,
    initials: identityOverride?.initials || sessionSidebar.initials,
    email: identityOverride?.email || sessionIdentity?.email,
  };

  async function handleLogout(): Promise<void> {
    try {
      await logout();
    } finally {
      clearAccessToken();
      clearSessionCookie();
      router.push('/');
    }
  }

  const sidebarWidth = collapsed ? 'lg:w-[84px] lg:px-4' : 'lg:w-[236px] lg:px-[18px]';

  return (
    <div className={`flex min-h-screen w-full ${fillHeight ? 'lg:h-screen' : ''}`}>
      {/* Mobile top bar (below lg) */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-3 border-b border-pb-divider bg-pb-surface px-4 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          title="Open navigation menu"
          className="pb-hit flex size-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200 hover:bg-pb-surface-3"
        >
          <MenuIcon className="size-5" />
        </button>
        <Link href="/dashboard" aria-label="Pebble dashboard" className="min-w-0 flex-1">
          <PebbleLogo />
        </Link>
      </div>

      {drawerOpen ? (
        <div
          className="fixed inset-0 z-40 bg-[rgba(var(--pb-shade),0.32)] lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <aside
        onClick={(event) => {
          // Clicking the empty sidebar background toggles it, as in the Pebble reference.
          if ((event.target as HTMLElement).closest('a,button')) return;
          if (window.matchMedia('(min-width: 1024px)').matches) setCollapsed((prev) => !prev);
        }}
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[260px] shrink-0 flex-col gap-7 overflow-y-auto border-r border-pb-divider bg-pb-surface px-[18px] py-7 transition-[width,transform] duration-200 ease-out lg:sticky lg:top-0 lg:z-0 lg:translate-x-0 ${sidebarWidth} ${
          drawerOpen ? 'translate-x-0 shadow-pb-modal' : '-translate-x-full'
        }`}
      >
        <div
          className={`flex items-center ${collapsed ? 'lg:flex-col lg:gap-4' : 'gap-2.5 px-1.5'}`}
        >
          <Link href="/dashboard" aria-label="Pebble dashboard" className="min-w-0 flex-1">
            <span className={collapsed ? 'hidden lg:inline-flex' : 'hidden'}>
              <PebbleLogo iconOnly />
            </span>
            <span className={collapsed ? 'lg:hidden' : ''}>
              <PebbleLogo />
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="pb-hit hidden size-[30px] shrink-0 items-center justify-center rounded-full border border-pb-border-strong bg-pb-surface transition-colors duration-200 hover:border-pb-ink lg:flex"
          >
            <ChevronLeftIcon
              className={`size-3.5 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
            />
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            title="Close navigation menu"
            className="pb-hit flex size-[30px] shrink-0 items-center justify-center rounded-full border border-pb-border-strong transition-colors duration-200 hover:border-pb-ink lg:hidden"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>

        <nav aria-label="Admin" className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const active = item.id === activeNavId;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
                className={`flex h-[46px] items-center gap-3 rounded-full px-2 text-[13px] text-pb-ink transition-colors duration-200 hover:text-pb-ink ${
                  collapsed ? 'lg:justify-center' : ''
                } ${active ? 'bg-pb-green-50 font-bold' : 'font-medium hover:bg-pb-surface-3'}`}
              >
                <span className="flex size-[30px] shrink-0 items-center justify-center">
                  <PebbleIcon name={item.icon} />
                </span>
                <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <main
        className={`relative flex min-w-0 flex-1 flex-col px-4 pt-24 pb-16 sm:px-6 lg:px-8 lg:pt-12 ${
          fillHeight ? 'lg:min-h-0 lg:overflow-hidden' : ''
        }`}
      >
        <div aria-hidden="true" className="pb-dots absolute inset-0" />

        {/* One instance for both layouts: in the mobile top bar below lg, pinned beside the page
         * title (top 40px, right 32px) from lg up. */}
        <div className="fixed top-2.5 right-4 z-30 flex items-center gap-2.5 lg:absolute lg:top-10 lg:right-8 lg:z-20 lg:gap-3">
          {onHelpClick ? (
            <PbIconButton aria-label="Help" title="Show a tour of this page" onClick={onHelpClick}>
              <HelpIcon className="size-[18px]" />
            </PbIconButton>
          ) : null}
          <AdminNotificationBell />
          <ProfileMenu identity={identity} roleLabel={roleLabel} onLogout={handleLogout} />
        </div>

        <div
          className={`relative mx-auto flex w-full max-w-[1280px] flex-col gap-6 ${
            fillHeight ? 'lg:min-h-0 lg:flex-1' : ''
          }`}
        >
          <header
            className={`flex shrink-0 items-center gap-3 lg:min-h-12 ${
              onHelpClick ? 'lg:pr-[196px]' : 'lg:pr-[140px]'
            }`}
          >
            {titleLeading}
            <div className="flex min-w-0 flex-col">
              <h1 className="text-[26px] leading-tight font-bold tracking-[-0.02em] sm:text-[30px]">
                {title}
              </h1>
              {description ? (
                <p className="mt-2.5 text-[13px] text-pb-muted text-pretty">{description}</p>
              ) : null}
            </div>
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}

interface ProfileMenuProps {
  identity: AdminShellIdentity;
  /** "Administrator" or "Admin reviewer", shown under the name. */
  roleLabel: string;
  onLogout: () => void;
}

/**
 * @description The green initials avatar with a chevron badge, opening the account menu (identity,
 * the Settings tabs, Log out), like the Pebble reference's profile button.
 */
function ProfileMenu({ identity, roleLabel, onLogout }: ProfileMenuProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useClickOutside(rootRef, () => setOpen(false), open);

  return (
    <div
      ref={rootRef}
      className="relative shrink-0"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${identity.name} · Account menu`}
        title={`${identity.name} · Account menu`}
        className="relative flex size-11 items-center justify-center rounded-full bg-pb-green-200 text-sm font-bold text-pb-ink ring-1 ring-pb-border-strong lg:size-12"
      >
        {identity.initials}
        <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full border border-pb-border-strong bg-pb-surface">
          <ChevronLeftIcon
            className={`size-2.5 transition-transform duration-150 ${open ? 'rotate-90' : '-rotate-90'}`}
          />
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className={`${PB_POPOVER} fixed inset-x-4 top-16 z-[51] p-2.5 sm:absolute sm:inset-x-auto sm:top-[calc(100%+10px)] sm:right-0 sm:w-[260px] motion-safe:animate-[progress-fade-up_180ms_ease-out_both]`}
        >
          <div className="mb-1.5 flex items-center gap-3 border-b border-pb-divider px-2.5 pt-2.5 pb-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-pb-green-200 text-[13px] font-bold">
              {identity.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold">{identity.name}</p>
              <p className="truncate text-[11px] text-pb-muted">{identity.email ?? roleLabel}</p>
              {identity.email ? (
                <p className="truncate text-[11px] font-semibold text-pb-green-700">{roleLabel}</p>
              ) : null}
            </div>
          </div>
          {SETTINGS_TABS.map((tab) => (
            <Link
              key={tab.id}
              role="menuitem"
              href={settingsHref(tab.id)}
              onClick={() => setOpen(false)}
              className={`${PB_MENU_ROW} hover:text-pb-ink`}
            >
              <PebbleIcon name={tab.icon} />
              <span className="flex-1">{tab.label}</span>
              <span aria-hidden="true" className="text-sm text-pb-faint">
                ›
              </span>
            </Link>
          ))}
          <div className="mx-1 my-1.5 h-px bg-pb-border" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className={`${PB_MENU_ROW} font-bold text-pb-red-600 hover:bg-pb-red-50`}
          >
            <span className="flex size-5 items-center justify-center">
              <LogoutIcon className="size-4" />
            </span>
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
