'use client';

import type { StudyPlanPreferences } from '@topsprep/types';
import { ClockIcon, PbButton, PencilIcon } from '@topsprep/ui';
import { useState } from 'react';
import { updateStudyPlan } from '../../../lib/study-plan-api';

export interface MyPlanCardProps {
  preferences: StudyPlanPreferences;
  /** Called after a successful save so the caller can refetch/update the overview it owns. */
  onSaved: () => void;
}

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const DAY_FULL_LABELS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;
const SESSION_LENGTH_OPTIONS_MINUTES = [15, 30, 45, 60] as const;

/** Snaps to the closest selectable preset. Guards the edit form against ever holding a value that
 *  isn't one of the four `SESSION_LENGTH_OPTIONS_MINUTES` buttons — the only way `draftLength`
 *  could otherwise land outside that set is stale/pre-migration data, but Save always sends a
 *  value straight from one of those buttons, so this keeps "Save plan" valid even then instead of
 *  failing the `IsIn` check server-side. */
function nearestSessionLength(minutes: number): (typeof SESSION_LENGTH_OPTIONS_MINUTES)[number] {
  return SESSION_LENGTH_OPTIONS_MINUTES.reduce((closest, option) =>
    Math.abs(option - minutes) < Math.abs(closest - minutes) ? option : closest,
  );
}

function formatMinutes(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} m`;
}

/** Matches the prototype's "Per week" stat icon exactly (a calendar with a checkmark). */
function CalendarCheckIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3.5" y="5" width="17" height="15" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4" />
    </svg>
  );
}

/** Matches the prototype's "Weekly target" stat icon exactly (concentric circles). */
function TargetIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" />
    </svg>
  );
}

/** Matches the prototype's "Missed-session handling" stat icon exactly (a refresh/cycle glyph). */
function CycleIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M20 11a8 8 0 0 0-14-4M4 4v4h4M4 13a8 8 0 0 0 14 4M20 20v-4h-4" />
    </svg>
  );
}

function Stat({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-pb-muted">{icon}</span>
      <span className="mt-1 text-[20px] font-bold tracking-[-0.01em] text-pb-ink">{value}</span>
      <span className="text-[12px] text-pb-muted">{label}</span>
    </div>
  );
}

/**
 * @description The Study Plan page's "My plan" card (Standards: My plan, v4.1), sitting to the
 * right of the day's sessions in place of the old "This week's focus" bar. Shows the student's
 * current plan (per-week/per-session/weekly-target stats, a fixed "Flexible" missed-session-
 * handling label, and a 7-day schedule strip), with an "Edit plan" flow to change study days,
 * session length, and the exam date — all three save together via `PATCH
 * /student/profile/study-plan`. `studyDays`/`sessionLengthMinutes` are pure scheduling
 * preferences; they don't yet feed back into the roadmap's own lesson-queueing algorithm.
 * @param props - The current saved preferences and a callback to refetch after a successful save.
 */
export function MyPlanCard({ preferences, onSaved }: MyPlanCardProps): React.JSX.Element {
  const [editing, setEditing] = useState(false);
  const [draftDays, setDraftDays] = useState(preferences.studyDays);
  const [draftLength, setDraftLength] = useState(
    nearestSessionLength(preferences.sessionLengthMinutes),
  );
  const [draftExamDate, setDraftExamDate] = useState(preferences.targetExamDate ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const studyDayCount = preferences.studyDays.filter(Boolean).length;
  const weeklyTargetMinutes = studyDayCount * preferences.sessionLengthMinutes;
  const draftDayCount = draftDays.filter(Boolean).length;

  function openEdit(): void {
    setDraftDays(preferences.studyDays);
    setDraftLength(nearestSessionLength(preferences.sessionLengthMinutes));
    setDraftExamDate(preferences.targetExamDate ?? '');
    setError(null);
    setEditing(true);
  }

  function toggleDay(index: number): void {
    setDraftDays((days) => {
      const isOn = days[index];
      const onCount = days.filter(Boolean).length;
      // Guard: can't turn off the last remaining study day (prototype's own `mpDays` rule).
      if (isOn && onCount <= 1) return days;
      return days.map((day, i) => (i === index ? !day : day));
    });
  }

  async function handleSave(): Promise<void> {
    setSaving(true);
    setError(null);
    try {
      await updateStudyPlan({
        studyDays: draftDays,
        sessionLengthMinutes: draftLength,
        targetExamDate: draftExamDate === '' ? null : draftExamDate,
      });
      setEditing(false);
      setJustSaved(true);
      onSaved();
      setTimeout(() => setJustSaved(false), 3000);
    } catch {
      setError("Couldn't save your plan. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      id="p-my"
      className="flex min-w-0 flex-1 flex-col gap-5 rounded-[22px] border border-pb-border bg-pb-surface p-6"
      style={{ flexBasis: 300 }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-bold text-pb-ink">My plan</h2>
        <div className="flex items-center gap-2.5">
          {justSaved ? (
            <span className="text-[12px] font-bold text-pb-green-700">Plan updated ✓</span>
          ) : null}
          {editing ? null : (
            <PbButton
              variant="secondary"
              size="sm"
              iconLeft={<PencilIcon className="size-3.5" />}
              onClick={openEdit}
            >
              Edit plan
            </PbButton>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-5">
        <Stat
          icon={<CalendarCheckIcon className="size-[18px]" />}
          value={`${studyDayCount} day${studyDayCount === 1 ? '' : 's'}`}
          label="Per week"
        />
        <Stat
          icon={<ClockIcon className="size-[18px]" />}
          value={`${preferences.sessionLengthMinutes} min`}
          label="Per session"
        />
        <Stat
          icon={<TargetIcon className="size-[18px]" />}
          value={formatMinutes(weeklyTargetMinutes)}
          label="Weekly target"
        />
        <Stat
          icon={<CycleIcon className="size-[18px]" />}
          value="Flexible"
          label="Missed-session handling"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-pb-border pt-4">
        <h3 className="text-[14px] font-bold text-pb-ink">Your schedule</h3>
        <div className="grid grid-cols-7 gap-1">
          {preferences.studyDays.map((isOn, index) => (
            <div key={DAY_FULL_LABELS[index]} className="flex flex-col items-center gap-1">
              <span
                title={DAY_FULL_LABELS[index]}
                className={`flex size-[34px] items-center justify-center rounded-full text-[13px] font-semibold ${
                  isOn ? 'bg-pb-green-100 text-pb-green-700' : 'text-pb-ink'
                }`}
              >
                {DAY_LABELS[index]}
              </span>
              <span className={`text-[11px] ${isOn ? 'text-pb-green-700' : 'text-pb-faint'}`}>
                {isOn ? '✓' : '–'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {editing ? (
        <div className="flex flex-col gap-5 border-t border-pb-border pt-4">
          <div className="flex min-w-0 flex-col gap-2.5">
            <span className="text-[12px] font-semibold text-pb-ink">Study days</span>
            <div className="flex flex-wrap gap-1.5">
              {draftDays.map((isOn, index) => (
                <button
                  key={DAY_FULL_LABELS[index]}
                  type="button"
                  aria-pressed={isOn}
                  title={DAY_FULL_LABELS[index]}
                  aria-label={DAY_FULL_LABELS[index]}
                  onClick={() => toggleDay(index)}
                  className={`flex size-11 items-center justify-center rounded-full border-[1.5px] text-[13px] font-semibold transition-colors duration-200 ${
                    isOn
                      ? 'border-pb-ink bg-pb-green-100 text-pb-ink'
                      : 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink'
                  }`}
                >
                  {DAY_LABELS[index]}
                </button>
              ))}
            </div>
            <span className="text-[12px] text-pb-muted">
              {draftDayCount} day{draftDayCount === 1 ? '' : 's'} · {draftDayCount * draftLength}{' '}
              min/week
            </span>
          </div>

          <div className="flex min-w-0 flex-col gap-2.5">
            <span className="text-[12px] font-semibold text-pb-ink">Session length</span>
            <div role="group" aria-label="Session length" className="flex flex-wrap gap-1.5">
              {SESSION_LENGTH_OPTIONS_MINUTES.map((length) => (
                <button
                  key={length}
                  type="button"
                  aria-pressed={draftLength === length}
                  onClick={() => setDraftLength(length)}
                  className={`flex h-11 items-center rounded-full border-[1.5px] px-4 text-[13px] font-semibold transition-colors duration-200 ${
                    draftLength === length
                      ? 'border-pb-ink bg-pb-green-100 text-pb-ink'
                      : 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink'
                  }`}
                >
                  {length} min
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-2.5">
            <label htmlFor="mp-exam-date" className="text-[12px] font-semibold text-pb-ink">
              Exam date
            </label>
            <input
              id="mp-exam-date"
              type="date"
              value={draftExamDate}
              onChange={(event) => setDraftExamDate(event.target.value)}
              className="h-11 max-w-[220px] rounded-full border-[1.5px] border-pb-border-strong bg-pb-surface px-4 text-[13px] text-pb-ink"
            />
          </div>

          {error ? (
            <p role="alert" className="text-[12px] font-semibold text-pb-red-700">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2.5">
            <PbButton variant="secondary" onClick={() => setEditing(false)} disabled={saving}>
              Cancel
            </PbButton>
            <PbButton variant="primary" onClick={() => void handleSave()} busy={saving}>
              Save plan
            </PbButton>
          </div>
        </div>
      ) : null}
    </section>
  );
}
