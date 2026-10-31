import {
  DEFAULT_FOCUS_AREA_SUMMARY,
  DEFAULT_STUDY_SEQUENCE,
  MOCK_LEVEL_LABEL,
  MOCK_OVERALL_READINESS_PERCENT,
  MOCK_READINESS_DESCRIPTION,
  MOCK_RECOMMENDED_NEXT_ACTION,
} from '../../constants/study-roadmap.constant';
import { OnboardingHighlight } from '../onboarding/OnboardingStepHeader';
import { PbDotGrid } from '../pebble/PbDotGrid';
import { FocusAreaSummaryList, type FocusAreaSummaryItem } from './FocusAreaSummaryList';
import { ReadinessGaugeCard } from './ReadinessGaugeCard';
import { StudySequenceList, type StudySequenceItemData } from './StudySequenceList';
import { StudyRoadmapTopBar } from './StudyRoadmapTopBar';

export interface StudyRoadmapScreenProps {
  subheading?: string;
  overallReadinessPercent?: number;
  levelLabel?: string;
  readinessDescription?: string;
  focusAreas?: FocusAreaSummaryItem[];
  studySequence?: StudySequenceItemData[];
  recommendedNextAction?: string;
  ctaLabel?: string;
  /** Fires when the student taps the closing CTA — the screen's exit point into the dashboard. */
  onStartStudying?: () => void;
}

/**
 * @description Static "AI-generated" results screen shown after the Pre-Assessment quiz
 * completes (`screenshots/07-roadmap.jpg`, SCREEN_SPECS.md §S3): a single stacked column — the
 * green readiness hero card, the Focus areas card, the Study sequence card, then the closing CTA.
 * All figures are a fixed mock payload (see `study-roadmap.constant.ts`), not derived from the
 * student's actual quiz answers — this is a UI-only build.
 * @param props - Optional copy/data overrides and the CTA handler.
 */
export function StudyRoadmapScreen({
  subheading = 'Built from your diagnostic results. It adjusts as you study.',
  overallReadinessPercent = MOCK_OVERALL_READINESS_PERCENT,
  levelLabel = MOCK_LEVEL_LABEL,
  readinessDescription = MOCK_READINESS_DESCRIPTION,
  focusAreas = DEFAULT_FOCUS_AREA_SUMMARY,
  studySequence = DEFAULT_STUDY_SEQUENCE,
  recommendedNextAction = MOCK_RECOMMENDED_NEXT_ACTION,
  ctaLabel = 'Go to dashboard',
  onStartStudying,
}: StudyRoadmapScreenProps): React.JSX.Element {
  return (
    <div className="relative flex min-h-screen w-full flex-col bg-pb-surface">
      <PbDotGrid />
      <div className="relative">
        <StudyRoadmapTopBar />
      </div>

      <div className="relative flex flex-1 justify-center px-6 py-8">
        <div className="flex w-full max-w-[720px] flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">
              Your suggested <OnboardingHighlight>roadmap</OnboardingHighlight>
            </h1>
            <p className="text-[13px] leading-relaxed text-pb-muted">{subheading}</p>
          </div>

          <ReadinessGaugeCard
            percent={overallReadinessPercent}
            levelLabel={levelLabel}
            description={readinessDescription}
          />

          <FocusAreaSummaryList areas={focusAreas} />

          <StudySequenceList items={studySequence} />

          <div className="flex flex-col gap-4 pt-2">
            <p className="text-xs text-pb-muted">
              <span className="font-semibold text-pb-ink">Recommended next action: </span>
              {recommendedNextAction}
            </p>

            <button
              type="button"
              onClick={onStartStudying}
              className="flex h-11 w-full items-center justify-center rounded-full bg-pb-ink text-sm font-semibold text-pb-surface transition-colors hover:bg-pb-ink-hover"
            >
              {ctaLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
