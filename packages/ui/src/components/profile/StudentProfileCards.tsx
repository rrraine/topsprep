import { useState } from 'react';
import { PencilIcon } from '../icons/PencilIcon';
import { EyeIcon } from '../icons/EyeIcon';
import { EyeOffIcon } from '../icons/EyeOffIcon';

// ---------------------------------------------------------------------------
// Profile header
// ---------------------------------------------------------------------------

export interface ProfileHeaderCardProps {
  initials: string;
  /** `null` renders "Add your name" instead of a blank heading. */
  fullName: string | null;
  /** e.g. "BSCS 3-A". `null` omits the subtitle line entirely rather than showing "· ". */
  program: string | null;
  /** e.g. "University of Santo Tomas". */
  university: string | null;
  studyStreakDays: number;
  sessionCount: number;
  /** e.g. "Aug 2026". `null` renders "—" instead of a mock join date. */
  memberSinceLabel: string | null;
  onEditPhoto?: () => void;
}

/**
 * @description Profile page header: avatar initials, name, program/university subtitle, a
 * streak/sessions/member-since stat row, and an "Edit Photo" button. Every identity/stat field is
 * nullable/zero-able so the header renders sensibly before Auth captures a name or the
 * study-history backend exists — see `StudentProfileOverview`.
 * @param props - Identity, program/university, and header stats.
 */
export function ProfileHeaderCard({
  initials,
  fullName,
  program,
  university,
  studyStreakDays,
  sessionCount,
  memberSinceLabel,
  onEditPhoto,
}: ProfileHeaderCardProps): React.JSX.Element {
  const subtitle = [program, university].filter(Boolean).join(' · ');

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[#f3f4f6] bg-white p-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gold/30 text-lg font-bold text-[#a3720f]">
          {initials}
        </span>

        <div className="flex flex-col gap-1 pt-0.5">
          <p className="font-heading text-lg font-bold text-[#101828]">
            {fullName ?? 'Add your name'}
          </p>
          {subtitle ? <p className="text-sm text-[#6a7282]">{subtitle}</p> : null}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-[#6a7282]">
            <span>
              <span className="font-bold text-[#101828]">
                {studyStreakDays} {studyStreakDays === 1 ? 'day' : 'days'}
              </span>{' '}
              Study Streak
            </span>
            <span>
              <span className="font-bold text-[#101828]">{sessionCount}</span> Sessions
            </span>
            <span>
              <span className="font-bold text-[#101828]">{memberSinceLabel ?? '—'}</span> Member
              since
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onEditPhoto}
        disabled={!onEditPhoto}
        title={!onEditPhoto ? "Photo updates aren't supported yet" : undefined}
        className="flex shrink-0 items-center gap-1.5 self-start rounded-full border border-[#e5e7eb] px-3.5 py-2 text-xs font-semibold text-[#364153] hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
      >
        <PencilIcon className="size-3.5" />
        Edit Photo
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

export type ProfileTabId = 'account' | 'preferences' | 'settings';

export interface ProfileTabsProps {
  activeTab: ProfileTabId;
  onChange: (tab: ProfileTabId) => void;
}

const TABS: Array<{ id: ProfileTabId; label: string }> = [
  { id: 'account', label: 'Account' },
  { id: 'preferences', label: 'Preferences' },
  { id: 'settings', label: 'Settings' },
];

/**
 * @description Account/Preferences/Settings tab bar. Purely controlled — the page owns which
 * tab is active and swaps content client-side; this component only renders the tab strip itself.
 * @param props - The active tab id and the change handler.
 */
export function ProfileTabs({ activeTab, onChange }: ProfileTabsProps): React.JSX.Element {
  return (
    <div className="flex gap-6 border-b border-[#f3f4f6]">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={`-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors ${
            activeTab === tab.id
              ? 'border-gold text-[#101828]'
              : 'border-transparent text-[#99a1af] hover:text-[#6a7282]'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Account tab: personal info + security
// ---------------------------------------------------------------------------

export interface PersonalInformationFormValues {
  firstName: string;
  lastName: string;
  email: string;
  studentId: string;
  course: string;
  yearSection: string;
  examDate: string;
}

export interface SecurityFormValues {
  currentPassword: string;
  newPassword: string;
}

export interface AccountTabProps {
  personalInfo: PersonalInformationFormValues;
  onPersonalInfoChange: (values: PersonalInformationFormValues) => void;
  security: SecurityFormValues;
  onSecurityChange: (values: SecurityFormValues) => void;
}

const FIELD_LABEL_CLASSES = 'text-xs font-semibold tracking-[0.3px] text-[#99a1af] uppercase';
const FIELD_INPUT_CLASSES =
  'h-11 w-full rounded-xl border border-[#e5e7eb] px-3.5 text-sm text-[#101828] placeholder:text-[#d1d5dc] focus:border-gold focus:outline-none';

/**
 * @description The Account tab: a "Personal Information" form (First/Last Name, Email, Student
 * ID, Course, Year & Section) and a "Security" password-change form, ending in a "Save Changes"
 * button. First/Last Name and Email pre-fill from whatever Auth has captured so far (`null` →
 * empty, editable); Student ID/Course/Year & Section have no backend source at all yet, so they
 * start empty and are purely local form state. "Save Changes" is always disabled — there is no
 * profile/password-update endpoint to call yet (see the ticket's own note about filing this as a
 * new Auth backend story).
 * @param props - Current field values and their change handlers.
 */
export function AccountTab({
  personalInfo,
  onPersonalInfoChange,
  security,
  onSecurityChange,
}: AccountTabProps): React.JSX.Element {
  const [visiblePassword, setVisiblePassword] = useState<'current' | 'new' | null>(null);

  function updateField(field: keyof PersonalInformationFormValues, value: string): void {
    onPersonalInfoChange({ ...personalInfo, [field]: value });
  }

  function updateSecurityField(field: keyof SecurityFormValues, value: string): void {
    onSecurityChange({ ...security, [field]: value });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#f3f4f6] bg-white p-6">
        <p className={FIELD_LABEL_CLASSES}>Personal Information</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className={FIELD_LABEL_CLASSES}>First Name</span>
            <input
              type="text"
              value={personalInfo.firstName}
              onChange={(event) => updateField('firstName', event.target.value)}
              placeholder="Your first name"
              className={FIELD_INPUT_CLASSES}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={FIELD_LABEL_CLASSES}>Last Name</span>
            <input
              type="text"
              value={personalInfo.lastName}
              onChange={(event) => updateField('lastName', event.target.value)}
              placeholder="Your last name"
              className={FIELD_INPUT_CLASSES}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>Email</span>
          <input
            type="email"
            value={personalInfo.email}
            onChange={(event) => updateField('email', event.target.value)}
            placeholder="you@example.com"
            className={FIELD_INPUT_CLASSES}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>Student ID</span>
          <input
            type="text"
            value={personalInfo.studentId}
            onChange={(event) => updateField('studentId', event.target.value)}
            placeholder="Not set yet"
            className={FIELD_INPUT_CLASSES}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>Course</span>
          <input
            type="text"
            value={personalInfo.course}
            onChange={(event) => updateField('course', event.target.value)}
            placeholder="Not set yet"
            className={FIELD_INPUT_CLASSES}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>Year & Section</span>
          <input
            type="text"
            value={personalInfo.yearSection}
            onChange={(event) => updateField('yearSection', event.target.value)}
            placeholder="Not set yet"
            className={FIELD_INPUT_CLASSES}
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="examDate" className={FIELD_LABEL_CLASSES}>
            TOPCIT Exam Date
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              id="examDate"
              type="date"
              value={personalInfo.examDate}
              onChange={(event) => updateField('examDate', event.target.value)}
              className={`${FIELD_INPUT_CLASSES} sm:max-w-xs`}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-2xl border border-[#f3f4f6] bg-white p-6">
        <p className={FIELD_LABEL_CLASSES}>Security</p>

        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>Current Password</span>
          <span className="relative">
            <input
              type={visiblePassword === 'current' ? 'text' : 'password'}
              value={security.currentPassword}
              onChange={(event) => updateSecurityField('currentPassword', event.target.value)}
              placeholder="••••••••"
              className={`${FIELD_INPUT_CLASSES} pr-11`}
            />
            <button
              type="button"
              onClick={() =>
                setVisiblePassword((current) => (current === 'current' ? null : 'current'))
              }
              aria-label={
                visiblePassword === 'current' ? 'Hide current password' : 'Show current password'
              }
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
            >
              {visiblePassword === 'current' ? (
                <EyeOffIcon className="size-4" />
              ) : (
                <EyeIcon className="size-4" />
              )}
            </button>
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>New Password</span>
          <span className="relative">
            <input
              type={visiblePassword === 'new' ? 'text' : 'password'}
              value={security.newPassword}
              onChange={(event) => updateSecurityField('newPassword', event.target.value)}
              placeholder="••••••••"
              className={`${FIELD_INPUT_CLASSES} pr-11`}
            />
            <button
              type="button"
              onClick={() => setVisiblePassword((current) => (current === 'new' ? null : 'new'))}
              aria-label={visiblePassword === 'new' ? 'Hide new password' : 'Show new password'}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#99a1af] hover:text-[#4a5565]"
            >
              {visiblePassword === 'new' ? (
                <EyeOffIcon className="size-4" />
              ) : (
                <EyeIcon className="size-4" />
              )}
            </button>
          </span>
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled
          title="Profile/password updates aren't supported by the backend yet"
          className="flex h-11 items-center justify-center rounded-full bg-gold/40 px-6 text-sm font-semibold text-[#101828]/40"
        >
          Save Changes
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Settings tab
// ---------------------------------------------------------------------------

export interface SettingsTabValues {
  emailNotifications: boolean;
  studyReminders: boolean;
}

export interface SettingsTabProps {
  values: SettingsTabValues;
  onChange: (values: SettingsTabValues) => void;
  onExportData?: () => void;
}

export type StudyMode = 'per-syllabus' | 'zen-mode' | 'mock-exam';

export interface PreferencesTabValues {
  sessionLengthMinutes: string;
  studyMode: StudyMode;
  targetTopcitScore: string;
}

export interface PreferencesTabProps {
  values: PreferencesTabValues;
  onChange: (values: PreferencesTabValues) => void;
  onSave?: () => void;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-gold' : 'bg-[#e5e7eb]'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

/**
 * @description The Settings tab: notification preference toggles (Email Notifications, Study
 * Reminders) and an "Account Actions" section with an "Export my study data" action. These
 * toggles are local UI state only for now — there's no preferences-persistence endpoint yet, so
 * flipping them doesn't survive a refresh until that's wired up.
 * @param props - Current toggle values, the change handler, and the export-data handler.
 */
export function SettingsTab({
  values,
  onChange,
  onExportData,
}: SettingsTabProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#f3f4f6] bg-white p-6">
        <p className={FIELD_LABEL_CLASSES}>Notifications</p>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#101828]">Email Notifications</p>
            <p className="text-xs text-[#99a1af]">Receive weekly progress summaries</p>
          </div>
          <ToggleSwitch
            checked={values.emailNotifications}
            onChange={(checked) => onChange({ ...values, emailNotifications: checked })}
            label="Email Notifications"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#101828]">Study Reminders</p>
            <p className="text-xs text-[#99a1af]">Get reminded to maintain your study streak</p>
          </div>
          <ToggleSwitch
            checked={values.studyReminders}
            onChange={(checked) => onChange({ ...values, studyReminders: checked })}
            label="Study Reminders"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#f3f4f6] bg-white p-6">
        <p className={FIELD_LABEL_CLASSES}>Account Actions</p>
        <button
          type="button"
          onClick={onExportData}
          disabled={!onExportData}
          title={!onExportData ? "Study data export isn't supported yet" : undefined}
          className="h-11 w-full rounded-xl border border-[#e5e7eb] px-3.5 text-left text-sm text-[#364153] hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
        >
          Export my study data
        </button>
      </div>
    </div>
  );
}

/**
 * @description Local study preferences form matching the profile design: default session length,
 * preferred study mode, and target TOPCIT score. Persistence is intentionally delegated to the
 * host page until the preferences endpoint exists.
 * @param props - Current preference values and change/save handlers.
 */
export function PreferencesTab({
  values,
  onChange,
  onSave,
}: PreferencesTabProps): React.JSX.Element {
  const studyModes: Array<{ id: StudyMode; label: string }> = [
    { id: 'per-syllabus', label: 'Per Syllabus' },
    { id: 'zen-mode', label: 'Zen Mode' },
    { id: 'mock-exam', label: 'Mock Exam' },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#f3f4f6] bg-white p-5 sm:p-6">
        <p className={FIELD_LABEL_CLASSES}>Study Preferences</p>

        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>Default Session Length (Minutes)</span>
          <select
            value={values.sessionLengthMinutes}
            onChange={(event) => onChange({ ...values, sessionLengthMinutes: event.target.value })}
            className={`${FIELD_INPUT_CLASSES} bg-white`}
          >
            <option value="15">15 minutes</option>
            <option value="30">30 minutes</option>
            <option value="45">45 minutes</option>
            <option value="60">60 minutes</option>
          </select>
        </label>

        <fieldset className="flex flex-col gap-1.5">
          <legend className={FIELD_LABEL_CLASSES}>Preferred Study Mode</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {studyModes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={values.studyMode === mode.id}
                onClick={() => onChange({ ...values, studyMode: mode.id })}
                className={`h-10 rounded-xl border px-3 text-xs font-medium transition-colors ${
                  values.studyMode === mode.id
                    ? 'border-gold bg-gold/20 text-[#101828]'
                    : 'border-[#e5e7eb] bg-white text-[#6a7282] hover:bg-[#f9fafb]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL_CLASSES}>Target TOPCIT Score</span>
          <input
            type="number"
            min="0"
            max="1000"
            value={values.targetTopcitScore}
            onChange={(event) => onChange({ ...values, targetTopcitScore: event.target.value })}
            className={FIELD_INPUT_CLASSES}
          />
          <span className="text-xs text-[#99a1af]">Scale: 0 – 1000 points</span>
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSave}
          disabled={!onSave}
          title={!onSave ? "Preference updates aren't supported yet" : undefined}
          className="h-10 rounded-lg bg-gold px-4 text-xs font-semibold text-white hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-gold"
        >
          Save Preferences
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Generic placeholder
// ---------------------------------------------------------------------------

export interface ComingSoonPanelProps {
  message?: string;
}

/**
 * @description Generic placeholder for tab content that isn't covered by the current design
 * export. Renders inside the same card chrome as the other tabs so switching tabs doesn't cause
 * a layout jump.
 * @param props - Optional message override.
 */
export function ComingSoonPanel({
  message = 'This section is coming soon.',
}: ComingSoonPanelProps): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-[#e5e7eb] bg-white px-6 py-12 text-center">
      <p className="text-sm font-semibold text-[#101828]">Coming soon</p>
      <p className="text-xs text-[#99a1af]">{message}</p>
    </div>
  );
}
