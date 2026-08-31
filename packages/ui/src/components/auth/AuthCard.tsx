import { AuthTabs, type AuthTab } from './AuthTabs';

export interface AuthCardProps {
  activeTab: AuthTab;
  allowSignUp: boolean;
  onTabChange: (tab: AuthTab) => void;
  children: React.ReactNode;
}

/**
 * @description Card chrome (border, radius, shadow) plus the shared tab header, wrapping
 * whichever form body (sign-in or sign-up) is active.
 * @param props - Tab state/handler and the form body to render.
 */
export function AuthCard({
  activeTab,
  allowSignUp,
  onTabChange,
  children,
}: AuthCardProps): React.JSX.Element {
  return (
    <div className="flex w-full max-w-[400px] flex-col overflow-hidden rounded-2xl border border-[#f3f4f6] bg-white shadow">
      <AuthTabs activeTab={activeTab} allowSignUp={allowSignUp} onTabChange={onTabChange} />
      <div className="flex flex-col p-8">{children}</div>
    </div>
  );
}
