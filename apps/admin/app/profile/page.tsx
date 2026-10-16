'use client';

import type {
  AdminNotificationPreference,
  AdminProfileAccount,
  AdminProfileOverview,
  ChangePasswordRequest,
  UpdateAdminProfileRequest,
} from '@topsprep/types';
import {
  AccountTabPanel,
  AppSidebar,
  DashboardSkeleton,
  DEFAULT_ADMIN_NAV_GROUPS,
  NotificationsTabPanel,
  ProfileHeaderCard,
  ProfileTabs,
  SecurityTabPanel,
  useToast,
  type ProfileTabId,
  type SecurityPasswordFormState,
  useSessionIdentity,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import { clearSessionCookie, deriveSidebarIdentity, setSessionCookie } from '@topsprep/ui/session';
import { PasswordChangeError } from '@topsprep/ui/password-change';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AdminNotificationBell } from '../_components/AdminNotificationBell';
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
 * @description The account fields a saved draft changes, including the derived display name and
 * initials the header card and sidebar show — so the optimistic update looks exactly like the
 * reloaded profile will.
 * @param draft - The submitted Account tab values.
 */
function toAccountPatch(draft: UpdateAdminProfileRequest): Partial<AdminProfileAccount> {
  const firstName = draft.firstName.trim();
  const lastName = draft.lastName.trim();
  return {
    firstName,
    lastName,
    fullName: [firstName, lastName].filter(Boolean).join(' '),
    avatarInitials: [firstName[0], lastName[0]].filter(Boolean).join('').toUpperCase(),
    email: draft.email.trim(),
  };
}

/**
 * Admin Profile: Account / Security / Notifications tabs under one shared header, wrapped in the
 * shared AppSidebar. Data comes from `useAdminProfile` (`GET /admin/profile`); name, email, and
 * member-since are real, while department, 2FA, sessions, and notification preferences
 * have no backing data yet, so those render their fallback copy. The header's single Edit Profile
 * control lives outside the tab panels, so it (and its Cancel/Save Changes state) stays visible
 * and functional no matter which tab is active; only the Account tab's First Name/Last Name/
 * Email fields actually turn into inputs while editing. The Security and Notifications tabs manage their own save flows
 * (password change, 2FA, session revoke, preference toggles) independently of that edit state.
 *
 * `profile` mirrors the fetched overview locally so those tab actions can update it optimistically
 * without a round trip; it's (re)seeded from `data` via the render-time "adjusting state" pattern
 * (comparing against `loadedData`) rather than an effect, since a plain `useEffect` copy would
 * cause an extra render pass for no benefit here.
 */
export default function AdminProfilePage(): React.JSX.Element {
  const router = useRouter();
  const toast = useToast();
  const { data, isLoading, error } = useAdminProfile();

  const [activeTab, setActiveTab] = useState<ProfileTabId>('account');

  const [loadedData, setLoadedData] = useState<AdminProfileOverview | null>(null);
  const [profile, setProfile] = useState<AdminProfileOverview | null>(null);
  // Tracks the last preference set the backend actually accepted, so a failed Save Notifications
  // call has something correct to roll the toggles back to (toggling happens instantly per-row,
  // well before Save is ever clicked).
  const [lastSavedPreferences, setLastSavedPreferences] = useState<
    AdminNotificationPreference[] | null
  >(null);
  if (data !== loadedData) {
    setLoadedData(data);
    setProfile(data);
    setLastSavedPreferences(data?.notificationPreferences ?? null);
  }

  const [isEditing, setIsEditing] = useState(false);
  const [accountDraft, setAccountDraft] = useState<UpdateAdminProfileRequest>({
    firstName: '',
    lastName: '',
    email: '',
  });

  const [passwordForm, setPasswordForm] = useState<SecurityPasswordFormState>(EMPTY_PASSWORD_FORM);
  const [passwordNotice, setPasswordNotice] = useState<Notice | null>(null);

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
      firstName: profile.account.firstName,
      lastName: profile.account.lastName,
      email: profile.account.email,
    });
    setIsEditing(true);
  };

  const handleCancelClick = (): void => {
    setIsEditing(false);
  };

  const editProfileMutation = useMutation({
    mutationFn: (draft: UpdateAdminProfileRequest) => updateAdminProfile(draft),
    onMutate: (draft: UpdateAdminProfileRequest) => {
      const previousProfile = profile;
      setProfile((prev) =>
        prev ? { ...prev, account: { ...prev.account, ...toAccountPatch(draft) } } : prev,
      );
      setIsEditing(false);
      return { previousProfile };
    },
    onError: (_error, _draft, context) => {
      if (context?.previousProfile) setProfile(context.previousProfile);
      setIsEditing(true);
      toast.error("Couldn't save your profile changes. Please try again.");
    },
    onSuccess: (_data, draft) => {
      // Keep the session cookie in step so every other page's sidebar shows the new name.
      setSessionCookie('admin', {
        email: draft.email.trim(),
        firstName: draft.firstName.trim() || null,
        lastName: draft.lastName.trim() || null,
      });
      toast.success('Profile updated.');
    },
  });

  const handleSaveClick = (): void => {
    editProfileMutation.mutate(accountDraft);
  };

  const handlePasswordFieldChange = (
    field: keyof SecurityPasswordFormState,
    value: string,
  ): void => {
    setPasswordForm((prev) => ({ ...prev, [field]: value }));
    setPasswordNotice(null);
  };

  const changePasswordMutation = useMutation({
    mutationFn: (payload: ChangePasswordRequest) => changeAdminPassword(payload),
    onSuccess: () => {
      const message = 'Password updated.';
      setPasswordNotice({ type: 'success', message });
      toast.success(message);
      // Only clear the form after a confirmed success — on failure we keep the typed values so
      // the user can retry without retyping everything.
      setPasswordForm(EMPTY_PASSWORD_FORM);
    },
    onError: (error) => {
      const message =
        error instanceof PasswordChangeError
          ? error.message
          : "Couldn't update your password. Please try again.";
      setPasswordNotice({ type: 'error', message });
      toast.error(message);
    },
  });

  const handleSubmitPasswordChange = (): void => {
    changePasswordMutation.mutate({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    });
  };

  const twoFactorMutation = useMutation({
    mutationFn: (nextEnabled: boolean) => updateAdminTwoFactor(nextEnabled),
    onMutate: (nextEnabled: boolean) => {
      const previousProfile = profile;
      setProfile((prev) =>
        prev ? { ...prev, security: { ...prev.security, twoFactorEnabled: nextEnabled } } : prev,
      );
      return { previousProfile };
    },
    onError: (_error, nextEnabled, context) => {
      if (context?.previousProfile) setProfile(context.previousProfile);
      toast.error(
        `Couldn't ${nextEnabled ? 'enable' : 'disable'} two-factor authentication. Please try again.`,
      );
    },
    onSuccess: (_data, nextEnabled) => {
      toast.success(`Two-factor authentication ${nextEnabled ? 'enabled' : 'disabled'}.`);
    },
  });

  const handleToggleTwoFactor = (): void => {
    if (!profile) return;
    twoFactorMutation.mutate(!profile.security.twoFactorEnabled);
  };

  const revokeSessionMutation = useMutation({
    mutationFn: (sessionId: string) => revokeAdminSession(sessionId),
    onMutate: (sessionId: string) => {
      const previousProfile = profile;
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
      return { previousProfile };
    },
    onError: (_error, _sessionId, context) => {
      if (context?.previousProfile) setProfile(context.previousProfile);
      toast.error("Couldn't revoke that session. Please try again.");
    },
    onSuccess: () => {
      toast.success('Session revoked.');
    },
  });

  const handleRevokeSession = (sessionId: string): void => {
    revokeSessionMutation.mutate(sessionId);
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

  const saveNotificationsMutation = useMutation({
    mutationFn: (preferences: AdminNotificationPreference[]) =>
      updateAdminNotificationPreferences(preferences),
    onSuccess: (_data, savedPreferences) => {
      setLastSavedPreferences(savedPreferences);
      const message = 'Notification preferences saved.';
      setNotificationNotice({ type: 'success', message });
      toast.success(message);
    },
    onError: () => {
      // Roll every toggle back to the last state the backend actually accepted — toggling is
      // instant/local, so a failed Save can leave several unsaved toggles that must all revert.
      setProfile((prev) =>
        prev && lastSavedPreferences
          ? { ...prev, notificationPreferences: lastSavedPreferences }
          : prev,
      );
      const message = "Couldn't save your notification settings. Please try again.";
      setNotificationNotice({ type: 'error', message });
      toast.error(message);
    },
  });

  const handleSaveNotifications = (): void => {
    if (!profile) return;
    saveNotificationsMutation.mutate(profile.notificationPreferences);
  };

  const showSkeleton = isLoading || !profile;

  // Prefer the fetched overview's real identity once `admin/profile` is implemented; until then
  // `profile.account.fullName`/`avatarInitials` are empty strings, so this falls back to the
  // session identity captured at login (same precedence as the Student Profile page).
  const sessionIdentity = useSessionIdentity();
  const sessionSidebarIdentity = deriveSidebarIdentity(sessionIdentity, 'Administrator');
  const sidebarIdentity = {
    name: profile?.account.fullName || sessionSidebarIdentity.name,
    initials: profile?.account.avatarInitials || sessionSidebarIdentity.initials,
  };

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="admin"
        navGroups={DEFAULT_ADMIN_NAV_GROUPS}
        activeItemId={ACTIVE_ITEM_ID}
        onNavigate={handleNavigate}
        onProfileClick={handleProfileMenuClick}
        onLogoutClick={handleLogoutClick}
        user={{ ...sidebarIdentity, subtitle: 'Administrator' }}
      />

      <div className="flex min-w-0 flex-1 flex-col bg-cream pt-14 lg:pt-0">
        <div className="flex items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          <p className="text-sm font-semibold text-[#f5b731]">Profile</p>
          <AdminNotificationBell />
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
                isSaving={editProfileMutation.isPending}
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
                    isSubmittingPassword={changePasswordMutation.isPending}
                    onToggleTwoFactor={handleToggleTwoFactor}
                    onRevokeSession={handleRevokeSession}
                    // No backend for 2FA or session listing/revoke yet (docs/TO-RESOLVE.md).
                    twoFactorAvailable={false}
                    sessionRevokeAvailable={false}
                  />
                ) : null}

                {activeTab === 'notifications' ? (
                  <NotificationsTabPanel
                    preferences={profile.notificationPreferences}
                    onTogglePreference={handleTogglePreference}
                    onSave={handleSaveNotifications}
                    isSaving={saveNotificationsMutation.isPending}
                    saveNotice={notificationNotice}
                    // No backend for notification preferences yet (docs/TO-RESOLVE.md).
                    available={false}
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
