import { OnboardingContinueButton } from '../OnboardingContinueButton';
import { OnboardingOptionCard } from '../OnboardingOptionCard';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';

export interface ExamDateOption {
  id: string;
  month: string;
  day: string;
  label: string;
  sublabel: string;
  /** Omitted for the "Undecided" entry — it carries no status chip
   * (`screenshots/03-onboarding-1-exam-date.jpg`, `Pebble v4.dc.html`'s `OB_DATES`). */
  status?: 'Registration Open' | 'Upcoming';
  /** `YYYY-MM-DD`, calendar date only — no sitting time is modeled. Feeds `User.targetExamDate`.
   * Empty for the "Undecided" entry, whose id (`UNDECIDED_EXAM_DATE_ID`) is checked before this
   * is ever read. */
  isoDate: string;
}

export interface ExamDateStepProps {
  heading?: React.ReactNode;
  subheading?: string;
  options: ExamDateOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onContinue: () => void;
}

export const UNDECIDED_EXAM_DATE_ID = 'undecided';

/**
 * @description Onboarding step 1: pick an upcoming TOPCIT exam date (or flag as undecided) to
 * seed study-pace planning. "Undecided" is just the last entry in `options`
 * (`DEFAULT_EXAM_DATE_OPTIONS`) rendered through the same card template as every other round —
 * matching `Pebble v4.dc.html`'s `OB_DATES` ("TBD"/"?" tile, "Not sure yet", no status chip) —
 * not a separately-styled card. Purely presentational and controlled — selection state lives in
 * the parent wizard.
 * @param props - Exam date options, current selection, and event callbacks.
 */
export function ExamDateStep({
  heading = (
    <>
      When are you taking <OnboardingHighlight>TOPCIT</OnboardingHighlight>?
    </>
  ),
  subheading = "We'll pace your study plan to fit the time you have.",
  options,
  selectedId,
  onSelect,
  onContinue,
}: ExamDateStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col">
      <OnboardingStepHeader heading={heading} subheading={subheading} />

      <div className="flex flex-col gap-3 pb-9">
        {options.map((option) => {
          const selected = selectedId === option.id;
          return (
            <OnboardingOptionCard
              key={option.id}
              selected={selected}
              onClick={() => onSelect(option.id)}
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
                <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border border-pb-border bg-pb-surface text-center">
                  <span className="text-[10px] leading-none font-semibold tracking-wide text-pb-green-700 uppercase">
                    {option.month}
                  </span>
                  <span className="mt-[3px] text-[17px] leading-none font-bold text-pb-ink">
                    {option.day}
                  </span>
                </span>
              }
            />
          );
        })}
      </div>

      <OnboardingContinueButton disabled={selectedId === null} onClick={onContinue} />
    </div>
  );
}
