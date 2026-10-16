'use client';

import {
  AccountTab,
  AppSidebar,
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
  DEFAULT_STUDENT_NAV_GROUPS,
  ExamGoalCard,
  MANUAL_EXAM_DATE_ID,
  NotificationBell,
  PageContentSkeleton,
  PreferencesTab,
  StudentProfileHeaderCard as ProfileHeaderCard,
  StudentProfileTabs as ProfileTabs,
  SettingsTab,
  UNDECIDED_EXAM_DATE_ID,
  type ExamGoalFormValues,
  type PersonalInformationFormValues,
  type PreferencesTabValues,
  type StudentProfileTabId as ProfileTabId,
  type SecurityFormValues,
  type SettingsTabValues,
} from '@topsprep/ui';
import { setAccessToken, clearAccessToken } from '@topsprep/ui/auth-token';
import {
  clearSessionCookie,
  deriveSidebarIdentity,
  getSessionIdentity,
  setSessionCookie,
} from '@topsprep/ui/session';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { STUDENT_NAV_ROUTES } from '../constants/dashboard.constant';
import { AuthApiError, logout } from '../../lib/auth-api';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';
import { useStudentProfileOverview } from '../../lib/hooks/use-student-profile-overview';
import { saveExamGoal } from '../../lib/onboarding-api';
import { changeStudentPassword, updateStudentProfile } from '../../lib/profile-api';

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
const EMPTY_EXAM_GOAL: ExamGoalFormValues = {
  examDateId: null,
  manualExamDate: '',
  goalLevelId: null,
};

/**
 * Student Profile page: header (avatar, name, program/university, streak/sessions/member-since
 * stats), Account/Preferences/Settings tabs, a Personal Information + Security form, an Exam Goal
 * editor, and a Notifications/Account Actions settings panel. Reachable via the sidebar's
 * "Profile" menu item (see `AppSidebar`'s built-in user-footer popover), not a top-level nav item.
 *
 * First/Last Name and Email are real, persisted fields (docs/TO-RESOLVE.md #14) — "Save Changes"
 * calls `PATCH /auth/profile` and, when a new password is entered, `POST /auth/change-password`.
 * Student ID/Course/Year & Section still have no backend field and stay purely local form state.
 * The Exam Goal card (docs/TO-RESOLVE.md #26) lets a student revisit the exam-date/goal-level pick
 * onboarding previously captured exclusively — it calls the same `saveExamGoal` onboarding uses.
 * `useStudentProfileOverview` fetches once on mount with no refetch, so every save handler below
 * treats its own local edited state as the new source of truth rather than re-deriving from the
 * (now stale) initial fetch — the same reasoning the pre-existing `personalInfoEdited` flag
 * already encoded for Personal Information, now applied consistently to Exam Goal too. Preferences
 * are local-only until a preferences persistence endpoint exists.
 */
export default function ProfilePage(): React.JSX.Element {
  const router = useRouter();
  const { data, isLoading, error } = useStudentProfileOverview();
  const {
    data: notifications,
    markAllRead,
    openItem: openNotification,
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
  const [isSavingAccount, setIsSavingAccount] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountSuccess, setAccountSuccess] = useState<string | null>(null);

  const [examGoal, setExamGoal] = useState<ExamGoalFormValues>(EMPTY_EXAM_GOAL);
  const [examGoalEdited, setExamGoalEdited] = useState(false);
  const [isSavingExamGoal, setIsSavingExamGoal] = useState(false);
  const [examGoalError, setExamGoalError] = useState<string | null>(null);
  const [examGoalSuccess, setExamGoalSuccess] = useState<string | null>(null);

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
  // locally edited) or anything the student has already typed/saved into those first three
  // fields — see the class doc comment on why "edited" never resets back to `data`-derived once set.
  const displayedPersonalInfo = personalInfoEdited
    ? personalInfo
    : {
        ...personalInfo,
        firstName: data.identity.firstName ?? personalInfo.firstName,
        lastName: data.identity.lastName ?? personalInfo.lastName,
        email: data.identity.email ?? personalInfo.email,
        examDate: personalInfo.examDate,
      };

  const matchedExamDateOption = data.examGoal.targetExamDate
    ? DEFAULT_EXAM_DATE_OPTIONS.find((option) => option.isoDate === data.examGoal.targetExamDate)
    : undefined;
  const matchedExamDateId = data.examGoal.targetExamDate
    ? (matchedExamDateOption?.id ?? MANUAL_EXAM_DATE_ID)
    : null;
  const matchedGoalLevelId =
    data.examGoal.goalLevel !== null
      ? (DEFAULT_GOAL_LEVEL_OPTIONS.find((option) => option.level === data.examGoal.goalLevel)
          ?.id ?? null)
      : null;
  const displayedExamGoal = examGoalEdited
    ? examGoal
    : {
        examDateId: matchedExamDateId,
        manualExamDate: matchedExamDateOption ? '' : (data.examGoal.targetExamDate ?? ''),
        goalLevelId: matchedGoalLevelId,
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

  async function handleSaveAccount(): Promise<void> {
    if (isSavingAccount) return;

    const wantsPasswordChange = security.newPassword.trim().length > 0;
    if (wantsPasswordChange && !security.currentPassword.trim()) {
      setAccountError('Enter your current password to set a new one.');
      setAccountSuccess(null);
      return;
    }

    setIsSavingAccount(true);
    setAccountError(null);
    setAccountSuccess(null);
    const successes: string[] = [];
    const failures: string[] = [];

    if (personalInfoEdited) {
      try {
        const updated = await updateStudentProfile({
          firstName: displayedPersonalInfo.firstName,
          lastName: displayedPersonalInfo.lastName,
          email: displayedPersonalInfo.email,
        });
        setPersonalInfo((current) => ({
          ...current,
          firstName: updated.firstName ?? '',
          lastName: updated.lastName ?? '',
          email: updated.email ?? '',
        }));
        setSessionCookie('student', {
          email: updated.email ?? '',
          firstName: updated.firstName,
          lastName: updated.lastName,
        });
        successes.push('Personal information saved.');
      } catch (caught: unknown) {
        failures.push(
          caught instanceof AuthApiError && caught.status === 409
            ? 'That email is already in use.'
            : "Couldn't save personal information — please try again.",
        );
      }
    }

    if (wantsPasswordChange) {
      try {
        const session = await changeStudentPassword({
          currentPassword: security.currentPassword,
          newPassword: security.newPassword,
        });
        // The backend just revoked every prior session, including the one that authorized this
        // very request — storing the new token immediately is required, not optional.
        setAccessToken(session.accessToken);
        setSecurity(EMPTY_SECURITY);
        successes.push('Password changed.');
      } catch (caught: unknown) {
        failures.push(
          caught instanceof AuthApiError && caught.status === 401
            ? 'Current password is incorrect.'
            : caught instanceof AuthApiError && caught.status === 400
              ? "This account signed in with Google and doesn't have a password to change."
              : "Couldn't change your password — please try again.",
        );
      }
    }

    setIsSavingAccount(false);
    if (successes.length > 0) setAccountSuccess(successes.join(' '));
    if (failures.length > 0) setAccountError(failures.join(' '));
  }

  async function handleSaveExamGoal(): Promise<void> {
    if (isSavingExamGoal) return;

    const { examDateId, goalLevelId } = displayedExamGoal;
    if (!examDateId || !goalLevelId) {
      setExamGoalError('Pick both an exam date and a target level.');
      setExamGoalSuccess(null);
      return;
    }

    const goalOption = DEFAULT_GOAL_LEVEL_OPTIONS.find((option) => option.id === goalLevelId);
    if (!goalOption) return;
    const targetExamDate =
      examDateId === UNDECIDED_EXAM_DATE_ID
        ? null
        : examDateId === MANUAL_EXAM_DATE_ID
          ? displayedExamGoal.manualExamDate || null
          : (DEFAULT_EXAM_DATE_OPTIONS.find((option) => option.id === examDateId)?.isoDate ?? null);
    if (examDateId === MANUAL_EXAM_DATE_ID && !targetExamDate) {
      setExamGoalError('Enter your TOPCIT exam date.');
      setExamGoalSuccess(null);
      return;
    }

    setIsSavingExamGoal(true);
    setExamGoalError(null);
    setExamGoalSuccess(null);
    try {
      await saveExamGoal(targetExamDate, goalOption.level);
      setExamGoalSuccess('Exam goal saved.');
    } catch {
      setExamGoalError("Couldn't save your exam goal — please try again.");
    } finally {
      setIsSavingExamGoal(false);
    }
  }

  const { name: fullNameOrFallback, initials } = deriveSidebarIdentity(identity, 'Student');
  const fullName = identity.firstName || identity.lastName ? fullNameOrFallback : null;

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="student"
        navGroups={DEFAULT_STUDENT_NAV_GROUPS}
        activeItemId="profile"
        onNavigate={handleNavigate}
        onProfileClick={() => router.push('/profile')}
        onLogoutClick={handleLogoutClick}
        user={{ name: fullNameOrFallback, subtitle: data.program ?? '', initials }}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-5 bg-cream p-4 pt-16 sm:p-6 lg:pt-6">
        <div className="flex justify-end">
          <NotificationBell
            items={notifications.items}
            onMarkAllRead={markAllRead}
            onItemClick={openNotification}
            hasError={Boolean(notificationsError)}
          />
        </div>

        {!isLoading && error ? (
          <p className="text-xs text-[#ef4444]">
            Couldn&apos;t reach the profile service - showing empty data below.
          </p>
        ) : null}

        {isLoading ? <PageContentSkeleton includeHeader={false} /> : null}
        {!isLoading ? (
          <>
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
              <div className="flex flex-col gap-5">
                <AccountTab
                  personalInfo={displayedPersonalInfo}
                  onPersonalInfoChange={(values) => {
                    setPersonalInfoEdited(true);
                    setAccountSuccess(null);
                    setPersonalInfo(values);
                  }}
                  security={security}
                  onSecurityChange={(values) => {
                    setAccountSuccess(null);
                    setSecurity(values);
                  }}
                  onSave={handleSaveAccount}
                  isSaving={isSavingAccount}
                  errorMessage={accountError}
                  successMessage={accountSuccess}
                />

                <ExamGoalCard
                  value={displayedExamGoal}
                  onChange={(values) => {
                    setExamGoalEdited(true);
                    setExamGoalSuccess(null);
                    setExamGoal(values);
                  }}
                  onSave={handleSaveExamGoal}
                  isSaving={isSavingExamGoal}
                  errorMessage={examGoalError}
                  successMessage={examGoalSuccess}
                />
              </div>
            ) : null}

            {activeTab === 'preferences' ? (
              <PreferencesTab values={preferences} onChange={setPreferences} />
            ) : null}

            {activeTab === 'settings' ? (
              <SettingsTab values={settings} onChange={setSettings} />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
