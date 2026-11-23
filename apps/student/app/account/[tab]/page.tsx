'use client';

import {
  AccountSettingsTab,
  AccountShell,
  CUSTOM_EXAM_DATE_ID,
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
  PebbleStudentShell,
  PbButton,
  PbPageLoader,
  PrivacyTab,
  ProfileTab,
  StudyGoalTab,
  UNDECIDED_EXAM_DATE_ID,
  useSessionIdentity,
  useToast,
  type PbAccountTabId,
  type ProfileTabEditableInfo,
  type StudyGoalTabValue,
} from '@topsprep/ui';
import {
  DEFAULT_STUDENT_NOTIFICATION_PREFERENCES,
  REPORT_PROBLEM_PAGES,
  REPORT_PROBLEM_TYPES,
  type ReportProblemType,
} from '@topsprep/types';
import { deriveSidebarIdentity, setSessionCookie } from '@topsprep/ui/session';
import { PasswordChangeError } from '@topsprep/ui/password-change';
import { useQuery } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  deleteAccount,
  fetchNotificationPreferences,
  submitProblemReport,
  updateNotificationPreferences,
} from '../../../lib/account-api';
import { AuthApiError } from '../../../lib/auth-api';
import { logoutAllDevices } from '../../../lib/auth-api';
import { useStudentShellProps } from '../../../lib/hooks/use-student-shell';
import { useStudentProfileOverview } from '../../../lib/hooks/use-student-profile-overview';
import { useTheme } from '../../../lib/hooks/use-theme';
import { saveExamGoal } from '../../../lib/onboarding-api';
import {
  changeStudentPassword,
  setStudentPassword,
  suggestSchools,
  updateStudentProfile,
} from '../../../lib/profile-api';
import { buildStudyDataCsv } from '../../../lib/mock-data/account.mock';

const VALID_TABS: PbAccountTabId[] = ['profile', 'study-goal', 'settings', 'privacy'];

function downloadTextFile(filename: string, contents: string, mimeType: string): void {
  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Account (SCREEN_SPECS.md §S14): Profile, Study Goal, Settings and Privacy, each a vertical tab
 * under the shared `AccountShell` chrome. Reached from the sidebar's Settings item (→ `settings`
 * tab) and the profile menu's four tab rows. `/profile` redirects here (see `app/profile/page.tsx`).
 *
 * Notification preferences, report-a-problem, and account deletion are now real
 * (`/student/notifications/preferences`, `/student/report-problem`, `/auth/account` —
 * superseding the 2026-10-29 CLOSED_DECISIONS.md entry for these three). Study-data export still
 * runs on a client-built CSV (`buildStudyDataCsv`) — no real export endpoint exists yet. Profile/
 * Study Goal/Privacy are real: `PATCH /auth/profile`, `PATCH profile/exam-goal`, and
 * `POST /auth/change-password` respectively.
 */
export default function AccountPage(): React.JSX.Element {
  const router = useRouter();
  const params = useParams<{ tab: string }>();
  const activeTab: PbAccountTabId = VALID_TABS.includes(params.tab as PbAccountTabId)
    ? (params.tab as PbAccountTabId)
    : 'profile';

  const shellProps = useStudentShellProps('settings');
  const {
    data,
    isLoading: isProfileLoading,
    error: profileLoadError,
    retry,
  } = useStudentProfileOverview();
  const sessionIdentity = useSessionIdentity();
  const { dark, setDark } = useTheme();
  const toast = useToast();

  const identity = {
    firstName: data.identity.firstName ?? sessionIdentity?.firstName ?? null,
    lastName: data.identity.lastName ?? sessionIdentity?.lastName ?? null,
    email: data.identity.email ?? sessionIdentity?.email ?? null,
  };
  const { name: fullNameOrFallback, initials } = deriveSidebarIdentity(identity, 'Student');
  const fullName = identity.firstName || identity.lastName ? fullNameOrFallback : null;

  // Local overrides so the UI reflects a save immediately — `useStudentProfileOverview` fetches
  // once on mount with no refetch, same reasoning the pre-existing `/profile` page used.
  const [personalInfoOverride, setPersonalInfoOverride] = useState<ProfileTabEditableInfo | null>(
    null,
  );
  const [profileError, setProfileError] = useState<string | null>(null);

  const [examGoalOverride, setExamGoalOverride] = useState<StudyGoalTabValue | null>(null);
  const [examGoalError, setExamGoalError] = useState<string | null>(null);

  const [passwordJustSet, setPasswordJustSet] = useState(false);
  const [isSigningOutAllDevices, setIsSigningOutAllDevices] = useState(false);
  const [signOutAllDevicesResult, setSignOutAllDevicesResult] = useState<string | null>(null);

  const preferencesQuery = useQuery({
    queryKey: ['account', 'notification-preferences'],
    queryFn: ({ signal }) => fetchNotificationPreferences(signal),
  });
  const [preferencesOverride, setPreferencesOverride] = useState<
    typeof DEFAULT_STUDENT_NOTIFICATION_PREFERENCES | null
  >(null);
  const preferences =
    preferencesOverride ?? preferencesQuery.data ?? DEFAULT_STUDENT_NOTIFICATION_PREFERENCES;
  const [exportResult, setExportResult] = useState<string | null>(null);

  function handleTabChange(tab: PbAccountTabId): void {
    // `replace`, not `push`: switching tabs inside Account shouldn't grow the history stack —
    // otherwise the back button has to step through every tab visited before it reaches
    // wherever the student actually came from (often landing on the Dashboard by default).
    router.replace(`/account/${tab}`);
  }

  // A saved date that isn't one of the official options (including an official date that has
  // since been removed from the list) shows as "Pick another date" with that date filled in.
  const matchedOfficialDateId = data.examGoal.targetExamDate
    ? (DEFAULT_EXAM_DATE_OPTIONS.find((option) => option.isoDate === data.examGoal.targetExamDate)
        ?.id ?? null)
    : null;
  const matchedExamDateId =
    matchedOfficialDateId ?? (data.examGoal.targetExamDate ? CUSTOM_EXAM_DATE_ID : null);
  const matchedGoalLevelId =
    data.examGoal.goalCompetencyLevel !== null
      ? (DEFAULT_GOAL_LEVEL_OPTIONS.find(
          (option) => option.level === data.examGoal.goalCompetencyLevel,
        )?.id ?? null)
      : null;
  const examGoalValue: StudyGoalTabValue = examGoalOverride ?? {
    examDateId: matchedExamDateId,
    customDate: matchedExamDateId === CUSTOM_EXAM_DATE_ID ? data.examGoal.targetExamDate : null,
    goalLevelId: matchedGoalLevelId,
  };

  return (
    <PebbleStudentShell {...shellProps}>
      <AccountShell
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onBack={() => router.back()}
      >
        {activeTab === 'profile' ? (
          <ProfileTab
            initials={initials}
            fullName={fullName}
            memberSinceLabel={data.stats.memberSinceLabel}
            personalInfo={{
              firstName: personalInfoOverride?.firstName ?? identity.firstName ?? '',
              lastName: personalInfoOverride?.lastName ?? identity.lastName ?? '',
              email: identity.email ?? '',
              school: personalInfoOverride?.school ?? data.university ?? '',
              schoolId: personalInfoOverride?.schoolId ?? null,
              region: personalInfoOverride?.region ?? data.region ?? '',
            }}
            errorMessage={profileError}
            onSchoolQuery={suggestSchools}
            onSave={async ({ firstName, lastName, school, schoolId, region }) => {
              setProfileError(null);
              try {
                const updated = await updateStudentProfile({
                  firstName,
                  lastName,
                  // A picked suggestion is sent as-is; otherwise non-blank typed text goes as
                  // schoolName, resolved server-side (exact-canonical reuse — including the
                  // existing school when the field was simply left untouched — else a new
                  // PENDING row pending admin review); blank clears it.
                  ...(schoolId ? { schoolId } : { schoolName: school || null }),
                  region: region || null,
                });
                setPersonalInfoOverride({
                  firstName: updated.firstName ?? '',
                  lastName: updated.lastName ?? '',
                  school,
                  schoolId: updated.schoolId,
                  region: updated.region ?? '',
                });
                setSessionCookie('student', {
                  email: updated.email ?? '',
                  firstName: updated.firstName,
                  lastName: updated.lastName,
                });
              } catch (caught: unknown) {
                setProfileError(
                  caught instanceof AuthApiError && caught.status === 409
                    ? 'That email is already in use.'
                    : "Couldn't save — please try again.",
                );
                throw caught;
              }
            }}
            onSignOutAllDevices={async () => {
              setIsSigningOutAllDevices(true);
              setSignOutAllDevicesResult(null);
              try {
                await logoutAllDevices();
                setSignOutAllDevicesResult('Signed out everywhere else.');
              } catch {
                setSignOutAllDevicesResult("Couldn't sign out other devices — please try again.");
              } finally {
                setIsSigningOutAllDevices(false);
              }
            }}
            isSigningOutAllDevices={isSigningOutAllDevices}
            signOutAllDevicesResult={signOutAllDevicesResult}
            onDeleteAccount={async (currentPassword) => {
              await deleteAccount(currentPassword);
              router.push('/');
            }}
          />
        ) : null}

        {activeTab === 'study-goal' ? (
          <StudyGoalTab
            value={examGoalValue}
            errorMessage={examGoalError}
            onSave={async (value) => {
              setExamGoalError(null);
              const goalOption = DEFAULT_GOAL_LEVEL_OPTIONS.find(
                (option) => option.id === value.goalLevelId,
              );
              if (!goalOption) {
                setExamGoalError('Pick a target level first.');
                return;
              }
              // A custom date is passed through as-is: StudyGoalTab only lets a new one through once
              // it's valid, and a level-only save must keep an already-saved (maybe now past) date.
              const targetExamDate =
                value.examDateId === CUSTOM_EXAM_DATE_ID
                  ? value.customDate
                  : value.examDateId === UNDECIDED_EXAM_DATE_ID
                    ? null
                    : (DEFAULT_EXAM_DATE_OPTIONS.find((option) => option.id === value.examDateId)
                        ?.isoDate ?? null);
              try {
                await saveExamGoal(targetExamDate, goalOption.level);
                setExamGoalOverride(value);
              } catch {
                setExamGoalError("Couldn't save your exam goal — please try again.");
              }
            }}
          />
        ) : null}

        {activeTab === 'settings' ? (
          <AccountSettingsTab
            preferences={preferences}
            onPreferencesChange={(next) => {
              setPreferencesOverride(next);
              updateNotificationPreferences(next).catch(() => {
                toast.error("Couldn't save your notification preferences — please try again.");
              });
            }}
            dark={dark}
            onToggleDark={setDark}
            onExportCsv={() => {
              downloadTextFile(
                'pebble-study-data.csv',
                buildStudyDataCsv({
                  memberSinceLabel: data.stats.memberSinceLabel,
                  studyStreakDays: data.stats.studyStreakDays,
                  sessionCount: data.stats.sessionCount,
                  targetExamDate: data.examGoal.targetExamDate,
                  goalCompetencyLevel: data.examGoal.goalCompetencyLevel,
                }),
                'text/csv',
              );
              setExportResult('Downloaded pebble-study-data.csv.');
            }}
            onExportPdf={() => {
              window.print();
              setExportResult('Use your browser’s print dialog to save as PDF.');
            }}
            exportResult={exportResult}
            reportProblemTypes={REPORT_PROBLEM_TYPES}
            reportProblemPages={REPORT_PROBLEM_PAGES}
            studentEmail={identity.email}
            onSubmitProblemReport={async (payload) => {
              // `payload.type` always comes from `REPORT_PROBLEM_TYPES`'s own ids (the dialog's
              // pills render exactly those options) — `AccountSettingsTab` only widens it to
              // `string` so packages/ui doesn't import `@topsprep/types` directly.
              await submitProblemReport({ ...payload, type: payload.type as ReportProblemType });
              toast.success("Thanks — we'll look into it.");
            }}
          />
        ) : null}

        {/* Which password form to show depends on the account (a Google-only account has no
            password), so wait for the real answer instead of guessing "Change password". */}
        {activeTab === 'privacy' && isProfileLoading ? (
          <PbPageLoader label="Loading your account…" />
        ) : null}

        {activeTab === 'privacy' && !isProfileLoading && profileLoadError ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-[15px] font-bold text-pb-ink">
              We couldn&apos;t load your account details.
            </p>
            <PbButton variant="secondary" onClick={retry}>
              Try again
            </PbButton>
          </div>
        ) : null}

        {activeTab === 'privacy' && !isProfileLoading && !profileLoadError ? (
          <PrivacyTab
            hasPassword={data.hasPassword || passwordJustSet}
            onSetPassword={async (newPassword) => {
              try {
                await setStudentPassword(newPassword);
                // Flip the card to "Change password" once the success note has been shown.
                setPasswordJustSet(true);
              } catch (caught: unknown) {
                throw caught instanceof PasswordChangeError
                  ? caught
                  : new Error("Couldn't set your password — please try again.");
              }
            }}
            onUpdatePassword={async ({ currentPassword, newPassword }) => {
              try {
                await changeStudentPassword({ currentPassword, newPassword });
              } catch (caught: unknown) {
                throw caught instanceof PasswordChangeError
                  ? caught
                  : new Error("Couldn't update your password — please try again.");
              }
            }}
          />
        ) : null}
      </AccountShell>
    </PebbleStudentShell>
  );
}
