'use client';

import { useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { AccountGoalIcon } from '../icons/AccountGoalIcon';
import { AccountPrivacyIcon } from '../icons/AccountPrivacyIcon';
import { AccountProfileIcon } from '../icons/AccountProfileIcon';
import { AccountSettingsIcon } from '../icons/AccountSettingsIcon';
import { LogoutIcon } from '../icons/LogoutIcon';
import { MoonIcon } from '../icons/MoonIcon';
import { SunIcon } from '../icons/SunIcon';
import { PbToggle } from './PbToggle';

export type PbAccountTabId = 'profile' | 'study-goal' | 'settings' | 'privacy';

export interface PbProfileMenuProps {
  name: string;
  email: string;
  initials: string;
  dark: boolean;
  onToggleDark: (dark: boolean) => void;
  /** Opens `/account/:tab` on that tab — Profile, Study Goal, Settings and Privacy (Standards
   * §G). */
  onTabClick?: (tab: PbAccountTabId) => void;
  onLogoutClick?: () => void;
}

const TAB_ITEMS: Array<{
  id: PbAccountTabId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'profile', label: 'Profile', Icon: AccountProfileIcon },
  { id: 'study-goal', label: 'Study Goal', Icon: AccountGoalIcon },
  { id: 'settings', label: 'Settings', Icon: AccountSettingsIcon },
  { id: 'privacy', label: 'Privacy', Icon: AccountPrivacyIcon },
];

/**
 * @description Top-right profile avatar + dropdown (prototype's `isApp` header menu, Standards
 * §G): a `green-200` circular avatar button (no chevron) opening a panel with the signed-in
 * identity (not clickable), the four Account tabs (Profile/Study Goal/Settings/Privacy — each
 * opens `/account/:tab`), the Night mode toggle (`role="switch"`, Standards §6.1) below Privacy,
 * and Logout in red below a divider.
 */
export function PbProfileMenu({
  name,
  email,
  initials,
  dark,
  onToggleDark,
  onTabClick,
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
        className="flex size-14 items-center justify-center rounded-full bg-pb-avatar text-[16px] font-bold text-pb-nav-active-ink ring-1 ring-pb-border-strong"
      >
        {initials}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute top-[calc(100%+10px)] right-0 z-[21] w-[260px] rounded-[20px] border border-pb-border bg-pb-surface p-2.5 motion-safe:animate-[progress-fade-up_180ms_ease-out_both]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onTabClick?.('profile');
            }}
            className="mb-1.5 flex w-full items-center gap-3.5 rounded-xl border-b border-pb-divider px-2.5 py-3 text-left transition-colors duration-200 hover:bg-pb-surface-3"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-pb-avatar text-[15px] font-bold text-pb-nav-active-ink">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold text-pb-ink">{name}</p>
              <p className="truncate text-[12px] text-pb-muted">{email}</p>
            </div>
          </button>

          {TAB_ITEMS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onTabClick?.(id);
              }}
              className="flex h-11 w-full items-center gap-3 rounded-xl px-2.5 text-left text-[13px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3"
            >
              <Icon className="size-6 shrink-0" />
              <span className="flex-1">{label}</span>
              <span className="text-[14px] text-pb-faint">›</span>
            </button>
          ))}

          <div
            role="menuitem"
            className="flex h-11 w-full items-center gap-3 rounded-xl px-2.5 text-left text-[13px] font-semibold text-pb-ink"
          >
            {dark ? (
              <MoonIcon className="size-6 shrink-0" />
            ) : (
              <SunIcon className="size-6 shrink-0" />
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
            <LogoutIcon className="size-6 shrink-0" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
