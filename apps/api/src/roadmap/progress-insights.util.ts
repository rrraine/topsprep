import {
  MOCK_EXAM_SUBJECTS,
  type KnowledgeMapArea,
  type KnowledgeMapOverview,
  type KnowledgeMapSection,
  type KnowledgeMapTopic,
  type StudyProfileRadarAxis,
  type TopcitModuleCode,
} from '@topsprep/types';
import type { SyllabusTopicEntry } from '../content-bank/index.js';

export interface TopicStanding {
  /** This topic is the Study Roadmap's #1 priority pick (`priorityRank === 1` in
   *  `rankRoadmapTopics`) — the one thing `KnowledgeMapTopic.isNext` reads from the roadmap now
   *  that color comes purely from `masteryPercent` (Std §2.3 bands). */
  isNext: boolean;
  /** Percentage points vs. the estimate from `LAST_WEEK_DAYS` ago — `null` without both a current
   *  estimate and a snapshot from that far back (a brand-new topic, or one not yet re-estimated
   *  since last week). Dashboard Focus area's "+3"-style delta. */
  changeFromPrevious: number | null;
  /** 0–1, `null` before any graded answer. */
  estimate: number | null;
  observationCount: number;
}

export interface SnapshotPoint {
  topicId: string;
  estimate: number;
  isBaseline: boolean;
  recordedAt: Date;
}

const toPercent = (estimate: number): number => Math.round(estimate * 100);

function mean(values: number[]): number | null {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

/** Mean mastery percent over the practiced topics in a group, `null` before any. */
function groupPercent(topics: KnowledgeMapTopic[]): number | null {
  const average = mean(
    topics.filter((topic) => topic.masteryPercent !== null).map((topic) => topic.masteryPercent!),
  );
  return average === null ? null : Math.round(average);
}

/**
 * @description Builds the Knowledge Map tree — subject → section → topic, in official syllabus
 * order — with each level's mastery averaged over its practiced topics. Only the four TOPCIT
 * subjects (M1–M4) are included. Color is never stored here: every consumer bands `masteryPercent`
 * itself (Std §2.3's Weak/Building/Strong, via `toMasteryBand`/`masteryFillVar`), so a node's
 * color can never disagree with the number next to it. `hasNext` is the one roadmap signal that
 * does roll up, from each topic's `isNext`.
 */
export function buildKnowledgeMap(
  topics: SyllabusTopicEntry[],
  standingByTopicId: Map<string, TopicStanding>,
  targetPercent: number,
  lastUpdatedAt: Date | null,
  goalLevel: number | null,
): KnowledgeMapOverview {
  const areas: KnowledgeMapArea[] = [];

  for (const subject of MOCK_EXAM_SUBJECTS) {
    const sections = new Map<string, KnowledgeMapSection>();
    for (const topic of topics.filter((entry) => entry.areaCode === subject.code)) {
      const standing = standingByTopicId.get(topic.id);
      const section = sections.get(topic.sectionId) ?? {
        id: topic.sectionId,
        code: topic.sectionCode,
        name: topic.sectionName,
        masteryPercent: null,
        practicedTopicCount: 0,
        topicCount: 0,
        hasNext: false,
        topics: [],
      };
      section.topics.push({
        id: topic.id,
        name: topic.name,
        code: topic.topicCode,
        subsectionName: topic.subsectionName,
        masteryPercent:
          standing?.estimate !== null && standing?.estimate !== undefined
            ? toPercent(standing.estimate)
            : null,
        observationCount: standing?.observationCount ?? 0,
        itemCount: topic.itemCount,
        changeFromPrevious: standing?.changeFromPrevious ?? null,
        isNext: standing?.isNext ?? false,
      });
      sections.set(topic.sectionId, section);
    }

    const sectionList = [...sections.values()].map((section) => ({
      ...section,
      masteryPercent: groupPercent(section.topics),
      practicedTopicCount: section.topics.filter((topic) => topic.masteryPercent !== null).length,
      topicCount: section.topics.length,
      hasNext: section.topics.some((topic) => topic.isNext),
    }));
    const areaTopics = sectionList.flatMap((section) => section.topics);
    if (areaTopics.length === 0) continue;

    areas.push({
      code: subject.code,
      name: subject.name,
      domain: subject.area,
      masteryPercent: groupPercent(areaTopics),
      practicedTopicCount: areaTopics.filter((topic) => topic.masteryPercent !== null).length,
      topicCount: areaTopics.length,
      hasNext: sectionList.some((section) => section.hasNext),
      sections: sectionList,
    });
  }

  const allTopics = areas.flatMap((area) => area.sections.flatMap((section) => section.topics));
  return {
    targetPercent,
    goalLevel,
    overallPercent: groupPercent(allTopics),
    practicedTopicCount: allTopics.filter((topic) => topic.masteryPercent !== null).length,
    totalTopicCount: allTopics.length,
    lastUpdatedAt: lastUpdatedAt?.toISOString() ?? null,
    areas,
  };
}

/** Each topic's estimate as of `cutoff`: its latest snapshot recorded at or before then. */
export function estimatesAsOf(snapshots: SnapshotPoint[], cutoff: Date): Map<string, number> {
  const result = new Map<string, number>();
  for (const snapshot of snapshots) {
    if (snapshot.recordedAt.getTime() <= cutoff.getTime()) {
      result.set(snapshot.topicId, snapshot.estimate);
    }
  }
  return result;
}

/**
 * @description The baseline profile: each topic's diagnostic baseline snapshot, or — for a student
 * who skipped the diagnostic — its earliest recorded snapshot. `capturedAt` is the earliest of
 * those, and `fromDiagnostic` says which kind it is.
 */
export function baselineEstimates(snapshots: SnapshotPoint[]): {
  estimates: Map<string, number>;
  capturedAt: Date | null;
  fromDiagnostic: boolean;
} {
  const baselines = snapshots.filter((snapshot) => snapshot.isBaseline);
  const source = baselines.length > 0 ? baselines : snapshots;
  const estimates = new Map<string, number>();
  let capturedAt: Date | null = null;
  for (const snapshot of source) {
    if (estimates.has(snapshot.topicId)) continue;
    estimates.set(snapshot.topicId, snapshot.estimate);
    if (!capturedAt || snapshot.recordedAt < capturedAt) capturedAt = snapshot.recordedAt;
  }
  return { estimates, capturedAt, fromDiagnostic: baselines.length > 0 };
}

/** Mean estimate percent per subject over the topics that have an estimate. */
export function subjectPercents(
  topics: SyllabusTopicEntry[],
  estimates: Map<string, number>,
): Map<TopcitModuleCode, number | null> {
  const result = new Map<TopcitModuleCode, number | null>();
  for (const subject of MOCK_EXAM_SUBJECTS) {
    const values = topics
      .filter((topic) => topic.areaCode === subject.code && estimates.has(topic.id))
      .map((topic) => estimates.get(topic.id)!);
    const average = mean(values);
    result.set(subject.code, average === null ? null : toPercent(average));
  }
  return result;
}

/** Mean estimate percent per section over the topics that have an estimate, `null` for a section
 *  with no practiced topics. Keyed by `sectionId` (`KnowledgeMapSection.id`). */
export function sectionPercents(
  topics: SyllabusTopicEntry[],
  estimates: Map<string, number>,
): Map<string, number | null> {
  const topicsBySectionId = new Map<string, SyllabusTopicEntry[]>();
  for (const topic of topics) {
    const list = topicsBySectionId.get(topic.sectionId) ?? [];
    list.push(topic);
    topicsBySectionId.set(topic.sectionId, list);
  }
  const result = new Map<string, number | null>();
  for (const [sectionId, sectionTopics] of topicsBySectionId) {
    const values = sectionTopics
      .filter((topic) => estimates.has(topic.id))
      .map((topic) => estimates.get(topic.id)!);
    const average = mean(values);
    result.set(sectionId, average === null ? null : toPercent(average));
  }
  return result;
}

/** Radar axes in subject order, from the three profiles. */
export function radarAxes(
  current: Map<TopcitModuleCode, number | null>,
  baseline: Map<TopcitModuleCode, number | null>,
  lastWeek: Map<TopcitModuleCode, number | null>,
): StudyProfileRadarAxis[] {
  return MOCK_EXAM_SUBJECTS.map((subject) => ({
    code: subject.code,
    label: subject.name,
    current: current.get(subject.code) ?? null,
    baseline: baseline.get(subject.code) ?? null,
    lastWeek: lastWeek.get(subject.code) ?? null,
  }));
}
