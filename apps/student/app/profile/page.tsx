'use client';

import {
  AccountTab,
  AppSidebar,
  DEFAULT_STUDENT_NAV_GROUPS,
  NotificationBell,
  PreferencesTab,
  StudentProfileHeaderCard as ProfileHeaderCard,
  StudentProfileTabs as ProfileTabs,
  SettingsTab,
  type PersonalInformationFormValues,
  type PreferencesTabValues,
  type StudentProfileTabId as ProfileTabId,
  type SecurityFormValues,
  type SettingsTabValues,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import { clearSessionCookie, getSessionIdentity } from '@topsprep/ui/session';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { STUDENT_NAV_ROUTES } from '../constants/dashboard.constant';
import { logout } from '../../lib/auth-api';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';
import { useStudentProfileOverview } from '../../lib/hooks/use-student-profile-overview';

const EMPTY_PERSONAL_INFO: PersonalInformationFormValues = {
  firstName: '',
  lastName: '',
  email: '',
  studentId: '',
  course: '',
  yearSection: '',
  examDate: '',
};

const EMPTY_SECURITY: SecurityFormValues = { currentPassword: '', newPassword: '' };

/**
 * Student Profile page: header (avatar, name, program/university, streak/sessions/member-since
 * stats), Account/Preferences/Settings tabs, a Personal Information + Security form, and a
 * Notifications/Account Actions settings panel. Reachable via the sidebar's "Profile" menu item
 * (see `AppSidebar`'s built-in user-footer popover), not a top-level nav item.
 *
 * `useStudentProfileOverview` calls the `student/profile/overview` endpoint — not yet built on
 * the backend — so identity/program/university/stats all render their empty states (see
 * `EMPTY_STUDENT_PROFILE_OVERVIEW`). Student ID, Course, and Year & Section have no backend
 * source at all yet (per the ticket), so they're purely local form state seeded empty. "Save
 * Changes" is intentionally disabled — there is no profile/password-update endpoint to call.
 * Preferences are local-only until a preferences persistence endpoint exists.
 */
export default function ProfilePage(): React.JSX.Element {
  const router = useRouter();
  const { data, error } = useStudentProfileOverview();
  const {
    data: notifications,
    markAllRead,
    error: notificationsError,
  } = useNotificationsOverview();
  const sessionIdentity = getSessionIdentity();

  const identity = {
    firstName: data.identity.firstName ?? sessionIdentity?.firstName ?? null,
    lastName: data.identity.lastName ?? sessionIdentity?.lastName ?? null,
    email: data.identity.email ?? sessionIdentity?.email ?? null,
  };

  const [activeTab, setActiveTab] = useState<ProfileTabId>('account');
  const [personalInfo, setPersonalInfo] = useState<PersonalInformationFormValues>(() => ({
    ...EMPTY_PERSONAL_INFO,
    firstName: sessionIdentity?.firstName ?? '',
    lastName: sessionIdentity?.lastName ?? '',
    email: sessionIdentity?.email ?? '',
  }));
  const [personalInfoEdited, setPersonalInfoEdited] = useState(false);
  const [security, setSecurity] = useState<SecurityFormValues>(EMPTY_SECURITY);
  const [settings, setSettings] = useState<SettingsTabValues>({
    emailNotifications: true,
    studyReminders: true,
  });
  const [preferences, setPreferences] = useState<PreferencesTabValues>({
    sessionLengthMinutes: '15',
    studyMode: 'zen-mode',
    targetTopcitScore: '700',
  });

  // Seed the editable First/Last Name + Email fields once the profile overview loads, without
  // clobbering Student ID/Course/Year & Section (which have no backend source and are purely
  // locally edited) or anything the student has already typed into those first three fields.
  const displayedPersonalInfo = personalInfoEdited
    ? personalInfo
    : {
        ...personalInfo,
        firstName: data.identity.firstName ?? personalInfo.firstName,
        lastName: data.identity.lastName ?? personalInfo.lastName,
        email: data.identity.email ?? personalInfo.email,
        examDate: personalInfo.examDate,
      };

  const handleNavigate = (id: string): void => {
    const route = STUDENT_NAV_ROUTES[id];
    if (route) router.push(route);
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

  const fullName =
    identity.firstName || identity.lastName
      ? [identity.firstName, identity.lastName].filter(Boolean).join(' ')
      : null;
  const initials =
    [identity.firstName?.[0], identity.lastName?.[0]].filter(Boolean).join('') || '—';

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="student"
        navGroups={DEFAULT_STUDENT_NAV_GROUPS}
        activeItemId="profile"
        onNavigate={handleNavigate}
        onProfileClick={() => router.push('/profile')}
        onLogoutClick={handleLogoutClick}
        user={{ name: fullName ?? 'Student', subtitle: data.program ?? '', initials }}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-5 bg-cream p-4 pt-16 sm:p-6 lg:pt-6">
        <div className="flex justify-end">
          <NotificationBell
            items={notifications.items}
            onMarkAllRead={markAllRead}
            hasError={Boolean(notificationsError)}
          />
        </div>

        {error ? (
          <p className="text-xs text-[#ef4444]">
            Couldn&apos;t reach the profile service - showing empty data below.
          </p>
        ) : null}

        <ProfileHeaderCard
          initials={initials}
          fullName={fullName}
          program={data.program}
          university={data.university}
          studyStreakDays={data.stats.studyStreakDays}
          sessionCount={data.stats.sessionCount}
          memberSinceLabel={data.stats.memberSinceLabel}
        />

        <ProfileTabs activeTab={activeTab} onChange={setActiveTab} />

        {activeTab === 'account' ? (
          <AccountTab
            personalInfo={displayedPersonalInfo}
            onPersonalInfoChange={(values) => {
              setPersonalInfoEdited(true);
              setPersonalInfo(values);
            }}
            security={security}
            onSecurityChange={setSecurity}
          />
        ) : null}

        {activeTab === 'preferences' ? (
          <PreferencesTab values={preferences} onChange={setPreferences} />
        ) : null}

        {activeTab === 'settings' ? <SettingsTab values={settings} onChange={setSettings} /> : null}
      </div>
    </div>
  );
}
