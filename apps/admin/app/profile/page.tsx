'use client';

import type {
  AdminNotificationPreference,
  AdminProfileAccount,
  AdminProfileOverview,
  ChangePasswordRequest,
  UpdateAdminProfileRequest,
} from '@topsprep/types';
import {
  ChevronLeftIcon,
  DashboardSkeleton,
  PB_ICON_BUTTON,
  useToast,
  type SecurityPasswordFormState,
} from '@topsprep/ui';
import { setSessionCookie } from '@topsprep/ui/session';
import { PasswordChangeError } from '@topsprep/ui/password-change';
import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AdminShell } from '../_components/AdminShell';
import { useAdminRole } from '../_components/AdminRoleProvider';
import { PebbleIcon } from '../_components/brand/PebbleIcon';
import { SETTINGS_TABS, settingsHref, type SettingsTabId } from '../constants/nav-routes.constant';
import { useAdminProfile } from '../../lib/hooks/use-admin-profile';
import {
  changeAdminPassword,
  revokeAdminSession,
  updateAdminNotificationPreferences,
  updateAdminProfile,
  updateAdminTwoFactor,
} from '../../lib/profile-api';
import { AccountDetailsSection, PersonalInfoSection } from './_components/ProfileSections';
import {
  ChangePasswordSection,
  SessionsSection,
  TwoFactorSection,
} from './_components/PrivacySections';
import { AppearanceSection, NotificationPreferencesSection } from './_components/SettingsSections';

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
 * @description Reads the open tab from `?tab=` so the profile menu's links and the in-page tab nav
 * share one source of truth. Anything unknown falls back to Profile.
 * @param value - The raw `tab` search param.
 */
function toTabId(value: string | null): SettingsTabId {
  return SETTINGS_TABS.some((tab) => tab.id === value) ? (value as SettingsTabId) : 'profile';
}

/**
 * Admin account screen in the Pebble "Account" layout: a back button + tab title, a tab nav card
 * (Profile / Privacy / Settings), and stacked settings sections.
 *
 * - **Profile**: Personal info (Edit → Cancel/Save, optimistic) and read-only Account details.
 * - **Privacy**: Change password, two-factor authentication, active sessions.
 * - **Settings**: Notification preferences and the Dark mode switch.
 *
 * Data comes from `useAdminProfile` (`GET /admin/profile`). Name, email, and member-since are
 * real; department, 2FA, sessions, and notification preferences have no backing data yet, so those
 * render disabled with "Coming soon" copy. `profile` mirrors the fetched overview locally so tab
 * actions can update it optimistically; it's (re)seeded from `data` via the render-time "adjusting
 * state" pattern (comparing against `loadedData`) rather than an effect.
 *
 * Wrapped in `Suspense` because `useSearchParams` needs a boundary for static rendering.
 */
export default function AdminProfilePage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <AdminProfileContent />
    </Suspense>
  );
}

function AdminProfileContent(): React.JSX.Element {
  const router = useRouter();
  const toast = useToast();
  const role = useAdminRole();
  const { data, isLoading, error } = useAdminProfile();

  const searchParams = useSearchParams();
  const activeTab = toTabId(searchParams.get('tab'));
  const activeTabMeta = SETTINGS_TABS.find((tab) => tab.id === activeTab) ?? SETTINGS_TABS[0];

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
      setSessionCookie(role, {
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

  return (
    <AdminShell
      activeNavId="settings"
      title={activeTabMeta.label}
      description={activeTabMeta.description}
      // Freshly saved name wins over the session cookie captured at login.
      identity={{
        name: profile?.account.fullName,
        initials: profile?.account.avatarInitials,
        email: profile?.account.email,
      }}
      titleLeading={
        <button
          type="button"
          onClick={() => router.push('/dashboard')}
          aria-label="Back to dashboard"
          title="Back to dashboard"
          className={`${PB_ICON_BUTTON} size-9 border-pb-border-strong`}
        >
          <ChevronLeftIcon className="size-4" />
        </button>
      }
    >
      <div className="flex flex-col items-start gap-6 md:flex-row">
        <nav
          aria-label="Account"
          className="flex w-full shrink-0 gap-1.5 overflow-x-auto rounded-[22px] border border-pb-border bg-pb-surface p-2 md:sticky md:top-6 md:w-[220px] md:flex-col md:p-3.5"
        >
          <p className="hidden px-2.5 pt-1 pb-2 text-xs font-medium text-pb-muted md:block">
            Account
          </p>
          {SETTINGS_TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => router.replace(settingsHref(tab.id), { scroll: false })}
                aria-current={active ? 'page' : undefined}
                className={`flex h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-full border px-2 pr-4 text-[13px] transition-colors duration-200 md:pr-2 ${
                  active
                    ? 'border-pb-ink font-bold'
                    : 'border-transparent font-medium hover:bg-pb-surface-3'
                }`}
              >
                <span
                  className={`flex size-7 items-center justify-center rounded-full ${active ? 'bg-pb-green-200' : 'bg-pb-surface-3'}`}
                >
                  <PebbleIcon name={tab.icon} className="size-[18px]" />
                </span>
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
          {error ? (
            <p role="alert" className="text-xs text-pb-red-600">
              Couldn&apos;t reach the profile service — showing empty data below.
            </p>
          ) : null}

          {showSkeleton ? (
            <>
              <DashboardSkeleton minHeight={220} />
              <DashboardSkeleton minHeight={160} />
            </>
          ) : null}

          {!showSkeleton && activeTab === 'profile' ? (
            <>
              <PersonalInfoSection
                account={profile.account}
                isEditing={isEditing}
                isSaving={editProfileMutation.isPending}
                draft={accountDraft}
                onDraftChange={(patch) => setAccountDraft((prev) => ({ ...prev, ...patch }))}
                onEdit={handleEditClick}
                onCancel={handleCancelClick}
                onSave={handleSaveClick}
              />
              <AccountDetailsSection details={profile.accountDetails} />
            </>
          ) : null}

          {!showSkeleton && activeTab === 'privacy' ? (
            <>
              <ChangePasswordSection
                form={passwordForm}
                onFieldChange={handlePasswordFieldChange}
                onSubmit={handleSubmitPasswordChange}
                isSubmitting={changePasswordMutation.isPending}
                notice={passwordNotice}
              />
              {/* No backend for 2FA or session listing/revoke yet (docs/TO-RESOLVE.md). */}
              <TwoFactorSection
                enabled={profile.security.twoFactorEnabled}
                available={false}
                onToggle={handleToggleTwoFactor}
              />
              <SessionsSection
                sessions={profile.security.activeSessions}
                revokeAvailable={false}
                onRevoke={handleRevokeSession}
              />
            </>
          ) : null}

          {activeTab === 'settings' ? (
            <>
              {showSkeleton ? null : (
                // No backend for notification preferences yet (docs/TO-RESOLVE.md).
                <NotificationPreferencesSection
                  preferences={profile.notificationPreferences}
                  onToggle={handleTogglePreference}
                  onSave={handleSaveNotifications}
                  isSaving={saveNotificationsMutation.isPending}
                  notice={notificationNotice}
                  available={false}
                />
              )}
              <AppearanceSection />
            </>
          ) : null}
        </div>
      </div>
    </AdminShell>
  );
}
