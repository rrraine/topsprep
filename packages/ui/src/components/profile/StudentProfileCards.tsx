import {
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
} from '../../constants/onboarding.constant';
import { UNDECIDED_EXAM_DATE_ID, type ExamDateOption } from '../onboarding/steps/ExamDateStep';
import type { GoalLevelOption } from '../onboarding/steps/GoalLevelStep';
import { PencilIcon } from '../icons/PencilIcon';
import { PasswordField } from '../PasswordField';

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
    <div className="flex flex-col gap-4 rounded-[22px] border border-pb-border bg-pb-surface p-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-pb-green-200 text-[18px] font-bold text-pb-ink">
          {initials}
        </span>

        <div className="flex flex-col gap-1 pt-0.5">
          <p className="text-[18px] font-bold text-pb-ink">{fullName ?? 'Add your name'}</p>
          {subtitle ? <p className="text-[13px] text-pb-muted">{subtitle}</p> : null}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[12px] text-pb-muted">
            <span>
              <span className="font-bold text-pb-ink">
                {studyStreakDays} {studyStreakDays === 1 ? 'day' : 'days'}
              </span>{' '}
              Study Streak
            </span>
            <span>
              <span className="font-bold text-pb-ink">{sessionCount}</span> Sessions
            </span>
            <span>
              <span className="font-bold text-pb-ink">{memberSinceLabel ?? '—'}</span> Member since
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onEditPhoto}
        disabled={!onEditPhoto}
        title={!onEditPhoto ? "Photo updates aren't supported yet" : undefined}
        className="flex shrink-0 items-center gap-1.5 self-start rounded-full border border-pb-border px-3.5 py-2 text-[12px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-2 disabled:cursor-not-allowed disabled:hover:bg-transparent"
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
    <div className="flex gap-6 border-b border-pb-border" role="tablist">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => onChange(tab.id)}
          className={`-mb-px border-b-2 pb-2.5 text-[14px] font-bold transition-colors duration-200 ${
            activeTab === tab.id
              ? 'border-pb-ink text-pb-ink'
              : 'border-transparent text-pb-muted hover:text-pb-ink'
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
  /** Fires on "Save Changes". Omit (or leave `undefined`) to keep the button disabled — e.g.
   * before the host app has wired a real backend call. */
  onSave?: () => void;
  /** Disables the button and swaps its label to a pending state while a save is in flight. */
  isSaving?: boolean;
  /** Shown above the button on a failed save, e.g. "That email is already in use." */
  errorMessage?: string | null;
  /** Shown above the button after a successful save, e.g. "Changes saved." Cleared by the host
   * app on the next edit. */
  successMessage?: string | null;
}

const FIELD_LABEL_CLASSES = 'text-[12px] font-semibold tracking-[0.3px] text-pb-muted uppercase';
const FIELD_INPUT_CLASSES =
  'h-12 w-full rounded-full border border-pb-border bg-pb-surface px-[22px] text-[13px] text-pb-ink placeholder:text-pb-faint focus:border-pb-ink focus:outline-none';

/**
 * @description The Account tab: a "Personal Information" form (First/Last Name, Email, Student
 * ID, Course, Year & Section) and a "Security" password-change form, ending in a "Save Changes"
 * button. First/Last Name and Email pre-fill from whatever Auth has captured so far (`null` →
 * empty, editable) and are real, persisted fields (docs/TO-RESOLVE.md #14); Student ID/Course/
 * Year & Section still have no backend source at all, so they stay purely local form state. "Save
 * Changes" is disabled only while `onSave` is unset or a save is already in flight (`isSaving`) —
 * the host app owns the actual submit call and decides what "changed" means for its own diffing.
 * @param props - Current field values, their change handlers, and the save state.
 */
export function AccountTab({
  personalInfo,
  onPersonalInfoChange,
  security,
  onSecurityChange,
  onSave,
  isSaving = false,
  errorMessage,
  successMessage,
}: AccountTabProps): React.JSX.Element {
  function updateField(field: keyof PersonalInformationFormValues, value: string): void {
    onPersonalInfoChange({ ...personalInfo, [field]: value });
  }

  function updateSecurityField(field: keyof SecurityFormValues, value: string): void {
    onSecurityChange({ ...security, [field]: value });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-5 rounded-[22px] border border-pb-border bg-pb-surface p-6">
        <p className={FIELD_LABEL_CLASSES}>Personal Information</p>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>First Name</span>
            <input
              type="text"
              value={personalInfo.firstName}
              onChange={(event) => updateField('firstName', event.target.value)}
              placeholder="Your first name"
              className={FIELD_INPUT_CLASSES}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>Last Name</span>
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
          <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>Email</span>
          <input
            type="email"
            value={personalInfo.email}
            onChange={(event) => updateField('email', event.target.value)}
            placeholder="you@example.com"
            className={FIELD_INPUT_CLASSES}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>Student ID</span>
          <input
            type="text"
            value={personalInfo.studentId}
            onChange={(event) => updateField('studentId', event.target.value)}
            placeholder="Not set yet"
            className={FIELD_INPUT_CLASSES}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>Course</span>
          <input
            type="text"
            value={personalInfo.course}
            onChange={(event) => updateField('course', event.target.value)}
            placeholder="Not set yet"
            className={FIELD_INPUT_CLASSES}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>Year &amp; Section</span>
          <input
            type="text"
            value={personalInfo.yearSection}
            onChange={(event) => updateField('yearSection', event.target.value)}
            placeholder="Not set yet"
            className={FIELD_INPUT_CLASSES}
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="examDate" className={`${FIELD_LABEL_CLASSES} pl-3.5`}>
            TOPCIT Exam Date
          </label>
          <p className="pl-3.5 text-[12px] text-pb-muted">
            Not saved yet - profile persistence is not available.
          </p>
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

      <div className="flex flex-col gap-5 rounded-[22px] border border-pb-border bg-pb-surface p-6">
        <p className={FIELD_LABEL_CLASSES}>Security</p>

        <PasswordField
          id="studentCurrentPassword"
          label="Current Password"
          value={security.currentPassword}
          onChange={(value) => updateSecurityField('currentPassword', value)}
          placeholder="••••••••"
          labelClassName={`${FIELD_LABEL_CLASSES} pl-3.5`}
          inputClassName={FIELD_INPUT_CLASSES}
          toggleClassName="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-pb-muted hover:text-pb-ink"
        />
        <PasswordField
          id="studentNewPassword"
          label="New Password"
          value={security.newPassword}
          onChange={(value) => updateSecurityField('newPassword', value)}
          placeholder="••••••••"
          labelClassName={`${FIELD_LABEL_CLASSES} pl-3.5`}
          inputClassName={FIELD_INPUT_CLASSES}
          toggleClassName="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-pb-muted hover:text-pb-ink"
        />
      </div>

      <div className="flex flex-col items-end gap-2">
        {errorMessage ? <p className="text-[12px] text-pb-red-600">{errorMessage}</p> : null}
        {successMessage ? <p className="text-[12px] text-pb-green-700">{successMessage}</p> : null}
        <button
          type="button"
          onClick={onSave}
          disabled={!onSave || isSaving}
          title={
            !onSave ? "Profile/password updates aren't supported by the backend yet" : undefined
          }
          className="flex h-12 items-center justify-center rounded-full bg-pb-ink px-6 text-[14px] font-bold text-pb-surface transition-colors duration-200 hover:bg-pb-ink-hover"
        >
          {isSaving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Exam Goal card (docs/TO-RESOLVE.md #26's editable-exam-date sub-item)
// ---------------------------------------------------------------------------

export interface ExamGoalFormValues {
  /** An `examDateOptions` id, `UNDECIDED_EXAM_DATE_ID`, or `null` (nothing picked yet). */
  examDateId: string | null;
  /** A `goalLevelOptions` id, or `null` (nothing picked yet). */
  goalLevelId: string | null;
}

export interface ExamGoalCardProps {
  examDateOptions?: ExamDateOption[];
  goalLevelOptions?: GoalLevelOption[];
  value: ExamGoalFormValues;
  onChange: (values: ExamGoalFormValues) => void;
  /** Fires on "Save Exam Goal". Omit to keep the button disabled. */
  onSave?: () => void;
  isSaving?: boolean;
  errorMessage?: string | null;
  successMessage?: string | null;
}

/**
 * @description Compact, settings-form-styled counterpart to onboarding's full-screen
 * `ExamDateStep`/`GoalLevelStep` wizard cards — same option data (`examDateOptions`/
 * `goalLevelOptions`, defaulting to the same `DEFAULT_EXAM_DATE_OPTIONS`/
 * `DEFAULT_GOAL_LEVEL_OPTIONS`), rendered as two `<select>`s so a student can revisit the pick
 * they made during onboarding without leaving the Profile page (docs/TO-RESOLVE.md #26 — onboarding
 * was previously the *only* place this could be set).
 * @param props - Current selection, its change handler, and the save state.
 */
export function ExamGoalCard({
  examDateOptions = DEFAULT_EXAM_DATE_OPTIONS,
  goalLevelOptions = DEFAULT_GOAL_LEVEL_OPTIONS,
  value,
  onChange,
  onSave,
  isSaving = false,
  errorMessage,
  successMessage,
}: ExamGoalCardProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5 rounded-[22px] border border-pb-border bg-pb-surface p-6">
      <p className={FIELD_LABEL_CLASSES}>Exam Goal</p>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>Exam Date</span>
          <select
            value={value.examDateId ?? ''}
            onChange={(event) => onChange({ ...value, examDateId: event.target.value || null })}
            className={FIELD_INPUT_CLASSES}
          >
            <option value="" disabled>
              Select an exam date
            </option>
            {examDateOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
            <option value={UNDECIDED_EXAM_DATE_ID}>I haven&apos;t decided yet</option>
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>Target Level</span>
          <select
            value={value.goalLevelId ?? ''}
            onChange={(event) => onChange({ ...value, goalLevelId: event.target.value || null })}
            className={FIELD_INPUT_CLASSES}
          >
            <option value="" disabled>
              Select a target level
            </option>
            {goalLevelOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-col items-end gap-2">
        {errorMessage ? <p className="text-[12px] text-pb-red-600">{errorMessage}</p> : null}
        {successMessage ? <p className="text-[12px] text-pb-green-700">{successMessage}</p> : null}
        <button
          type="button"
          onClick={onSave}
          disabled={!onSave || isSaving}
          className="flex h-12 items-center justify-center rounded-full bg-pb-ink px-6 text-[14px] font-bold text-pb-surface transition-colors duration-200 hover:bg-pb-ink-hover"
        >
          {isSaving ? 'Saving…' : 'Save Exam Goal'}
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
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200 ${
        checked ? 'border-pb-ink bg-pb-ink' : 'border-pb-border-strong bg-pb-surface-3'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-pb-surface transition-transform duration-200 ${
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
      <div className="flex flex-col gap-4 rounded-[22px] border border-pb-border bg-pb-surface p-6">
        <p className={FIELD_LABEL_CLASSES}>Notifications</p>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold text-pb-ink">Email Notifications</p>
            <p className="text-[12px] text-pb-muted">Receive weekly progress summaries</p>
          </div>
          <ToggleSwitch
            checked={values.emailNotifications}
            onChange={(checked) => onChange({ ...values, emailNotifications: checked })}
            label="Email Notifications"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold text-pb-ink">Study Reminders</p>
            <p className="text-[12px] text-pb-muted">Get reminded to maintain your study streak</p>
          </div>
          <ToggleSwitch
            checked={values.studyReminders}
            onChange={(checked) => onChange({ ...values, studyReminders: checked })}
            label="Study Reminders"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-[22px] border border-pb-border bg-pb-surface p-6">
        <p className={FIELD_LABEL_CLASSES}>Account Actions</p>
        <button
          type="button"
          onClick={onExportData}
          disabled={!onExportData}
          title={!onExportData ? "Study data export isn't supported yet" : undefined}
          className="h-12 w-full rounded-full border border-pb-border px-3.5 text-left text-[13px] text-pb-ink transition-colors duration-200 hover:bg-pb-surface-2 disabled:cursor-not-allowed disabled:hover:bg-transparent"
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
      <div className="flex flex-col gap-5 rounded-[22px] border border-pb-border bg-pb-surface p-5 sm:p-6">
        <p className={FIELD_LABEL_CLASSES}>Study Preferences</p>

        <label className="flex flex-col gap-1.5">
          <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>Default Session Length (Minutes)</span>
          <select
            value={values.sessionLengthMinutes}
            onChange={(event) => onChange({ ...values, sessionLengthMinutes: event.target.value })}
            className={FIELD_INPUT_CLASSES}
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
                className={`h-11 rounded-full border px-3 text-[12px] font-semibold transition-colors duration-200 ${
                  values.studyMode === mode.id
                    ? 'border-pb-ink bg-pb-ink text-pb-surface'
                    : 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink hover:bg-pb-surface-2'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="flex flex-col gap-1.5">
          <span className={`${FIELD_LABEL_CLASSES} pl-3.5`}>Target TOPCIT Score</span>
          <input
            type="number"
            min="0"
            max="1000"
            value={values.targetTopcitScore}
            onChange={(event) => onChange({ ...values, targetTopcitScore: event.target.value })}
            className={FIELD_INPUT_CLASSES}
          />
          <span className="pl-3.5 text-[12px] text-pb-muted">Scale: 0 – 1000 points</span>
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSave}
          disabled={!onSave}
          title={!onSave ? "Preference updates aren't supported yet" : undefined}
          className="h-11 rounded-full bg-pb-ink px-5 text-[13px] font-bold text-pb-surface transition-colors duration-200 hover:bg-pb-ink-hover disabled:cursor-not-allowed"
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
    <div className="flex flex-col items-center gap-1 rounded-[22px] border border-dashed border-pb-border-strong bg-pb-surface px-6 py-12 text-center">
      <p className="text-[13px] font-semibold text-pb-ink">Coming soon</p>
      <p className="text-[12px] text-pb-muted">{message}</p>
    </div>
  );
}
