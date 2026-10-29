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
  status: 'Registration Open' | 'Upcoming';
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
  onSelect: (id: string) => void;
  onManualEntryClick?: () => void;
  onContinue: () => void;
}

export const UNDECIDED_EXAM_DATE_ID = 'undecided';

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
  manualEntryLabel = "Can't find your exam? Enter exam date manually",
  selectedId,
  onSelect,
  onManualEntryClick,
  onContinue,
}: ExamDateStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col">
      <OnboardingStepHeader
        icon={<CalendarIcon className="size-6" />}
        heading={heading}
        subheading={subheading}
      />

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
                    selected ? 'bg-pb-green-700 text-pb-surface' : 'bg-pb-surface-3 text-pb-ink'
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
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-pb-surface-3 text-pb-muted">
              <InfoIcon className="size-5" />
            </span>
          }
        />
      </div>

      {onManualEntryClick ? (
        <button
          type="button"
          onClick={onManualEntryClick}
          className="pt-4 pb-6 text-center text-xs text-pb-muted underline decoration-pb-border-strong underline-offset-2 hover:text-pb-ink"
        >
          {manualEntryLabel}
        </button>
      ) : (
        <div className="pt-4 pb-6" />
      )}

      <OnboardingContinueButton disabled={selectedId === null} onClick={onContinue} />
    </div>
  );
}
