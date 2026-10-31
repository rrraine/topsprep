import { OnboardingContinueButton } from '../OnboardingContinueButton';
import { OnboardingOptionCard, OnboardingOptionTile } from '../OnboardingOptionCard';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';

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
  heading?: React.ReactNode;
  subheading?: string;
  options: ExamDateOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onContinue: () => void;
}

export const UNDECIDED_EXAM_DATE_ID = 'undecided';

/** The "haven't picked a date" option's copy (prototype `OB_DATES` last entry), shared with the
 * Account → Study Goal tab so both read the same. */
export const UNDECIDED_EXAM_DATE_COPY = {
  title: 'Not sure yet',
  description: "We'll use a flexible plan",
} as const;

/**
 * @description Onboarding step 1 (prototype `obIs1`): pick an upcoming TOPCIT exam date, or
 * "Not sure yet", to seed study-pace planning. Purely presentational and controlled — selection
 * state lives in the parent wizard.
 * @param props - Exam date options, current selection, and event callbacks.
 */
export function ExamDateStep({
  heading = (
    <>
      When are you taking <OnboardingHighlight>TOPCIT</OnboardingHighlight>?
    </>
  ),
  subheading = 'We’ll pace your study plan to fit the time you have.',
  options,
  selectedId,
  onSelect,
  onContinue,
}: ExamDateStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-9">
      <div className="flex flex-col gap-7">
        <OnboardingStepHeader heading={heading} subheading={subheading} />

        <div className="flex flex-col gap-2.5">
          {options.map((option) => (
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
            selected={selectedId === UNDECIDED_EXAM_DATE_ID}
            onClick={() => onSelect(UNDECIDED_EXAM_DATE_ID)}
            title={UNDECIDED_EXAM_DATE_COPY.title}
            description={UNDECIDED_EXAM_DATE_COPY.description}
            leading={<OnboardingOptionTile eyebrow="TBD" value="?" />}
          />
        </div>
      </div>

      <OnboardingContinueButton disabled={selectedId === null} onClick={onContinue} />
    </div>
  );
}
