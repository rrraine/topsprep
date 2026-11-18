import type { PreAssessmentResult, StudyPlanOverview, StudyPlanTopic } from '@topsprep/types';
import { describe, expect, it } from 'vitest';
import { buildRoadmapView, ROADMAP_SEQUENCE_LENGTH } from './roadmap-view';

// Built here rather than imported from `study-plan-api.ts`, which needs the API URL env var.
const EMPTY_STUDY_PLAN_OVERVIEW: StudyPlanOverview = {
  priority: {
    topicId: null,
    topicName: null,
    moduleLabel: null,
    domainCode: null,
    competencyPercent: null,
    reasonText: null,
    recommendedTopicCount: 0,
    estimatedMinutes: 0,
  },
  moduleSummaries: [],
  topics: [],
  totalQuestions: 0,
  totalPoints: 0,
  todayQueue: [],
  weekdayLessonCount: 0,
  weeklyFocus: [],
  studyPlanPreferences: {
    studyDays: [true, true, true, true, true, true, false],
    sessionLengthMinutes: 25,
    targetExamDate: null,
  },
};

function result(scores: Record<'M1' | 'M2' | 'M3' | 'M4', [number, number]>): PreAssessmentResult {
  const domains = (Object.keys(scores) as Array<keyof typeof scores>).map((code) => ({
    code,
    earned: scores[code][0],
    possible: scores[code][1],
  }));
  return {
    version: 1,
    form: 'A',
    domains,
    totalEarned: domains.reduce((sum, domain) => sum + domain.earned, 0),
    totalPossible: domains.reduce((sum, domain) => sum + domain.possible, 0),
    submittedAt: '2026-11-01T00:00:00.000Z',
  };
}

function topic(id: string, status: StudyPlanTopic['status']): StudyPlanTopic {
  return { id, name: `Topic ${id}`, moduleCode: 'M3', status, competencyPercent: 30 };
}

function plan(overrides: Partial<StudyPlanOverview> = {}): StudyPlanOverview {
  return { ...EMPTY_STUDY_PLAN_OVERVIEW, ...overrides };
}

describe('buildRoadmapView', () => {
  it('turns domain scores into focus areas', () => {
    const view = buildRoadmapView(
      result({ M1: [20, 25], M2: [10, 25], M3: [5, 25], M4: [25, 25] }),
      plan(),
    );

    expect(view.focusAreas).toEqual([
      { id: 'm1', code: 'M1', label: 'Software Development', percent: 80 },
      { id: 'm2', code: 'M2', label: 'Data Management', percent: 40 },
      {
        id: 'm3',
        code: 'M3',
        label: 'Systems Architecture & Information Security',
        percent: 20,
      },
      { id: 'm4', code: 'M4', label: 'IT Business', percent: 100 },
    ]);
  });

  it('weights readiness by official TOPCIT points and names the weakest domain', () => {
    // Each domain's raw ratio is scaled linearly down to the 0.25 diagnostic ceiling first (a
    // broad 5-question/domain sample can only ever prove a quarter of the full scale):
    // M1 0.8×0.25=0.2, M2 0.4×0.25=0.1, M3 0.2×0.25=0.05, M4 1.0×0.25=0.25.
    // 0.2×365 + 0.1×265 + 0.05×235 + 0.25×135 = 73 + 26.5 + 11.75 + 33.75 = 145 → Level 1 (0–199).
    const view = buildRoadmapView(
      result({ M1: [20, 25], M2: [10, 25], M3: [5, 25], M4: [25, 25] }),
      plan(),
    );

    expect(view.readiness).toEqual({
      percent: 15,
      levelLabel: 'Estimated Level 1 — Novice',
      description: expect.stringContaining('Systems Architecture & Information Security (20%)'),
    });
  });

  it('has no readiness or focus areas before the pre-assessment', () => {
    const view = buildRoadmapView(null, plan());

    expect(view.readiness).toBeNull();
    expect(view.focusAreas).toEqual([]);
  });

  it('builds the study sequence from ranked topics, skipping strong ones', () => {
    const topics = [
      topic('a', 'priority'),
      topic('b', 'strong'),
      topic('c', 'priority'),
      topic('d', 'developing'),
      ...Array.from({ length: 10 }, (_, index) => topic(`x${index}`, 'not-started')),
    ];
    const view = buildRoadmapView(null, plan({ topics }));

    expect(view.studySequence).toHaveLength(ROADMAP_SEQUENCE_LENGTH);
    expect(view.studySequence.map((item) => item.id).slice(0, 3)).toEqual(['a', 'c', 'd']);
    expect(view.studySequence.map((item) => item.tag).slice(0, 3)).toEqual([
      'Start Here',
      'Priority',
      undefined,
    ]);
    expect(view.studySequence[0]?.subtitle).toBe('Systems Architecture & Information Security');
  });

  it('recommends the Study Plan priority with its reason', () => {
    const view = buildRoadmapView(
      null,
      plan({
        priority: {
          ...EMPTY_STUDY_PLAN_OVERVIEW.priority,
          topicName: 'Network Fundamentals',
          reasonText: 'Recommended because this is one of your weakest areas.',
        },
      }),
    );

    expect(view.recommendedNextAction).toBe(
      'Begin with Network Fundamentals. Recommended because this is one of your weakest areas.',
    );
  });

  it('has no next action when there is nothing to recommend', () => {
    expect(buildRoadmapView(null, plan()).recommendedNextAction).toBeNull();
  });
});
