import { Injectable } from '@nestjs/common';
import type { KnowledgeMapOverview, StudyProfileRadar } from '@topsprep/types';
import { ContentBankService } from '../content-bank/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';
import {
  baselineEstimates,
  buildKnowledgeMap,
  estimatesAsOf,
  radarAxes,
  subjectPercents,
  type TopicStanding,
} from './progress-insights.util.js';
import { rankRoadmapTopics, targetMasteryFor } from './roadmap-ranking.util.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const LAST_WEEK_DAYS = 7;

/**
 * @description The student's own progress views (SRS UC-4.2/4.3): the Knowledge Map (per-node
 * mastery over the syllabus tree) and the Study Profile Radar (current subject profile against
 * the student's baseline and last week). Both compare a student only with their own history and
 * goal — never with anyone else (design rule #1). The map's color is purely `masteryPercent`
 * banded Weak/Building/Strong (Std §2.3); only the "Next" marker reuses the Study Roadmap's #1
 * pick, so the map, the Study Plan, and the dashboard still agree on what to do next even though
 * the map no longer colors by roadmap priority.
 */
@Injectable()
export class ProgressInsightsService {
  constructor(
    private readonly contentBank: ContentBankService,
    private readonly progressSync: ProgressSyncService,
  ) {}

  async getKnowledgeMap(
    userId: string,
    goalCompetencyLevel: number | null,
  ): Promise<KnowledgeMapOverview> {
    const [topics, estimates, snapshots] = await Promise.all([
      this.contentBank.listSyllabusTopicsInOrder(),
      this.progressSync.getMasteryEstimates(userId),
      this.progressSync.getMasterySnapshots(userId),
    ]);
    const masteryByTopicId = new Map(estimates.map((row) => [row.topicId, row]));
    const ranked = rankRoadmapTopics(topics, masteryByTopicId, goalCompetencyLevel);

    // Same "last week" cutoff the Study Profile Radar already compares against — reusing its
    // snapshot data, not a new concept, just applied per-topic instead of per-subject.
    const lastWeekAt = new Date(Date.now() - LAST_WEEK_DAYS * MS_PER_DAY);
    const lastWeekEstimates = estimatesAsOf(snapshots, lastWeekAt);

    const standing = new Map<string, TopicStanding>(
      ranked.map((entry) => {
        const lastWeek = lastWeekEstimates.get(entry.topic.id);
        const changeFromPrevious =
          entry.estimate !== null && lastWeek !== undefined
            ? Math.round(entry.estimate * 100) - Math.round(lastWeek * 100)
            : null;
        return [
          entry.topic.id,
          {
            isNext: entry.priorityRank === 1,
            estimate: entry.estimate,
            observationCount: entry.observationCount,
            changeFromPrevious,
          },
        ];
      }),
    );
    const lastUpdatedAt = estimates.reduce<Date | null>(
      (latest, row) => (!latest || row.lastComputedAt > latest ? row.lastComputedAt : latest),
      null,
    );

    return buildKnowledgeMap(
      topics,
      standing,
      Math.round(targetMasteryFor(goalCompetencyLevel) * 100),
      lastUpdatedAt,
      goalCompetencyLevel,
    );
  }

  async getStudyProfileRadar(
    userId: string,
    goalCompetencyLevel: number | null,
  ): Promise<StudyProfileRadar> {
    const [topics, estimates, snapshots] = await Promise.all([
      this.contentBank.listSyllabusTopicsInOrder(),
      this.progressSync.getMasteryEstimates(userId),
      this.progressSync.getMasterySnapshots(userId),
    ]);

    const current = new Map(estimates.map((row) => [row.topicId, row.estimate]));
    const baseline = baselineEstimates(snapshots);
    const lastWeekAt = new Date(Date.now() - LAST_WEEK_DAYS * MS_PER_DAY);

    return {
      targetPercent: Math.round(targetMasteryFor(goalCompetencyLevel) * 100),
      hasData: current.size > 0,
      baselineLabel: baseline.fromDiagnostic ? 'Diagnostic baseline' : 'First recorded',
      baselineCapturedAt: baseline.capturedAt?.toISOString() ?? null,
      lastWeekCapturedAt: lastWeekAt.toISOString(),
      axes: radarAxes(
        subjectPercents(topics, current),
        subjectPercents(topics, baseline.estimates),
        subjectPercents(topics, estimatesAsOf(snapshots, lastWeekAt)),
      ),
    };
  }
}
