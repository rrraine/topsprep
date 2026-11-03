import { PH_REGIONS, SCHOOL_NAME_MAX_LENGTH, type SchoolSuggestion } from '@topsprep/types';
import { PbSchoolSuggestInput } from '../../pebble/PbSchoolSuggestInput';
import { PbSelect } from '../../pebble/PbSelect';
import { OnboardingContinueButton } from '../OnboardingContinueButton';
import { OnboardingHighlight, OnboardingStepHeader } from '../OnboardingStepHeader';

export interface SchoolRegionStepProps {
  heading?: React.ReactNode;
  subheading?: string;
  school: string;
  onSchoolChange: (school: string) => void;
  /** Fires when a suggestion is picked (Tab/Enter/click) — `onSchoolChange` also fires first with
   *  the matching name, so the two stay in sync for the host's `schoolId` bookkeeping. */
  onSchoolSelect: (option: SchoolSuggestion) => void;
  /** `GET /student/schools/suggest` (or equivalent), debounced internally by the input. */
  onSchoolQuery: (query: string) => Promise<SchoolSuggestion[]>;
  /** A `PH_REGIONS` code, or blank. */
  region: string;
  onRegionChange: (region: string) => void;
  onContinue: () => void;
  /** Moves on without saving either field. */
  onSkip: () => void;
}

const REGION_OPTIONS = [
  { value: '', label: 'Select your region' },
  ...PH_REGIONS.map((region) => ({ value: region.code, label: region.label })),
];

/**
 * @description Onboarding step 3: the student's school and region, both optional, for the
 * Dashboard Benchmark tab's "My school"/"My region" groups. Continue is always enabled — blank
 * fields are simply not saved — and "Skip for now" moves on the same way. Both can be set later in
 * Account › Profile. Purely presentational and controlled by the parent wizard.
 * @param props - Heading copy, the two field values with their change handlers, and the exits.
 */
export function SchoolRegionStep({
  heading = (
    <>
      Where do you <OnboardingHighlight>study</OnboardingHighlight>?
    </>
  ),
  subheading = 'Optional — lets you compare your Mock Exam score with students at your school and in your region. You can change this any time.',
  school,
  onSchoolChange,
  onSchoolSelect,
  onSchoolQuery,
  region,
  onRegionChange,
  onContinue,
  onSkip,
}: SchoolRegionStepProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-9">
      <div className="flex flex-col gap-7">
        <OnboardingStepHeader heading={heading} subheading={subheading} />

        <div className="flex flex-col gap-4">
          <PbSchoolSuggestInput
            label="School"
            placeholder="e.g. Cebu Institute of Technology – University"
            maxLength={SCHOOL_NAME_MAX_LENGTH}
            value={school}
            onChange={onSchoolChange}
            onSelect={onSchoolSelect}
            onQuery={onSchoolQuery}
          />
          <div>
            <span className="mb-1.5 block pl-3.5 text-[12px] font-semibold text-pb-ink">
              Region
            </span>
            <PbSelect
              aria-label="Region"
              value={region}
              onChange={onRegionChange}
              options={REGION_OPTIONS}
              className="w-full"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <OnboardingContinueButton disabled={false} onClick={onContinue} />
        <button
          type="button"
          onClick={onSkip}
          className="self-center p-1.5 text-[13px] font-medium text-pb-muted underline underline-offset-[3px] transition-colors duration-200 hover:text-pb-ink"
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}
