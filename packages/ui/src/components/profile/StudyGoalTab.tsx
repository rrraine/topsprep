'use client';

import { useState } from 'react';
import {
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
} from '../../constants/onboarding.constant';
import { CalendarIcon } from '../icons/CalendarIcon';
import { CheckIcon } from '../icons/CheckIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { OnboardingOptionCard, OnboardingOptionTile } from '../onboarding/OnboardingOptionCard';
import { UNDECIDED_EXAM_DATE_COPY, UNDECIDED_EXAM_DATE_ID } from '../onboarding/steps/ExamDateStep';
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
 * (all five levels always listed, prototype `accLevels`: the chosen one outlined with an ink tile
 * and check, the rest dimmed until Edit makes them pickable) — each with its own lock cycle, but both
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
            <PbButton
              variant="secondary"
              size="sm"
              iconLeft={<PencilIcon className="size-3.5" />}
              onClick={() => setEditingDate(true)}
            >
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
                description={option.sublabel}
                chip={{
                  label: option.status,
                  tone: option.status === 'Registration Open' ? 'success' : 'neutral',
                }}
                leading={<OnboardingOptionTile eyebrow={option.month} value={option.day} />}
              />
            ))}
            <OnboardingOptionCard
              selected={draftDateId === UNDECIDED_EXAM_DATE_ID}
              onClick={() => setDraftDateId(UNDECIDED_EXAM_DATE_ID)}
              title={UNDECIDED_EXAM_DATE_COPY.title}
              description={UNDECIDED_EXAM_DATE_COPY.description}
              leading={<OnboardingOptionTile eyebrow="TBD" value="?" />}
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
                  ? UNDECIDED_EXAM_DATE_COPY.title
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
            <PbButton
              variant="secondary"
              size="sm"
              iconLeft={<PencilIcon className="size-3.5" />}
              onClick={() => setEditingLevel(true)}
            >
              Edit
            </PbButton>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {DEFAULT_GOAL_LEVEL_OPTIONS.map((option) => {
            const chosen = (editingLevel ? draftLevelId : value.goalLevelId) === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={chosen}
                tabIndex={editingLevel ? 0 : -1}
                onClick={editingLevel ? () => setDraftLevelId(option.id) : undefined}
                className={`grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-pb-surface py-2 pr-3.5 pl-2 text-left text-pb-ink transition-[border-color,opacity] duration-150 ${
                  chosen ? 'border-pb-ink' : 'border-pb-border'
                } ${
                  editingLevel
                    ? 'cursor-pointer hover:border-pb-ink'
                    : `cursor-default ${chosen ? '' : 'opacity-50'}`
                }`}
              >
                <span
                  className={`flex size-10 items-center justify-center rounded-xl text-[15px] font-bold ${
                    chosen ? 'bg-pb-ink text-pb-surface' : 'bg-pb-surface-3 text-pb-ink'
                  }`}
                >
                  {option.level}
                </span>
                <span className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="text-[13px] font-bold">{option.name}</span>
                  <span className="text-[12px] text-pb-muted">{option.pointsRange}</span>
                  {option.tag ? (
                    <span className="rounded-full bg-pb-green-100 px-2 py-0.5 text-[10px] font-bold text-pb-green-700">
                      {option.tag}
                    </span>
                  ) : null}
                </span>
                <span
                  className={`flex size-5 items-center justify-center rounded-full border-[1.5px] ${
                    chosen
                      ? 'border-pb-green-700 bg-pb-green-700 text-pb-surface'
                      : 'border-pb-border-strong bg-pb-surface'
                  }`}
                >
                  {chosen ? <CheckIcon className="size-2.5" /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
