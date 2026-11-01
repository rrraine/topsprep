'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { StudyRoadmapScreen } from '@topsprep/ui';
import { fetchPreAssessment } from '../../lib/pre-assessment-api';
import { buildRoadmapView } from '../../lib/roadmap-view';
import { fetchStudyPlanOverview } from '../../lib/study-plan-api';
import { PRE_ASSESSMENT_REVIEW_PATH } from '../constants/practice.constant';

/**
 * Roadmap (SCREEN_SPECS.md §S3), shown after the pre-assessment. Every figure is real: readiness
 * and focus areas from the pre-assessment's domain scores, the study sequence and next action from
 * the Study Plan's ranking (`lib/roadmap-view.ts`).
 */
export default function RoadmapPage(): React.JSX.Element {
  const router = useRouter();
  const preAssessmentQuery = useQuery({
    queryKey: ['pre-assessment'],
    queryFn: ({ signal }) => fetchPreAssessment(signal),
    retry: false,
  });
  const studyPlanQuery = useQuery({
    queryKey: ['study-plan', 'overview'],
    queryFn: ({ signal }) => fetchStudyPlanOverview(signal),
  });

  const preAssessmentResult =
    preAssessmentQuery.data?.status === 'completed' ? preAssessmentQuery.data.result : null;
  // A pre-assessment fetch can fail for a student who hasn't taken it (e.g. the question set is
  // still under review in production); that's "not taken", not a broken roadmap.
  const preAssessmentSettled = preAssessmentQuery.isSuccess || preAssessmentQuery.isError;
  const status = studyPlanQuery.isError
    ? 'error'
    : studyPlanQuery.data && preAssessmentSettled
      ? 'ready'
      : 'loading';

  const view = studyPlanQuery.data
    ? buildRoadmapView(preAssessmentResult, studyPlanQuery.data)
    : null;

  return (
    <StudyRoadmapScreen
      status={status}
      onRetry={() => void studyPlanQuery.refetch()}
      readiness={view?.readiness ?? null}
      focusAreas={view?.focusAreas ?? []}
      studySequence={view?.studySequence ?? []}
      recommendedNextAction={view?.recommendedNextAction ?? null}
      onStartStudying={() => router.push('/dashboard')}
      onReviewPreAssessment={
        preAssessmentResult ? () => router.push(PRE_ASSESSMENT_REVIEW_PATH) : undefined
      }
      onTakePreAssessment={() => router.push('/pre-assessment')}
    />
  );
}
