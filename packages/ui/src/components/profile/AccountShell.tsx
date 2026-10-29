'use client';

import { GearIcon } from '../icons/GearIcon';
import { LockIcon } from '../icons/LockIcon';
import { StarIcon } from '../icons/StarIcon';
import { UserIcon } from '../icons/UserIcon';
import type { PbAccountTabId } from '../pebble/PbProfileMenu';

export interface AccountShellProps {
  activeTab: PbAccountTabId;
  onTabChange: (tab: PbAccountTabId) => void;
  onBack: () => void;
  children: React.ReactNode;
}

const TAB_META: Record<
  PbAccountTabId,
  { label: string; subtitle: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  profile: {
    label: 'Profile',
    subtitle: 'Your personal details and sign-in.',
    Icon: UserIcon,
  },
  'study-goal': {
    label: 'Study Goal',
    subtitle: 'Your exam date and target level.',
    Icon: StarIcon,
  },
  settings: {
    label: 'Settings',
    subtitle: 'Notifications and preferences.',
    Icon: GearIcon,
  },
  privacy: {
    label: 'Privacy',
    subtitle: 'Keep your account secure.',
    Icon: LockIcon,
  },
};

const TAB_ORDER: PbAccountTabId[] = ['profile', 'study-goal', 'settings', 'privacy'];

/**
 * @description Account shell (SCREEN_SPECS.md §S14): a back button, the active tab's H1 and
 * subtitle, and a two-column body — a left vertical tab list headed "Account" (Profile/Study
 * Goal/Settings/Privacy, the active one outlined) and the content card on the right. Each page
 * under `/account/:tab` renders its tab's content as `children`; this component owns only the
 * chrome around it.
 * @param props - The active tab, its change handler, the back handler, and the tab's content.
 */
export function AccountShell({
  activeTab,
  onTabChange,
  onBack,
  children,
}: AccountShellProps): React.JSX.Element {
  const active = TAB_META[activeTab];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6 pt-4">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-pb-border-strong text-pb-ink transition-colors duration-200 hover:border-pb-ink hover:bg-pb-surface-2"
        >
          <svg viewBox="0 0 24 24" className="size-3.5">
            <path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <div className="pt-1">
          <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">{active.label}</h1>
          <p className="mt-1 text-[13px] text-pb-muted">{active.subtitle}</p>
        </div>
      </div>

      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <nav
          aria-label="Account"
          className="w-full shrink-0 rounded-2xl border border-pb-border bg-pb-surface p-3 md:w-[200px]"
        >
          <p className="mb-2 px-2 text-[12px] font-semibold text-pb-muted">Account</p>
          <ul className="flex flex-row gap-1.5 overflow-x-auto md:flex-col md:overflow-visible">
            {TAB_ORDER.map((tab) => {
              const { label, Icon } = TAB_META[tab];
              const selected = tab === activeTab;
              return (
                <li key={tab} className="shrink-0 md:shrink">
                  <button
                    type="button"
                    onClick={() => onTabChange(tab)}
                    aria-current={selected ? 'page' : undefined}
                    className={`flex w-full items-center gap-3 rounded-full border px-3 py-2 text-left text-[13px] whitespace-nowrap transition-colors duration-200 ${
                      selected
                        ? 'border-pb-green-200 bg-pb-green-50 font-bold text-pb-ink'
                        : 'border-transparent font-semibold text-pb-muted hover:bg-pb-surface-2 hover:text-pb-ink'
                    }`}
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                        selected
                          ? 'bg-pb-green-100 text-pb-green-700'
                          : 'bg-pb-surface-3 text-pb-muted'
                      }`}
                    >
                      <Icon className="size-4" />
                    </span>
                    {label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
