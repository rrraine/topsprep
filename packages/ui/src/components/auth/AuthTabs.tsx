import { AUTH_BRAND_TOKENS, type AuthBrand } from './auth-brand';

export type AuthTab = 'sign-in' | 'create-account';

export interface AuthTabsProps {
  brand: AuthBrand;
  activeTab: AuthTab;
  /** Hides the Create Account tab, collapsing the header to a plain Sign In title. */
  allowSignUp: boolean;
  onTabChange: (tab: AuthTab) => void;
}

const TAB_BUTTON_BASE =
  'flex-1 border-b-2 py-4 text-center text-sm font-medium capitalize transition-colors';

/**
 * @description Sign In / Create Account tab header shared by both auth card bodies.
 * @param props - Brand variant, active tab, whether sign-up is offered at all, and the tab-change
 * handler.
 */
export function AuthTabs({
  brand,
  activeTab,
  allowSignUp,
  onTabChange,
}: AuthTabsProps): React.JSX.Element {
  const tokens = AUTH_BRAND_TOKENS[brand];

  if (!allowSignUp) {
    return (
      <div className={`flex h-[55px] shrink-0 border-b ${tokens.tabBorder}`}>
        <span
          className={`flex flex-1 items-center justify-center border-b-2 text-sm font-medium capitalize ${tokens.tabActive}`}
        >
          Sign In
        </span>
      </div>
    );
  }

  return (
    <div className={`flex h-[55px] shrink-0 border-b ${tokens.tabBorder}`}>
      <button
        type="button"
        onClick={() => onTabChange('sign-in')}
        className={`${TAB_BUTTON_BASE} ${tokens.tabButtonHoverBg} ${activeTab === 'sign-in' ? tokens.tabActive : tokens.tabInactive}`}
      >
        Sign In
      </button>
      <button
        type="button"
        onClick={() => onTabChange('create-account')}
        className={`${TAB_BUTTON_BASE} ${tokens.tabButtonHoverBg} ${activeTab === 'create-account' ? tokens.tabActive : tokens.tabInactive}`}
      >
        Create Account
      </button>
    </div>
  );
}
