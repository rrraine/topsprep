'use client';

import { useState } from 'react';
import { PbButton } from '../pebble/PbButton';
import { PbChoiceChip } from '../pebble/PbChoice';
import { PbDialog } from '../pebble/PbDialog';
import { PbSelect } from '../pebble/PbSelect';
import { PbToggle } from '../pebble/PbToggle';

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MAX_REPORT_LENGTH = 1000;

/** Mirrors `apps/student/lib/mock-data/account.mock.ts`'s `StudentNotificationPreferences` —
 * this component is presentational and must not import from a specific app's `lib/`, so the
 * shape is declared here and the host page's data just has to satisfy it. */
export interface AccountSettingsTabPreferences {
  studyReminders: boolean;
  weeklyProgressReport: boolean;
  newQuestionSets: boolean;
  reminderTime: string;
  reminderDays: number[];
}

export interface AccountSettingsTabReportPayload {
  type: string;
  page: string;
  description: string;
}

export interface AccountSettingsTabProps {
  preferences: AccountSettingsTabPreferences;
  onPreferencesChange: (preferences: AccountSettingsTabPreferences) => void;
  dark: boolean;
  onToggleDark: (dark: boolean) => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  exportResult?: string | null;
  reportProblemTypes: Array<{ id: string; label: string }>;
  reportProblemPages: readonly string[];
  onSubmitProblemReport: (payload: AccountSettingsTabReportPayload) => Promise<void>;
  /** Shown in the Report-a-problem dialog's description (`screenshots/23-report-problem-
   * dialog.jpg`: "We'll reply to {email} if we need more details."). `null` renders the
   * description without an email, rather than a blank placeholder. */
  studentEmail: string | null;
}

/**
 * @description Settings tab (SCREEN_SPECS.md §S14): three notification switches, a reminder
 * time + day-pill row, a Dark mode switch (kept in sync with the profile menu's Night mode via
 * the shared `dark`/`onToggleDark` the host page already threads through `useTheme`), Export CSV/
 * PDF, and a "Report a problem" dialog (type pills, a page select with no "Browse", a counted
 * textarea, required-on-blur validation, and a busy "Send report" that the host resolves to a
 * success toast).
 */
export function AccountSettingsTab({
  preferences,
  onPreferencesChange,
  dark,
  onToggleDark,
  onExportCsv,
  onExportPdf,
  exportResult,
  reportProblemTypes,
  reportProblemPages,
  onSubmitProblemReport,
  studentEmail,
}: AccountSettingsTabProps): React.JSX.Element {
  const [reportOpen, setReportOpen] = useState(false);
  const [reportType, setReportType] = useState<string>(reportProblemTypes[0]?.id ?? 'bug');
  const [reportPage, setReportPage] = useState(reportProblemPages[0] ?? 'Dashboard');
  const [description, setDescription] = useState('');
  const [descriptionTouched, setDescriptionTouched] = useState(false);
  const [sending, setSending] = useState(false);

  const descriptionError =
    descriptionTouched && description.trim().length === 0 ? 'Tell us what happened.' : null;

  function toggleDay(day: number): void {
    const next = preferences.reminderDays.includes(day)
      ? preferences.reminderDays.filter((candidate) => candidate !== day)
      : [...preferences.reminderDays, day];
    onPreferencesChange({ ...preferences, reminderDays: next });
  }

  function resetReportForm(): void {
    setReportType(reportProblemTypes[0]?.id ?? 'bug');
    setReportPage(reportProblemPages[0] ?? 'Dashboard');
    setDescription('');
    setDescriptionTouched(false);
  }

  async function handleSendReport(): Promise<void> {
    setDescriptionTouched(true);
    if (description.trim().length === 0) return;
    setSending(true);
    try {
      await onSubmitProblemReport({ type: reportType, page: reportPage, description });
      setReportOpen(false);
      resetReportForm();
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 rounded-[20px] border border-pb-border bg-pb-surface p-6">
        <div>
          <h2 className="text-[15px] font-bold text-pb-ink">Notifications</h2>
          <p className="text-[12px] text-pb-muted">Choose what Pebble tells you about.</p>
        </div>

        <div className="border-t border-pb-border-strong" />

        {[
          {
            key: 'studyReminders' as const,
            title: 'Study reminders',
            body: 'A daily nudge when it is time to study',
          },
          {
            key: 'weeklyProgressReport' as const,
            title: 'Weekly progress report',
            body: 'Email summary every Sunday',
          },
          {
            key: 'newQuestionSets' as const,
            title: 'New question sets',
            body: 'When new questions are added for your weak areas',
          },
        ].map((row) => (
          <div key={row.key} className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold text-pb-ink">{row.title}</p>
              <p className="text-[12px] text-pb-muted">{row.body}</p>
            </div>
            <PbToggle
              checked={preferences[row.key]}
              onChange={(checked) => onPreferencesChange({ ...preferences, [row.key]: checked })}
              aria-label={row.title}
            />
          </div>
        ))}

        <div className="border-t border-pb-border-strong pt-4">
          <p className="text-[13px] font-semibold text-pb-ink">Reminders</p>
          <p className="text-[12px] text-pb-muted">A nudge at the time you usually study.</p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <input
              type="time"
              value={preferences.reminderTime}
              onChange={(event) =>
                onPreferencesChange({ ...preferences, reminderTime: event.target.value })
              }
              // Chrome only opens the native time picker when the tiny clock icon itself is
              // clicked; `showPicker()` (supported since Chrome 121) makes the whole pill act as
              // the trigger instead, matching every other button-shaped control on this page.
              onClick={(event) => event.currentTarget.showPicker?.()}
              className="h-11 cursor-pointer rounded-full border border-pb-border bg-pb-surface px-4 text-[13px] text-pb-ink focus:border-pb-ink focus:outline-none"
            />
            <div className="flex gap-1.5">
              {DAY_LABELS.map((label, index) => (
                <PbChoiceChip
                  key={index}
                  selected={preferences.reminderDays.includes(index)}
                  onClick={() => toggleDay(index)}
                  className="size-10! shrink-0 justify-center px-0!"
                >
                  {label}
                </PbChoiceChip>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-pb-border-strong pt-4">
          <div>
            <p className="text-[13px] font-semibold text-pb-ink">Dark mode</p>
            <p className="text-[12px] text-pb-muted">Easier on the eyes for late-night review.</p>
          </div>
          <PbToggle checked={dark} onChange={onToggleDark} aria-label="Dark mode" />
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-[20px] border border-pb-border bg-pb-surface p-6">
        <div>
          <h2 className="text-[15px] font-bold text-pb-ink">Export data</h2>
          <p className="text-[12px] text-pb-muted">
            Download your scores, sessions and study plan.
          </p>
        </div>
        <div className="border-t border-pb-border-strong" />
        <div className="flex flex-wrap items-center gap-3">
          <PbButton variant="secondary" onClick={onExportCsv}>
            Export as CSV
          </PbButton>
          <PbButton variant="secondary" onClick={onExportPdf}>
            Export as PDF
          </PbButton>
        </div>
        {exportResult ? <p className="text-[12px] text-pb-muted">{exportResult}</p> : null}
      </div>

      <div className="flex flex-col gap-3 rounded-[20px] border border-pb-border bg-pb-surface p-6">
        <div>
          <h2 className="text-[15px] font-bold text-pb-ink">Report a problem</h2>
          <p className="text-[12px] text-pb-muted">
            Found a bug or a wrong answer? Tell us and we&apos;ll look into it.
          </p>
        </div>
        <div className="border-t border-pb-border-strong" />
        <div>
          <PbButton variant="secondary" onClick={() => setReportOpen(true)}>
            Report a bug
          </PbButton>
        </div>
      </div>

      <PbDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report a problem"
        description={
          studentEmail
            ? `We'll reply to ${studentEmail} if we need more details.`
            : "We'll reply if we need more details."
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <p className="mb-2 text-[12px] font-semibold text-pb-ink">Type of issue</p>
            <div className="flex flex-wrap gap-2">
              {reportProblemTypes.map((type) => (
                <PbChoiceChip
                  key={type.id}
                  selected={reportType === type.id}
                  onClick={() => setReportType(type.id)}
                >
                  {type.label}
                </PbChoiceChip>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[12px] font-semibold text-pb-ink">Where did it happen?</p>
            <PbSelect
              value={reportPage}
              onChange={setReportPage}
              options={reportProblemPages.map((page) => ({ value: page, label: page }))}
              aria-label="Where did it happen?"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="report-description" className="text-[12px] font-semibold text-pb-ink">
                What went wrong?
              </label>
              <span className="text-[11px] text-pb-muted">
                {description.length} / {MAX_REPORT_LENGTH}
              </span>
            </div>
            <textarea
              id="report-description"
              value={description}
              maxLength={MAX_REPORT_LENGTH}
              onChange={(event) => setDescription(event.target.value)}
              onBlur={() => setDescriptionTouched(true)}
              placeholder="What did you do, what did you expect, and what happened instead?"
              aria-invalid={descriptionError ? true : undefined}
              className={`h-28 w-full resize-none rounded-2xl border bg-pb-surface px-4 py-3 text-[13px] text-pb-ink placeholder:text-pb-faint focus:outline-none ${
                descriptionError ? 'border-pb-red-600' : 'border-pb-border focus:border-pb-ink'
              }`}
            />
            {descriptionError ? (
              <p role="alert" className="mt-1.5 text-[12px] text-pb-red-600">
                {descriptionError}
              </p>
            ) : null}
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <PbButton variant="secondary" onClick={() => setReportOpen(false)}>
              Cancel
            </PbButton>
            <PbButton busy={sending} onClick={handleSendReport}>
              {sending ? 'Sending…' : 'Send report'}
            </PbButton>
          </div>
        </div>
      </PbDialog>
    </div>
  );
}
