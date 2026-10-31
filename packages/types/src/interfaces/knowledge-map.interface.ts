import type { TopcitModuleCode } from './student-dashboard.interface.js';
import type { StudyPlanTopicStatus } from './study-plan.interface.js';

/**
 * One syllabus topic's mastery estimate, as computed by Progress Sync's BKT model — a Knowledge
 * Map node. `estimate` is the 0-1 probability the student has mastered this topic;
 * `observationCount` is how many responses back it, driving a confidence display (e.g. "low
 * confidence" on a topic with just one or two diagnostic items).
 */
export interface TopicMasteryEstimate {
  topicId: string;
  topicCode: string;
  topicName: string;
  /** `Domain.code`, e.g. `"M1"` — the two-tier routing's domain axis (`CompetencyDomain`, the
   *  old Technology/Business-Strategy axis this used to be, is removed; `Domain` is the topmost
   *  syllabus level now). */
  domainCode: string;
  estimate: number;
  observationCount: number;
}

/**
 * Response to submitting a completed Diagnostic Placement Assessment: the Initial Knowledge Graph
 * Calculation's output — one `TopicMasteryEstimate` per syllabus topic the assessment covered.
 * This is the baseline that seeds the Knowledge Map, Study Roadmap, and adaptive engine starting
 * state (SRS UC-2.1).
 */
export interface DiagnosticBaselineResult {
  topics: TopicMasteryEstimate[];
}

/**
 * A Knowledge Map node's standing against the student's own goal — the Study Plan's statuses,
 * aggregated upward: a section/subject is `priority` if it holds a priority topic, `strong` when
 * its practiced topics average at or above target, `developing` otherwise, and `not-started` until
 * any of its topics has an answer.
 */
export type MasteryStatus = StudyPlanTopicStatus;

/** A topic on the Knowledge Map — the leaf level, shown in a section's detail panel. */
export interface KnowledgeMapTopic {
  id: string;
  code: string;
  name: string;
  subsectionName: string;
  /** `null` until the student has a graded answer on this topic. */
  masteryPercent: number | null;
  observationCount: number;
  status: MasteryStatus;
  /** Published items — a topic with none can't be practiced yet. */
  itemCount: number;
  /** Percentage points vs. a week ago — `null` without both a current estimate and a snapshot
   *  from that far back. Dashboard Focus area's "+3"-style delta. */
  changeFromPrevious: number | null;
}

/** A syllabus section — the map's outer ring. */
export interface KnowledgeMapSection {
  id: string;
  /** e.g. `3.4`. */
  code: string;
  name: string;
  /** Mean over practiced topics; `null` before any. */
  masteryPercent: number | null;
  practicedTopicCount: number;
  topicCount: number;
  status: MasteryStatus;
  topics: KnowledgeMapTopic[];
}

/** A TOPCIT subject (Area) — the map's inner ring. */
export interface KnowledgeMapArea {
  code: TopcitModuleCode;
  name: string;
  domain: 'Technology' | 'Business & Strategy';
  masteryPercent: number | null;
  practicedTopicCount: number;
  topicCount: number;
  status: MasteryStatus;
  sections: KnowledgeMapSection[];
}

/** `GET /student/progress/knowledge-map` — the student's own mastery over the whole syllabus. */
export interface KnowledgeMapOverview {
  /** Mastery the student's goal level asks for — the `strong` threshold. */
  targetPercent: number;
  /** Mean over every practiced topic; `null` before any. */
  overallPercent: number | null;
  practicedTopicCount: number;
  totalTopicCount: number;
  /** ISO 8601 — when any estimate last changed. */
  lastUpdatedAt: string | null;
  areas: KnowledgeMapArea[];
}

/** One radar axis (a TOPCIT subject) at three points in the student's own history. */
export interface StudyProfileRadarAxis {
  code: TopcitModuleCode;
  label: string;
  /** Percent; `null` when no topic in the subject had an estimate at that point. */
  current: number | null;
  baseline: number | null;
  lastWeek: number | null;
}

/**
 * `GET /student/progress/radar` — the Study Profile Radar: the student's current subject profile
 * against their own earlier profile (design rule #1 — never anyone else's). `baseline` is the
 * diagnostic baseline, or the earliest recorded estimate per topic for a student who skipped it.
 */
export interface StudyProfileRadar {
  targetPercent: number;
  hasData: boolean;
  baselineLabel: 'Diagnostic baseline' | 'First recorded';
  /** ISO 8601 — when the baseline was captured; `null` before any data. */
  baselineCapturedAt: string | null;
  /** ISO 8601 — the "last week" comparison point (seven days ago). */
  lastWeekCapturedAt: string;
  axes: StudyProfileRadarAxis[];
}
