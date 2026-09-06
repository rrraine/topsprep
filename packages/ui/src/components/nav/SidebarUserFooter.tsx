'use client';

import { useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { LogoutIcon } from '../icons/LogoutIcon';
import { UserIcon } from '../icons/UserIcon';

export interface SidebarUserFooterData {
  name: string;
  subtitle: string;
  initials: string;
}

export interface SidebarUserFooterProps {
  user: SidebarUserFooterData;
  collapsed: boolean;
  onProfileClick?: () => void;
  onLogoutClick?: () => void;
}

/**
 * @description Bottom-pinned user card shared by both apps: initials avatar, name, subtitle
 * (e.g. "BSCS 3-A" for students, "Administrator" for admins), and a dropdown chevron. Clicking
 * anywhere on the card opens a small Profile / Logout popover anchored above it — the same
 * trigger and popover work whether the sidebar is collapsed (icon-only rail, name/subtitle/chevron
 * hidden) or expanded, since the popover's position is anchored to the card's own left edge in
 * both cases. Closes on an outside click (`useClickOutside`) or after either menu item is chosen.
 * @param props - User data, collapsed state, and the two menu action callbacks.
 */
export function SidebarUserFooter({
  user,
  collapsed,
  onProfileClick,
  onLogoutClick,
}: SidebarUserFooterProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useClickOutside(rootRef, () => setOpen(false), open);

  function handleSelect(action?: () => void): void {
    setOpen(false);
    action?.();
  }

  return (
    <div ref={rootRef} className="relative border-t border-[#f3f4f6] px-3 py-3.5">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex w-full items-center gap-2.5 rounded-lg transition-colors hover:bg-[#f9fafb] ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gold/30 text-xs font-bold text-[#a3720f]">
          {user.initials}
        </span>
        {collapsed ? null : (
          <>
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <p className="truncate text-sm font-semibold text-[#101828]">{user.name}</p>
              <p className="truncate text-xs text-[#99a1af]">{user.subtitle}</p>
            </div>
            <ChevronDownIcon
              className={`size-4 shrink-0 text-[#99a1af] transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </>
        )}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute bottom-[calc(100%+8px)] left-3 z-30 w-52 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#f3f4f6] bg-white shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect(onProfileClick)}
            className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm text-[#364153] transition-colors hover:bg-[#f9fafb]"
          >
            <UserIcon className="size-4 shrink-0" />
            Profile
          </button>
          <div className="border-t border-[#f3f4f6]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect(onLogoutClick)}
            className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm text-[#fb2c36] transition-colors hover:bg-[#fef2f2]"
          >
            <LogoutIcon className="size-4 shrink-0" />
            Logout
          </button>
        </div>
      ) : null}
    </div>
  );
}
