import { ExamDateChoices, isExamDateChoiceComplete } from '../ExamDateChoices';
import { OnboardingContinueButton } from '../OnboardingContinueButton';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';

export {
  CUSTOM_EXAM_DATE_COPY,
  CUSTOM_EXAM_DATE_ID,
  UNDECIDED_EXAM_DATE_COPY,
  UNDECIDED_EXAM_DATE_ID,
} from '../ExamDateChoices';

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
  /** `YYYY-MM-DD` for "Pick another date", or `null` before one is entered. */
  customDate: string | null;
  onCustomDateChange: (isoDate: string | null) => void;
  onContinue: () => void;
}

/**
 * @description Onboarding step 1 (prototype `obIs1`): pick an upcoming official TOPCIT exam date,
 * a custom date, or "Not sure yet", to seed study-pace planning. Purely presentational and
 * controlled — selection state lives in the parent wizard.
 * @param props - Exam date options, current selection and custom date, and event callbacks.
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
  customDate,
  onCustomDateChange,
  onContinue,
}: ExamDateStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-9">
      <div className="flex flex-col gap-7">
        <OnboardingStepHeader heading={heading} subheading={subheading} />

        <ExamDateChoices
          options={options}
          selectedId={selectedId}
          onSelect={onSelect}
          customDate={customDate}
          onCustomDateChange={onCustomDateChange}
          idPrefix="onboarding"
        />
      </div>

      <OnboardingContinueButton
        disabled={!isExamDateChoiceComplete(selectedId, customDate)}
        onClick={onContinue}
      />
    </div>
  );
}
