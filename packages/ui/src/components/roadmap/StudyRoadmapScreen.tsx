import { OnboardingHighlight } from '../onboarding/OnboardingStepHeader';
import { PbButton } from '../pebble/PbButton';
import { PbDotGrid } from '../pebble/PbDotGrid';
import { FocusAreaSummaryList, type FocusAreaSummaryItem } from './FocusAreaSummaryList';
import { ReadinessGaugeCard } from './ReadinessGaugeCard';
import { StudySequenceList, type StudySequenceItemData } from './StudySequenceList';
import { StudyRoadmapTopBar } from './StudyRoadmapTopBar';

/** The readiness hero card's content. */
export interface RoadmapReadiness {
  percent: number;
  /** e.g. "Estimated Level 3 — Competent". */
  levelLabel: string;
  description: string;
}

export interface StudyRoadmapScreenProps {
  /** Mirrors the data fetch: a placeholder while loading, an error with retry on failure. */
  status: 'loading' | 'error' | 'ready';
  onRetry?: () => void;
  subheading?: string;
  /** `null` until the pre-assessment is taken — the hero card then asks the student to take it. */
  readiness: RoadmapReadiness | null;
  /** Empty until the pre-assessment is taken. */
  focusAreas: FocusAreaSummaryItem[];
  studySequence: StudySequenceItemData[];
  recommendedNextAction: string | null;
  ctaLabel?: string;
  /** Fires when the student taps the closing CTA — the screen's exit point into the dashboard. */
  onStartStudying?: () => void;
  /** Shows "Review pre-assessment" on the Focus areas card when given (only once it's taken). */
  onReviewPreAssessment?: () => void;
  /** Shown instead of the readiness and focus areas when the pre-assessment isn't taken. */
  onTakePreAssessment?: () => void;
}

/**
 * @description The roadmap screen shown after the pre-assessment (`screenshots/07-roadmap.jpg`,
 * SCREEN_SPECS.md §S3): the readiness hero card, the Focus areas card, the Study sequence card,
 * then the closing CTA. Presentational — the host page computes every figure from the student's
 * pre-assessment and Study Plan (`apps/student/lib/roadmap-view.ts`).
 * @param props - Load status, the computed content, and navigation callbacks.
 */
export function StudyRoadmapScreen({
  status,
  onRetry,
  subheading = 'Built from your diagnostic results. It adjusts as you study.',
  readiness,
  focusAreas,
  studySequence,
  recommendedNextAction,
  ctaLabel = 'Go to dashboard',
  onStartStudying,
  onReviewPreAssessment,
  onTakePreAssessment,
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

          {status === 'loading' ? (
            <div className="flex flex-col gap-5" aria-busy="true">
              <div className="h-[144px] animate-pulse rounded-[28px] bg-pb-surface-2" />
              <div className="h-[220px] animate-pulse rounded-2xl bg-pb-surface-2" />
              <div className="h-[280px] animate-pulse rounded-[20px] bg-pb-surface-2" />
            </div>
          ) : status === 'error' ? (
            <div
              className="flex flex-col items-center gap-3 rounded-2xl border border-pb-border bg-pb-surface px-6 py-10 text-center"
              role="alert"
            >
              <p className="text-[15px] font-bold text-pb-ink">Couldn&apos;t load your roadmap.</p>
              {onRetry ? (
                <PbButton variant="secondary" onClick={onRetry}>
                  Try again
                </PbButton>
              ) : null}
            </div>
          ) : (
            <>
              {readiness ? (
                <ReadinessGaugeCard
                  percent={readiness.percent}
                  levelLabel={readiness.levelLabel}
                  description={readiness.description}
                />
              ) : (
                <div className="flex flex-col items-start gap-3 rounded-[28px] border border-pb-border bg-pb-surface p-6">
                  <p className="text-[17px] font-bold text-pb-ink">
                    Take the pre-assessment to see your readiness
                  </p>
                  <p className="text-[13px] leading-relaxed text-pb-muted">
                    20 questions across the four domains set your starting point and your focus
                    areas.
                  </p>
                  {onTakePreAssessment ? (
                    <PbButton size="md" onClick={onTakePreAssessment}>
                      Take the pre-assessment
                    </PbButton>
                  ) : null}
                </div>
              )}

              {focusAreas.length > 0 ? (
                <FocusAreaSummaryList
                  areas={focusAreas}
                  onReviewPreAssessment={onReviewPreAssessment}
                />
              ) : null}

              {studySequence.length > 0 ? <StudySequenceList items={studySequence} /> : null}
            </>
          )}

          <div className="flex flex-col gap-4 pt-2">
            {status === 'ready' && recommendedNextAction ? (
              <p className="text-xs text-pb-muted">
                <span className="font-semibold text-pb-ink">Recommended next action: </span>
                {recommendedNextAction}
              </p>
            ) : null}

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
