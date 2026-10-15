import { CalendarIcon } from '../../icons/CalendarIcon';
import { InfoIcon } from '../../icons/InfoIcon';
import { OnboardingContinueButton } from '../OnboardingContinueButton';
import { OnboardingOptionCard } from '../OnboardingOptionCard';
import { OnboardingStepHeader } from '../OnboardingStepHeader';

export interface ExamDateOption {
  id: string;
  month: string;
  day: string;
  label: string;
  sublabel: string;
  status: 'Registration Open' | 'Upcoming' | 'Tentative';
  /** `YYYY-MM-DD`, calendar date only — no sitting time is modeled. Feeds `User.targetExamDate`. */
  isoDate: string;
}

export interface ExamDateStepProps {
  heading?: string;
  subheading?: string;
  options: ExamDateOption[];
  undecidedLabel?: string;
  manualEntryLabel?: string;
  selectedId: string | null;
  manualExamDate: string;
  onSelect: (id: string) => void;
  onManualExamDateChange: (date: string) => void;
  onContinue: () => void;
}

export const UNDECIDED_EXAM_DATE_ID = 'undecided';
export const MANUAL_EXAM_DATE_ID = 'manual';

export function toLocalDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isUpcomingDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * @description Onboarding step 1: pick an upcoming TOPCIT exam date (or flag as undecided) to
 * seed study-pace planning. Purely presentational and controlled — selection state lives in the
 * parent wizard.
 * @param props - Exam date options, current selection, and event callbacks.
 */
export function ExamDateStep({
  heading = 'When are you taking TOPCIT?',
  subheading = "We'll use your exam date to help plan your study pace and roadmap.",
  options,
  undecidedLabel = "I haven't decided yet",
  manualEntryLabel = 'Enter an announced exam date',
  selectedId,
  manualExamDate,
  onSelect,
  onManualExamDateChange,
  onContinue,
}: ExamDateStepProps): React.JSX.Element {
  const minDate = toLocalDateInputValue(new Date());
  const hasValidManualDate = isUpcomingDate(manualExamDate) && manualExamDate >= minDate;

  return (
    <div className="flex flex-col">
      <OnboardingStepHeader
        icon={<CalendarIcon className="size-6" />}
        heading={heading}
        subheading={subheading}
      />

      <p className="mb-3 text-xs leading-relaxed text-[#6a7282]">
        Philippine TOPCIT dates are announced per test cycle. Only confirmed dates appear here; if
        your test is not listed, enter its date below.{' '}
        <a
          href="https://www.topcit.or.kr/newreceipt/evalList.do"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-navy underline underline-offset-2"
        >
          Check the official schedule
        </a>
        .
      </p>

      <div className="flex flex-col gap-3">
        {options.map((option) => {
          const selected = selectedId === option.id;
          return (
            <OnboardingOptionCard
              key={option.id}
              selected={selected}
              onClick={() => onSelect(option.id)}
              title={option.label}
              subtitleLines={[option.sublabel]}
              trailingStatus={{
                label: option.status,
                tone: option.status === 'Registration Open' ? 'success' : 'neutral',
              }}
              leading={
                <span
                  className={`flex size-11 shrink-0 flex-col items-center justify-center rounded-xl text-center transition-colors duration-150 ${
                    selected ? 'bg-gold text-white' : 'bg-[#f3f4f6] text-[#101828]'
                  }`}
                >
                  <span className="text-[9px] leading-none font-semibold tracking-wide uppercase opacity-80">
                    {option.month}
                  </span>
                  <span className="text-sm leading-tight font-bold">{option.day}</span>
                </span>
              }
            />
          );
        })}

        <OnboardingOptionCard
          selected={selectedId === UNDECIDED_EXAM_DATE_ID}
          onClick={() => onSelect(UNDECIDED_EXAM_DATE_ID)}
          title={undecidedLabel}
          subtitleLines={[]}
          leading={
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#f3f4f6] text-[#6a7282]">
              <InfoIcon className="size-5" />
            </span>
          }
        />

        <OnboardingOptionCard
          selected={selectedId === MANUAL_EXAM_DATE_ID}
          onClick={() => onSelect(MANUAL_EXAM_DATE_ID)}
          title={manualEntryLabel}
          subtitleLines={['Use the date shown in your official test announcement.']}
          leading={
            <span
              className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
                selectedId === MANUAL_EXAM_DATE_ID
                  ? 'bg-gold text-white'
                  : 'bg-[#f3f4f6] text-[#6a7282]'
              }`}
            >
              <CalendarIcon className="size-5" />
            </span>
          }
        />
      </div>

      {selectedId === MANUAL_EXAM_DATE_ID ? (
        <label className="flex flex-col gap-1.5 pt-4 pb-6">
          <span className="text-xs font-semibold text-[#101828]">TOPCIT exam date</span>
          <input
            type="date"
            value={manualExamDate}
            min={minDate}
            onChange={(event) => onManualExamDateChange(event.target.value)}
            className="h-11 rounded-xl border border-[#d1d5dc] bg-white px-3 text-sm text-[#101828] outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
          />
        </label>
      ) : (
        <div className="pt-4 pb-6" />
      )}

      <OnboardingContinueButton
        disabled={
          selectedId === null ||
          (selectedId === MANUAL_EXAM_DATE_ID && (!hasValidManualDate || manualExamDate < minDate))
        }
        onClick={onContinue}
      />
    </div>
  );
}
