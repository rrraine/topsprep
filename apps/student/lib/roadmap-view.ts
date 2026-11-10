import {
  MOCK_EXAM_SUBJECTS,
  shrinkDiagnosticRatio,
  TOPCIT_GOAL_LEVEL_LABELS,
  topcitLevelForScore,
  type PreAssessmentResult,
  type StudyPlanOverview,
  type TopcitGoalLevel,
} from '@topsprep/types';
import type { FocusAreaSummaryItem, RoadmapReadiness, StudySequenceItemData } from '@topsprep/ui';

/** How many topics the Study sequence card lists. */
export const ROADMAP_SEQUENCE_LENGTH = 7;

const SUBJECT_BY_CODE = new Map(MOCK_EXAM_SUBJECTS.map((subject) => [subject.code, subject]));

export interface RoadmapView {
  /** `null` until the pre-assessment is taken. */
  readiness: RoadmapReadiness | null;
  /** Empty until the pre-assessment is taken. */
  focusAreas: FocusAreaSummaryItem[];
  studySequence: StudySequenceItemData[];
  recommendedNextAction: string | null;
}

/**
 * @description Builds the roadmap screen from real data. Focus areas show each domain's raw
 * pre-assessment percent (honest quiz feedback); the overall readiness figure instead scales each
 * domain's ratio down to the diagnostic's confidence ceiling first (`shrinkDiagnosticRatio` — 5
 * broad questions/domain can only ever prove so much), weights by official TOPCIT points (M1 365,
 * M2 265, M3 235, M4 135 of 1000), and maps the total to a level the same way the Mock Exam does
 * (`topcitLevelForScore`). The study sequence is the Study Plan's ranked topics (priorities
 * first), skipping topics already strong.
 * @param preAssessment - The stored pre-assessment result, or `null` if not taken.
 * @param plan - The Study Plan overview.
 */
export function buildRoadmapView(
  preAssessment: PreAssessmentResult | null,
  plan: StudyPlanOverview,
): RoadmapView {
  const focusAreas: FocusAreaSummaryItem[] = (preAssessment?.domains ?? []).map((domain) => ({
    id: domain.code.toLowerCase(),
    code: domain.code,
    label: SUBJECT_BY_CODE.get(domain.code)?.name ?? domain.code,
    percent: domain.possible > 0 ? Math.round((domain.earned / domain.possible) * 100) : 0,
  }));

  const studySequence: StudySequenceItemData[] = plan.topics
    .filter((topic) => topic.status !== 'strong')
    .slice(0, ROADMAP_SEQUENCE_LENGTH)
    .map((topic, index) => ({
      id: topic.id,
      title: topic.name,
      subtitle: SUBJECT_BY_CODE.get(topic.moduleCode)?.name ?? topic.moduleCode,
      tag: index === 0 ? 'Start Here' : topic.status === 'priority' ? 'Priority' : undefined,
    }));

  const firstTopic = plan.priority.topicName ?? studySequence[0]?.title ?? null;
  const recommendedNextAction = firstTopic
    ? [`Begin with ${firstTopic}.`, plan.priority.topicName ? plan.priority.reasonText : null]
        .filter(Boolean)
        .join(' ')
    : null;

  return {
    readiness: preAssessment ? readinessFrom(preAssessment) : null,
    focusAreas,
    studySequence,
    recommendedNextAction,
  };
}

function readinessFrom(result: PreAssessmentResult): RoadmapReadiness {
  const projected = Math.round(
    result.domains.reduce((sum, domain) => {
      const weight = SUBJECT_BY_CODE.get(domain.code)?.points ?? 0;
      return sum + shrinkDiagnosticRatio(domain.earned, domain.possible) * weight;
    }, 0),
  );
  const level = topcitLevelForScore(projected) as TopcitGoalLevel;

  const weakest = [...result.domains]
    .filter((domain) => domain.possible > 0)
    .sort((a, b) => a.earned / a.possible - b.earned / b.possible)[0];
  const weakestName = weakest ? (SUBJECT_BY_CODE.get(weakest.code)?.name ?? weakest.code) : null;
  const weakestPercent = weakest ? Math.round((weakest.earned / weakest.possible) * 100) : 0;

  return {
    percent: Math.round(projected / 10),
    levelLabel: `Estimated ${TOPCIT_GOAL_LEVEL_LABELS[level]}`,
    description: weakestName
      ? `Estimated from your pre-assessment. Your weakest area is ${weakestName} (${weakestPercent}%), so closing gaps there first is the fastest way to reach your goal.`
      : 'Estimated from your pre-assessment.',
  };
}
