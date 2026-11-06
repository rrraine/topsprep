'use client';

import { useState } from 'react';
import {
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
} from '../../constants/onboarding.constant';
import { formatExamDate } from '../../lib/exam-date';
import { CheckIcon } from '../icons/CheckIcon';
import { PencilIcon } from '../icons/PencilIcon';
import {
  CUSTOM_EXAM_DATE_ID,
  ExamDateChoices,
  isExamDateChoiceComplete,
  UNDECIDED_EXAM_DATE_COPY,
  UNDECIDED_EXAM_DATE_ID,
} from '../onboarding/ExamDateChoices';
import { OnboardingOptionTile } from '../onboarding/OnboardingOptionCard';
import { PbButton } from '../pebble/PbButton';

export interface StudyGoalTabValue {
  /** A `DEFAULT_EXAM_DATE_OPTIONS` id, `UNDECIDED_EXAM_DATE_ID`, `CUSTOM_EXAM_DATE_ID`, or `null`
   * (nothing picked yet). */
  examDateId: string | null;
  /** `YYYY-MM-DD` when `examDateId` is `CUSTOM_EXAM_DATE_ID`, otherwise `null`. */
  customDate: string | null;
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
  const [draftCustomDate, setDraftCustomDate] = useState(value.customDate);
  const [draftLevelId, setDraftLevelId] = useState(value.goalLevelId);

  const selectedDate = DEFAULT_EXAM_DATE_OPTIONS.find((option) => option.id === value.examDateId);
  const savedCustomParts =
    value.examDateId === CUSTOM_EXAM_DATE_ID && value.customDate
      ? formatExamDate(value.customDate)
      : null;
  const savedCustomDate = savedCustomParts?.label ?? null;
  const savedDateTitle =
    value.examDateId === UNDECIDED_EXAM_DATE_ID
      ? UNDECIDED_EXAM_DATE_COPY.title
      : (savedCustomDate ?? selectedDate?.label ?? 'Not set');
  const savedDateSubtitle = savedCustomDate ? 'Your own date' : selectedDate?.sublabel;
  const dateTileEyebrow =
    value.examDateId === UNDECIDED_EXAM_DATE_ID
      ? 'TBD'
      : (savedCustomParts?.month ?? selectedDate?.month ?? 'DATE');
  const dateTileValue =
    value.examDateId === UNDECIDED_EXAM_DATE_ID
      ? '?'
      : (savedCustomParts?.day ?? selectedDate?.day ?? '+');

  async function handleSaveDate(): Promise<void> {
    if (!isExamDateChoiceComplete(draftDateId, draftCustomDate)) return;
    setSavingDate(true);
    try {
      await onSave({
        examDateId: draftDateId,
        customDate: draftDateId === CUSTOM_EXAM_DATE_ID ? draftCustomDate : null,
        goalLevelId: value.goalLevelId,
      });
      setEditingDate(false);
    } finally {
      setSavingDate(false);
    }
  }

  async function handleSaveLevel(): Promise<void> {
    setSavingLevel(true);
    try {
      await onSave({
        examDateId: value.examDateId,
        customDate: value.customDate,
        goalLevelId: draftLevelId,
      });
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
                variant="danger"
                size="sm"
                onClick={() => {
                  setDraftDateId(value.examDateId);
                  setDraftCustomDate(value.customDate);
                  setEditingDate(false);
                }}
              >
                Cancel
              </PbButton>
              <PbButton
                variant="green"
                size="sm"
                busy={savingDate}
                disabled={!isExamDateChoiceComplete(draftDateId, draftCustomDate)}
                onClick={handleSaveDate}
              >
                {savingDate ? 'Saving…' : 'Save'}
              </PbButton>
            </div>
          ) : (
            <PbButton
              variant="primary"
              size="sm"
              iconLeft={<PencilIcon className="size-3.5" />}
              onClick={() => {
                // Start from what's saved now — `value` can arrive after this tab first mounts.
                setDraftDateId(value.examDateId);
                setDraftCustomDate(value.customDate);
                setEditingDate(true);
              }}
            >
              Edit
            </PbButton>
          )}
        </div>

        <div className="border-t border-pb-border-strong" />

        {editingDate ? (
          <ExamDateChoices
            options={DEFAULT_EXAM_DATE_OPTIONS}
            selectedId={draftDateId}
            onSelect={setDraftDateId}
            customDate={draftCustomDate}
            onCustomDateChange={setDraftCustomDate}
            idPrefix="study-goal"
          />
        ) : (
          <div className="flex items-center gap-3.5">
            <OnboardingOptionTile eyebrow={dateTileEyebrow} value={dateTileValue} />
            <div>
              <p className="text-[14px] font-bold text-pb-ink">{savedDateTitle}</p>
              {savedDateSubtitle ? (
                <p className="text-[12px] text-pb-muted">{savedDateSubtitle}</p>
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
                variant="danger"
                size="sm"
                onClick={() => {
                  setDraftLevelId(value.goalLevelId);
                  setEditingLevel(false);
                }}
              >
                Cancel
              </PbButton>
              <PbButton variant="green" size="sm" busy={savingLevel} onClick={handleSaveLevel}>
                {savingLevel ? 'Saving…' : 'Save'}
              </PbButton>
            </div>
          ) : (
            <PbButton
              variant="primary"
              size="sm"
              iconLeft={<PencilIcon className="size-3.5" />}
              onClick={() => setEditingLevel(true)}
            >
              Edit
            </PbButton>
          )}
        </div>

        <div className="border-t border-pb-border-strong" />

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
                className={`grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-pb-surface py-2 pr-3.5 pl-2 text-left text-pb-ink transition-[border-color,opacity] duration-150 ${
                  chosen ? 'border-pb-ink' : 'border-pb-border'
                } ${
                  editingLevel
                    ? 'cursor-pointer hover:border-pb-ink'
                    : `cursor-default ${chosen ? '' : 'opacity-50'}`
                }`}
              >
                <span
                  className={`flex size-12 items-center justify-center rounded-xl text-[17px] font-bold ${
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
