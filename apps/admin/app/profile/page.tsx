'use client';

import type { AdminProfileOverview, UpdateAdminProfileRequest } from '@topsprep/types';
import {
  AccountTabPanel,
  AppSidebar,
  BellIcon,
  DashboardSkeleton,
  DEFAULT_ADMIN_NAV_GROUPS,
  NotificationsTabPanel,
  ProfileHeaderCard,
  ProfileTabs,
  SecurityTabPanel,
  type ProfileTabId,
  type SecurityPasswordFormState,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import { clearSessionCookie } from '@topsprep/ui/session';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ADMIN_NAV_ROUTES } from '../constants/nav-routes.constant';
import { logout } from '../../lib/auth-api';
import { useAdminProfile } from '../../lib/hooks/use-admin-profile';
import {
  changeAdminPassword,
  revokeAdminSession,
  updateAdminNotificationPreferences,
  updateAdminProfile,
  updateAdminTwoFactor,
} from '../../lib/profile-api';

const ACTIVE_ITEM_ID = 'profile';

const EMPTY_PASSWORD_FORM: SecurityPasswordFormState = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

type Notice = { type: 'success' | 'error'; message: string };

/**
 * Admin Profile: Account / Security / Notifications tabs under one shared header, wrapped in the
 * shared AppSidebar. Data comes from `useAdminProfile`, which calls the `admin/profile` endpoint —
 * not yet built on the backend (see `apps/api/src/admin/`), so every tab renders its own fallback
 * copy until that endpoint ships real data. The header's single Edit Profile control lives outside
 * the tab panels, so it (and its Cancel/Save Changes state) stays visible and functional no matter
 * which tab is active; only the Account tab's Full Name/Email/Phone fields actually turn into
 * inputs while editing. The Security and Notifications tabs manage their own save flows
 * (password change, 2FA, session revoke, preference toggles) independently of that edit state.
 *
 * `profile` mirrors the fetched overview locally so those tab actions can update it optimistically
 * without a round trip; it's (re)seeded from `data` via the render-time "adjusting state" pattern
 * (comparing against `loadedData`) rather than an effect, since a plain `useEffect` copy would
 * cause an extra render pass for no benefit here.
 */
export default function AdminProfilePage(): React.JSX.Element {
  const router = useRouter();
  const { data, isLoading, error } = useAdminProfile();

  const [activeTab, setActiveTab] = useState<ProfileTabId>('account');

  const [loadedData, setLoadedData] = useState<AdminProfileOverview | null>(null);
  const [profile, setProfile] = useState<AdminProfileOverview | null>(null);
  if (data !== loadedData) {
    setLoadedData(data);
    setProfile(data);
  }

  const [isEditing, setIsEditing] = useState(false);
  const [accountDraft, setAccountDraft] = useState<UpdateAdminProfileRequest>({
    fullName: '',
    email: '',
    phoneNumber: '',
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState<SecurityPasswordFormState>(EMPTY_PASSWORD_FORM);
  const [passwordNotice, setPasswordNotice] = useState<Notice | null>(null);
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);

  const [isSavingNotifications, setIsSavingNotifications] = useState(false);
  const [notificationNotice, setNotificationNotice] = useState<Notice | null>(null);

  const handleNavigate = (id: string): void => {
    const route = ADMIN_NAV_ROUTES[id];
    if (route) router.push(route);
  };

  const handleProfileMenuClick = (): void => {
    router.push('/profile');
  };

  const handleLogoutClick = async (): Promise<void> => {
    try {
      await logout();
    } finally {
      clearAccessToken();
      clearSessionCookie();
      router.push('/');
    }
  };

  const handleEditClick = (): void => {
    if (!profile) return;
    setAccountDraft({
      fullName: profile.account.fullName,
      email: profile.account.email,
      phoneNumber: profile.account.phoneNumber,
    });
    setIsEditing(true);
  };

  const handleCancelClick = (): void => {
    setIsEditing(false);
  };

  const handleSaveClick = (): void => {
    setIsSavingProfile(true);
    updateAdminProfile(accountDraft)
      .catch(() => undefined)
      .finally(() => {
        setProfile((prev) =>
          prev ? { ...prev, account: { ...prev.account, ...accountDraft } } : prev,
        );
        setIsSavingProfile(false);
        setIsEditing(false);
      });
  };

  const handlePasswordFieldChange = (
    field: keyof SecurityPasswordFormState,
    value: string,
  ): void => {
    setPasswordForm((prev) => ({ ...prev, [field]: value }));
    setPasswordNotice(null);
  };

  const handleSubmitPasswordChange = (): void => {
    setIsSubmittingPassword(true);
    changeAdminPassword({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    })
      .then(() => setPasswordNotice({ type: 'success', message: 'Password updated.' }))
      .catch(() =>
        setPasswordNotice({
          type: 'error',
          message: "Couldn't reach the security service — try again later.",
        }),
      )
      .finally(() => {
        setPasswordForm(EMPTY_PASSWORD_FORM);
        setIsSubmittingPassword(false);
      });
  };

  const handleToggleTwoFactor = (): void => {
    if (!profile) return;
    const nextEnabled = !profile.security.twoFactorEnabled;
    setProfile((prev) =>
      prev ? { ...prev, security: { ...prev.security, twoFactorEnabled: nextEnabled } } : prev,
    );
    updateAdminTwoFactor(nextEnabled).catch(() => undefined);
  };

  const handleRevokeSession = (sessionId: string): void => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            security: {
              ...prev.security,
              activeSessions: prev.security.activeSessions.filter(
                (session) => session.id !== sessionId,
              ),
            },
          }
        : prev,
    );
    revokeAdminSession(sessionId).catch(() => undefined);
  };

  const handleTogglePreference = (id: string): void => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            notificationPreferences: prev.notificationPreferences.map((preference) =>
              preference.id === id ? { ...preference, enabled: !preference.enabled } : preference,
            ),
          }
        : prev,
    );
    setNotificationNotice(null);
  };

  const handleSaveNotifications = (): void => {
    if (!profile) return;
    setIsSavingNotifications(true);
    updateAdminNotificationPreferences(profile.notificationPreferences)
      .then(() => setNotificationNotice({ type: 'success', message: 'Preferences saved.' }))
      .catch(() =>
        setNotificationNotice({
          type: 'error',
          message: "Couldn't reach the notifications service — try again later.",
        }),
      )
      .finally(() => setIsSavingNotifications(false));
  };

  const showSkeleton = isLoading || !profile;

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="admin"
        navGroups={DEFAULT_ADMIN_NAV_GROUPS}
        activeItemId={ACTIVE_ITEM_ID}
        onNavigate={handleNavigate}
        onProfileClick={handleProfileMenuClick}
        onLogoutClick={handleLogoutClick}
        user={{ name: 'Prof. Ana Perez', subtitle: 'Administrator', initials: 'AP' }}
      />

      <div className="flex min-w-0 flex-1 flex-col bg-cream pt-14 lg:pt-0">
        <div className="flex items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          <p className="text-sm font-semibold text-[#f5b731]">Profile</p>
          <button
            type="button"
            aria-label="Notifications"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white shadow-md"
          >
            <BellIcon className="size-[18px] text-[#4a5565]" />
          </button>
        </div>

        <div className="flex max-w-3xl flex-col gap-5 p-4 sm:p-6">
          {error ? (
            <p className="text-xs text-[#ef4444]">
              Couldn&apos;t reach the profile service — showing empty data below.
            </p>
          ) : null}

          {showSkeleton ? (
            <>
              <DashboardSkeleton minHeight={128} />
              <DashboardSkeleton minHeight={360} />
            </>
          ) : (
            <>
              <ProfileHeaderCard
                account={profile.account}
                isEditing={isEditing}
                onEditClick={handleEditClick}
                onCancelClick={handleCancelClick}
                onSaveClick={handleSaveClick}
                isSaving={isSavingProfile}
              />

              <div className="rounded-xl border border-[#f3f4f6] bg-white">
                <ProfileTabs activeTab={activeTab} onTabChange={setActiveTab} />

                {activeTab === 'account' ? (
                  <AccountTabPanel
                    account={profile.account}
                    accountDetails={profile.accountDetails}
                    isEditing={isEditing}
                    draft={accountDraft}
                    onDraftChange={(patch) => setAccountDraft((prev) => ({ ...prev, ...patch }))}
                  />
                ) : null}

                {activeTab === 'security' ? (
                  <SecurityTabPanel
                    security={profile.security}
                    passwordForm={passwordForm}
                    onPasswordFieldChange={handlePasswordFieldChange}
                    onSubmitPasswordChange={handleSubmitPasswordChange}
                    passwordNotice={passwordNotice}
                    isSubmittingPassword={isSubmittingPassword}
                    onToggleTwoFactor={handleToggleTwoFactor}
                    onRevokeSession={handleRevokeSession}
                  />
                ) : null}

                {activeTab === 'notifications' ? (
                  <NotificationsTabPanel
                    preferences={profile.notificationPreferences}
                    onTogglePreference={handleTogglePreference}
                    onSave={handleSaveNotifications}
                    isSaving={isSavingNotifications}
                    saveNotice={notificationNotice}
                  />
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
