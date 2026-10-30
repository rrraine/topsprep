'use client';

import { useState } from 'react';
import {
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
} from '../../constants/onboarding.constant';
import { CalendarIcon } from '../icons/CalendarIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { OnboardingOptionCard } from '../onboarding/OnboardingOptionCard';
import { UNDECIDED_EXAM_DATE_ID } from '../onboarding/steps/ExamDateStep';
import { PbButton } from '../pebble/PbButton';

export interface StudyGoalTabValue {
  /** A `DEFAULT_EXAM_DATE_OPTIONS` id, `UNDECIDED_EXAM_DATE_ID`, or `null` (nothing picked yet). */
  examDateId: string | null;
  /** A `DEFAULT_GOAL_LEVEL_OPTIONS` id, or `null`. */
  goalLevelId: string | null;
}

export interface StudyGoalTabProps {
  value: StudyGoalTabValue;
  /** Fires once with the merged pair, whichever section was just saved — the backend's
   * `exam-goal` endpoint always sets both together. */
  onSave: (value: StudyGoalTabValue) => Promise<void>;
  errorMessage?: string | null;
}

/**
 * @description Study Goal tab (SCREEN_SPECS.md §S14): two independent locked→Edit cards — Exam
 * date (round/date/status cards, reusing onboarding's `OnboardingOptionCard`) and Target level
 * (the five level cards with "Common goal" on Level 3) — each with its own lock cycle, but both
 * saving through the same merged `onSave` since the backend sets exam date and goal level
 * together in one call.
 */
export function StudyGoalTab({
  value,
  onSave,
  errorMessage,
}: StudyGoalTabProps): React.JSX.Element {
  const [editingDate, setEditingDate] = useState(false);
  const [editingLevel, setEditingLevel] = useState(false);
  const [savingDate, setSavingDate] = useState(false);
  const [savingLevel, setSavingLevel] = useState(false);
  const [draftDateId, setDraftDateId] = useState(value.examDateId);
  const [draftLevelId, setDraftLevelId] = useState(value.goalLevelId);

  const selectedDate = DEFAULT_EXAM_DATE_OPTIONS.find((option) => option.id === value.examDateId);
  const selectedLevel = DEFAULT_GOAL_LEVEL_OPTIONS.find(
    (option) => option.id === value.goalLevelId,
  );

  async function handleSaveDate(): Promise<void> {
    setSavingDate(true);
    try {
      await onSave({ examDateId: draftDateId, goalLevelId: value.goalLevelId });
      setEditingDate(false);
    } finally {
      setSavingDate(false);
    }
  }

  async function handleSaveLevel(): Promise<void> {
    setSavingLevel(true);
    try {
      await onSave({ examDateId: value.examDateId, goalLevelId: draftLevelId });
      setEditingLevel(false);
    } finally {
      setSavingLevel(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {errorMessage ? <p className="text-[12px] text-pb-red-600">{errorMessage}</p> : null}

      <div className="flex flex-col gap-4 rounded-[20px] border border-pb-border bg-pb-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-pb-ink">Exam date</h2>
            <p className="text-[12px] text-pb-muted">Your study plan is paced to this date.</p>
          </div>
          {editingDate ? (
            <div className="flex items-center gap-2">
              <PbButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDraftDateId(value.examDateId);
                  setEditingDate(false);
                }}
              >
                Cancel
              </PbButton>
              <PbButton size="sm" busy={savingDate} onClick={handleSaveDate}>
                {savingDate ? 'Saving…' : 'Save'}
              </PbButton>
            </div>
          ) : (
            <PbButton variant="secondary" size="sm" onClick={() => setEditingDate(true)}>
              Edit
            </PbButton>
          )}
        </div>

        {editingDate ? (
          <div className="flex flex-col gap-2.5">
            {DEFAULT_EXAM_DATE_OPTIONS.map((option) => (
              <OnboardingOptionCard
                key={option.id}
                selected={draftDateId === option.id}
                onClick={() => setDraftDateId(option.id)}
                title={option.label}
                subtitleLines={[option.sublabel]}
                trailingStatus={
                  option.status
                    ? {
                        label: option.status,
                        tone: option.status === 'Registration Open' ? 'success' : 'neutral',
                      }
                    : undefined
                }
                leading={
                  <span
                    className={`flex size-11 shrink-0 flex-col items-center justify-center rounded-xl text-center transition-colors duration-150 ${
                      draftDateId === option.id
                        ? 'bg-pb-green-700 text-pb-surface'
                        : 'bg-pb-surface-3 text-pb-ink'
                    }`}
                  >
                    <span className="text-[9px] leading-none font-semibold tracking-wide uppercase opacity-80">
                      {option.month}
                    </span>
                    <span className="text-sm leading-tight font-bold">{option.day}</span>
                  </span>
                }
              />
            ))}
            <OnboardingOptionCard
              selected={draftDateId === UNDECIDED_EXAM_DATE_ID}
              onClick={() => setDraftDateId(UNDECIDED_EXAM_DATE_ID)}
              title="I haven't decided yet"
              subtitleLines={[]}
              leading={
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-pb-surface-3 text-pb-muted">
                  <InfoIcon className="size-5" />
                </span>
              }
            />
          </div>
        ) : (
          <div className="flex items-center gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-pb-surface-3 text-pb-ink">
              <CalendarIcon className="size-5" />
            </span>
            <div>
              <p className="text-[14px] font-bold text-pb-ink">
                {value.examDateId === UNDECIDED_EXAM_DATE_ID
                  ? "I haven't decided yet"
                  : (selectedDate?.label ?? 'Not set')}
              </p>
              {selectedDate ? (
                <p className="text-[12px] text-pb-muted">{selectedDate.sublabel}</p>
              ) : null}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4 rounded-[20px] border border-pb-border bg-pb-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-pb-ink">Target level</h2>
            <p className="text-[12px] text-pb-muted">The score you're aiming for.</p>
          </div>
          {editingLevel ? (
            <div className="flex items-center gap-2">
              <PbButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDraftLevelId(value.goalLevelId);
                  setEditingLevel(false);
                }}
              >
                Cancel
              </PbButton>
              <PbButton size="sm" busy={savingLevel} onClick={handleSaveLevel}>
                {savingLevel ? 'Saving…' : 'Save'}
              </PbButton>
            </div>
          ) : (
            <PbButton variant="secondary" size="sm" onClick={() => setEditingLevel(true)}>
              Edit
            </PbButton>
          )}
        </div>

        {editingLevel ? (
          <div className="flex flex-col gap-2.5">
            {DEFAULT_GOAL_LEVEL_OPTIONS.map((option) => (
              <OnboardingOptionCard
                key={option.id}
                selected={draftLevelId === option.id}
                onClick={() => setDraftLevelId(option.id)}
                title={option.name}
                trailingStatus={option.tag ? { label: option.tag, tone: 'success' } : undefined}
                subtitleLines={[option.pointsRange, option.description]}
                leading={
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-base font-bold transition-colors duration-150 ${
                      draftLevelId === option.id
                        ? 'bg-pb-green-700 text-pb-surface'
                        : 'bg-pb-surface-3 text-pb-ink'
                    }`}
                  >
                    {option.level}
                  </span>
                }
              />
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-pb-surface-3 text-[15px] font-bold text-pb-ink">
              {selectedLevel?.level ?? '—'}
            </span>
            <div>
              <p className="text-[14px] font-bold text-pb-ink">
                {selectedLevel?.name ?? 'Not set'}
              </p>
              {selectedLevel ? (
                <p className="text-[12px] text-pb-muted">{selectedLevel.pointsRange}</p>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
