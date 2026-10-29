'use client';

import { useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { GearIcon } from '../icons/GearIcon';
import { LogoutIcon } from '../icons/LogoutIcon';
import { MoonIcon } from '../icons/MoonIcon';
import { SunIcon } from '../icons/SunIcon';
import { PbToggle } from './PbToggle';

export interface PbProfileMenuProps {
  name: string;
  email: string;
  initials: string;
  dark: boolean;
  onToggleDark: (dark: boolean) => void;
  onProfileClick?: () => void;
  onLogoutClick?: () => void;
}

/**
 * @description Top-right profile avatar + dropdown (prototype's `isApp` header menu): a
 * `green-200` circular avatar button opening a panel with the signed-in identity, a "Profile"
 * row, the Night mode toggle (`role="switch"`, Standards §6.1), and Logout in red. The
 * prototype's menu also lists Study Goal/Settings/Privacy as separate account tabs — this app's
 * `/profile` page already holds those as tabs on one page, so they collapse into the single
 * "Profile" row below (TODO(design): revisit if `/profile` ever needs direct deep links from
 * here, README §"Screen" nav table doesn't specify one).
 */
export function PbProfileMenu({
  name,
  email,
  initials,
  dark,
  onToggleDark,
  onProfileClick,
  onLogoutClick,
}: PbProfileMenuProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useClickOutside(rootRef, () => setOpen(false), open);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`${name} · Profile`}
        title={`${name} · Profile`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex size-12 items-center justify-center rounded-full bg-pb-green-200 text-[14px] font-bold text-pb-ink ring-1 ring-pb-border-strong"
      >
        {initials}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute top-[calc(100%+10px)] right-0 z-[21] w-[260px] rounded-[20px] border border-pb-border bg-pb-surface p-2.5 motion-safe:animate-[progress-fade-up_180ms_ease-out_both]"
        >
          <div className="mb-1.5 flex items-center gap-3 border-b border-pb-divider px-2.5 pb-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-pb-green-200 text-[13px] font-bold text-pb-ink">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-pb-ink">{name}</p>
              <p className="truncate text-[11px] text-pb-muted">{email}</p>
            </div>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onProfileClick?.();
            }}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-2.5 text-left text-[13px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3"
          >
            <GearIcon className="size-5 shrink-0" />
            <span className="flex-1">Profile</span>
            <span className="text-[14px] text-pb-faint">›</span>
          </button>

          <div
            role="menuitem"
            className="flex h-11 w-full items-center gap-3 rounded-xl px-2.5 text-left text-[13px] font-semibold text-pb-ink"
          >
            {dark ? (
              <MoonIcon className="size-5 shrink-0" />
            ) : (
              <SunIcon className="size-5 shrink-0" />
            )}
            <span className="flex-1">Night mode</span>
            <PbToggle checked={dark} onChange={onToggleDark} aria-label="Night mode" />
          </div>

          <div className="my-1.5 h-px bg-pb-border" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onLogoutClick?.();
            }}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-2.5 text-left text-[13px] font-bold text-pb-red-600 transition-colors duration-200 hover:bg-pb-red-50"
          >
            <LogoutIcon className="size-5 shrink-0" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
