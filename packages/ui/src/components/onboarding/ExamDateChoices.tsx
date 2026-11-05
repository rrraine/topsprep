'use client';

import {
  formatExamDate,
  isValidCustomExamDate,
  latestCustomExamIsoDate,
  todayIsoDate,
  upcomingExamDates,
} from '../../lib/exam-date';
import { PbInput } from '../pebble/PbInput';
import { OnboardingOptionCard, OnboardingOptionTile } from './OnboardingOptionCard';
import type { ExamDateOption } from './steps/ExamDateStep';

export const UNDECIDED_EXAM_DATE_ID = 'undecided';

/** The "Pick another date" choice — the date itself lives in a separate `customDate` value. */
export const CUSTOM_EXAM_DATE_ID = 'custom';

/** The "haven't picked a date" option's copy (prototype `OB_DATES` last entry), shared with the
 * Account → Study Goal tab so both read the same. */
export const UNDECIDED_EXAM_DATE_COPY = {
  title: 'Not sure yet',
  description: "We'll use a flexible plan",
} as const;

export const CUSTOM_EXAM_DATE_COPY = {
  title: 'Pick another date',
  description: 'Choose your own exam date',
} as const;

/** True when the choice is complete enough to save: an official date, "Not sure yet", or
 * "Pick another date" with a valid date entered. */
export function isExamDateChoiceComplete(
  selectedId: string | null,
  customDate: string | null,
): boolean {
  if (selectedId === null) return false;
  if (selectedId === CUSTOM_EXAM_DATE_ID) return isValidCustomExamDate(customDate);
  return true;
}

/** The `targetExamDate` a choice saves as: the official option's date, the custom date, or
 * `null` for "Not sure yet" (and for anything incomplete). */
export function resolveExamDateChoice(
  options: readonly ExamDateOption[],
  selectedId: string | null,
  customDate: string | null,
): string | null {
  if (selectedId === CUSTOM_EXAM_DATE_ID) {
    return isValidCustomExamDate(customDate) ? customDate : null;
  }
  return options.find((option) => option.id === selectedId)?.isoDate ?? null;
}

export interface ExamDateChoicesProps {
  /** Official dates; ones that have already passed are hidden. */
  options: readonly ExamDateOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** `YYYY-MM-DD` for "Pick another date", or `null` before one is entered. */
  customDate: string | null;
  onCustomDateChange: (isoDate: string | null) => void;
  /** Prefix for the date input's id, so two lists on one page don't clash. */
  idPrefix?: string;
}

/**
 * @description The exam-date choice list: each upcoming official date, "Pick another date" (which
 * opens a date field once chosen), and "Not sure yet". Controlled — the parent owns the selection
 * and the custom date.
 * @param props - Official options, current selection and custom date, and change callbacks.
 */
export function ExamDateChoices({
  options,
  selectedId,
  onSelect,
  customDate,
  onCustomDateChange,
  idPrefix = 'exam',
}: ExamDateChoicesProps): React.JSX.Element {
  const customSelected = selectedId === CUSTOM_EXAM_DATE_ID;
  const customValid = isValidCustomExamDate(customDate);
  const customParts = customValid ? formatExamDate(customDate) : null;
  const inputId = `${idPrefix}-custom-date`;

  return (
    <div className="flex flex-col gap-2.5">
      {upcomingExamDates(options).map((option) => (
        <OnboardingOptionCard
          key={option.id}
          selected={selectedId === option.id}
          onClick={() => onSelect(option.id)}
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
        selected={customSelected}
        onClick={() => onSelect(CUSTOM_EXAM_DATE_ID)}
        title={CUSTOM_EXAM_DATE_COPY.title}
        description={customParts ? customParts.label : CUSTOM_EXAM_DATE_COPY.description}
        leading={
          <OnboardingOptionTile
            eyebrow={customParts ? customParts.month : 'DATE'}
            value={customParts ? customParts.day : '+'}
          />
        }
      />

      {customSelected ? (
        <div className="rounded-2xl border border-pb-border bg-pb-surface-2 px-4 py-3.5">
          <PbInput
            id={inputId}
            type="date"
            label="Your exam date"
            value={customDate ?? ''}
            min={todayIsoDate()}
            max={latestCustomExamIsoDate()}
            onChange={(event) => onCustomDateChange(event.target.value || null)}
            error={
              customDate && !customValid
                ? 'Pick a date from today onward, within the next 5 years.'
                : undefined
            }
          />
        </div>
      ) : null}

      <OnboardingOptionCard
        selected={selectedId === UNDECIDED_EXAM_DATE_ID}
        onClick={() => onSelect(UNDECIDED_EXAM_DATE_ID)}
        title={UNDECIDED_EXAM_DATE_COPY.title}
        description={UNDECIDED_EXAM_DATE_COPY.description}
        leading={<OnboardingOptionTile eyebrow="TBD" value="?" />}
      />
    </div>
  );
}
