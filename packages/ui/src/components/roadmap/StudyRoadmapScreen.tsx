import {
  DEFAULT_FOCUS_AREA_SUMMARY,
  DEFAULT_STUDY_SEQUENCE,
  MOCK_OVERALL_READINESS_PERCENT,
  MOCK_PROGRESS_TO_LEVEL_CURRENT,
  MOCK_PROGRESS_TO_LEVEL_LABEL,
  MOCK_PROGRESS_TO_LEVEL_TARGET,
  MOCK_READINESS_DESCRIPTION,
  MOCK_READINESS_LABEL,
  MOCK_RECOMMENDED_NEXT_ACTION,
} from '../../constants/study-roadmap.constant';
import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { FocusAreaSummaryList, type FocusAreaSummaryItem } from './FocusAreaSummaryList';
import { ReadinessGaugeCard } from './ReadinessGaugeCard';
import { StudySequenceList, type StudySequenceItemData } from './StudySequenceList';
import { StudyRoadmapTopBar } from './StudyRoadmapTopBar';

export interface StudyRoadmapScreenProps {
  logoLabel?: string;
  heading?: string;
  subheading?: string;
  overallReadinessPercent?: number;
  readinessLabel?: string;
  readinessDescription?: string;
  progressToLevelLabel?: string;
  progressCurrent?: number;
  progressTarget?: number;
  focusAreas?: FocusAreaSummaryItem[];
  studySequence?: StudySequenceItemData[];
  recommendedNextAction?: string;
  ctaLabel?: string;
  /** Fires when the student taps the closing CTA — the screen's exit point into the dashboard. */
  onStartStudying?: () => void;
}

/**
 * @description Static "AI-generated" results screen shown after the Pre-Assessment quiz
 * completes: an overall readiness gauge and per-domain focus-area breakdown on the left, a
 * weakest-first study sequence on the right, and a closing "Start Studying" CTA. All figures are
 * a fixed mock payload (see `study-roadmap.constant.ts`), not derived from the student's actual
 * quiz answers — this is a UI-only build.
 * @param props - Optional copy/data overrides and the CTA handler.
 */
export function StudyRoadmapScreen({
  logoLabel = 'PEBBLE',
  heading = 'Your TOPCIT Study Roadmap',
  subheading = 'Based on your assessment, here is your personalized study path. Areas with lower scores are prioritized first.',
  overallReadinessPercent = MOCK_OVERALL_READINESS_PERCENT,
  readinessLabel = MOCK_READINESS_LABEL,
  readinessDescription = MOCK_READINESS_DESCRIPTION,
  progressToLevelLabel = MOCK_PROGRESS_TO_LEVEL_LABEL,
  progressCurrent = MOCK_PROGRESS_TO_LEVEL_CURRENT,
  progressTarget = MOCK_PROGRESS_TO_LEVEL_TARGET,
  focusAreas = DEFAULT_FOCUS_AREA_SUMMARY,
  studySequence = DEFAULT_STUDY_SEQUENCE,
  recommendedNextAction = MOCK_RECOMMENDED_NEXT_ACTION,
  ctaLabel = 'Start Studying',
  onStartStudying,
}: StudyRoadmapScreenProps): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full flex-col bg-pb-surface">
      <StudyRoadmapTopBar logoLabel={logoLabel} pageLabel="Study Roadmap" />

      <div className="flex flex-1 justify-center px-6 py-8">
        <div className="flex w-full max-w-[840px] flex-col gap-6">
          <div className="flex flex-col gap-3">
            <span className="w-fit rounded-full bg-pb-green-150 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
              ● AI-Generated · Based on your assessment
            </span>
            <h1 className="text-2xl font-bold text-pb-ink">{heading}</h1>
            <p className="max-w-[560px] text-sm leading-relaxed text-pb-muted">{subheading}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
            <div className="flex flex-col gap-4">
              <ReadinessGaugeCard
                percent={overallReadinessPercent}
                readinessLabel={readinessLabel}
                description={readinessDescription}
                progressLabel={progressToLevelLabel}
                progressCurrent={progressCurrent}
                progressTarget={progressTarget}
              />
              <FocusAreaSummaryList areas={focusAreas} />
            </div>

            <StudySequenceList
              sessionsPlannedLabel={`${studySequence.length} sessions planned`}
              items={studySequence}
            />
          </div>

          <div className="flex flex-col gap-4 pt-2">
            <p className="text-xs text-pb-muted">
              <span className="font-semibold text-pb-ink">Recommended next action: </span>
              {recommendedNextAction}
            </p>

            <button
              type="button"
              onClick={onStartStudying}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-pb-green-700 text-sm font-semibold text-pb-surface transition-colors hover:bg-pb-green-800"
            >
              {ctaLabel}
              <ArrowRightIcon className="size-4" />
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
