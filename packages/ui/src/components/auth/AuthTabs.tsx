export type AuthTab = 'sign-in' | 'create-account';

export interface AuthTabsProps {
  activeTab: AuthTab;
  /** Hides the Create Account tab, collapsing the header to a plain Sign In title. */
  allowSignUp: boolean;
  onTabChange: (tab: AuthTab) => void;
}

const TAB_BUTTON_BASE =
  'flex-1 border-b-2 py-4 text-center text-sm font-medium capitalize transition-colors hover:bg-gray-50';

/**
 * @description Sign In / Create Account tab header shared by both auth card bodies.
 * @param props - Active tab, whether sign-up is offered at all, and the tab-change handler.
 */
export function AuthTabs({
  activeTab,
  allowSignUp,
  onTabChange,
}: AuthTabsProps): React.JSX.Element {
  if (!allowSignUp) {
    return (
      <div className="flex h-[55px] shrink-0 border-b border-[#f3f4f6]">
        <span className="flex flex-1 items-center justify-center border-b-2 border-gold text-sm font-medium text-navy capitalize">
          Sign In
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-[55px] shrink-0 border-b border-[#f3f4f6]">
      <button
        type="button"
        onClick={() => onTabChange('sign-in')}
        className={`${TAB_BUTTON_BASE} ${activeTab === 'sign-in' ? 'border-gold text-navy' : 'border-transparent text-[#99a1af] hover:text-navy'}`}
      >
        Sign In
      </button>
      <button
        type="button"
        onClick={() => onTabChange('create-account')}
        className={`${TAB_BUTTON_BASE} ${activeTab === 'create-account' ? 'border-gold text-navy' : 'border-transparent text-[#99a1af] hover:text-navy'}`}
      >
        Create Account
      </button>
    </div>
  );
}
