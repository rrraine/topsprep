export type ProfileTabId = 'account' | 'security' | 'notifications';

export interface ProfileTabsProps {
  activeTab: ProfileTabId;
  onTabChange: (tab: ProfileTabId) => void;
}

const TABS: Array<{ id: ProfileTabId; label: string }> = [
  { id: 'account', label: 'Account' },
  { id: 'security', label: 'Security' },
  { id: 'notifications', label: 'Notifications' },
];

const TAB_BUTTON_BASE =
  'shrink-0 border-b-2 px-3 pb-3 text-sm font-medium transition-colors whitespace-nowrap';

/**
 * @description Account / Security / Notifications tab header for the profile card, styled to
 * match the shared AuthTabs underline treatment. Scrolls horizontally instead of wrapping below
 * the narrowest breakpoints so the tab strip never overlaps the header's Edit Profile control.
 * @param props - Active tab id and the tab-change handler.
 */
export function ProfileTabs({ activeTab, onTabChange }: ProfileTabsProps): React.JSX.Element {
  return (
    <div className="flex items-center gap-4 overflow-x-auto border-b border-[#f3f4f6] px-5 pt-4">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onTabChange(tab.id)}
          className={`${TAB_BUTTON_BASE} ${
            activeTab === tab.id
              ? 'border-[#f5b731] text-[#c9940a]'
              : 'border-transparent text-[#99a1af] hover:text-[#4a5565]'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
