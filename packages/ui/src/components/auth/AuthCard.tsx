import { AUTH_BRAND_TOKENS, type AuthBrand } from './auth-brand';
import { AuthTabs, type AuthTab } from './AuthTabs';

export interface AuthCardProps {
  brand: AuthBrand;
  activeTab: AuthTab;
  allowSignUp: boolean;
  onTabChange: (tab: AuthTab) => void;
  children: React.ReactNode;
}

/**
 * @description Card chrome (border, radius, shadow) plus the shared tab header, wrapping
 * whichever form body (sign-in or sign-up) is active.
 * @param props - Brand variant, tab state/handler, and the form body to render.
 */
export function AuthCard({
  brand,
  activeTab,
  allowSignUp,
  onTabChange,
  children,
}: AuthCardProps): React.JSX.Element {
  const tokens = AUTH_BRAND_TOKENS[brand];
  return (
    <div
      className={`flex w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border ${tokens.cardChrome} ${tokens.cardShadow}`}
    >
      <AuthTabs
        brand={brand}
        activeTab={activeTab}
        allowSignUp={allowSignUp}
        onTabChange={onTabChange}
      />
      <div className="flex flex-col p-8">{children}</div>
    </div>
  );
}
