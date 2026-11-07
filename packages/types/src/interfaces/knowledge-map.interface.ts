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
  topicName: string;
  /** `M${Domain.id}`, e.g. `"M1"` — the two-tier routing's domain axis. `Domain.code` was removed
   *  from the schema; see `LibraryDomain.code`'s doc comment for the derivation. */
  domainCode: string;
  estimate: number;
  observationCount: number;
}

/**
 * The Study Plan's own per-topic standing against the student's goal (priority/developing/strong/
 * not-started) — drives the Study Plan list and roadmap ranking. The Knowledge Map no longer uses
 * this for color (see `KnowledgeMapTopic`'s doc comment); it only reads the roadmap's #1 pick via
 * `isNext`/`hasNext`, so the two screens still agree on what's recommended next even though they
 * color differently.
 */
export type MasteryStatus = StudyPlanTopicStatus;

/** A topic on the Knowledge Map — the leaf level, shown in a section's detail panel.
 *  `masteryPercent` is the single source of truth for color: the UI bands it Weak/Building/Strong
 *  (Std §2.3, `toMasteryBand`/`masteryFillVar`) rather than reading a separately-stored status, so
 *  it can never drift from the number shown next to it. */
export interface KnowledgeMapTopic {
  id: string;
  name: string;
  /** The topic's real syllabus code, e.g. "1.1.1.1" (`Topic.code`) — never a synthetic position. */
  code: string;
  subsectionName: string;
  /** `null` until the student has a graded answer on this topic. */
  masteryPercent: number | null;
  observationCount: number;
  /** Published items — a topic with none can't be practiced yet. */
  itemCount: number;
  /** Percentage points vs. a week ago — `null` without both a current estimate and a snapshot
   *  from that far back. Dashboard Focus area's "+3"-style delta. */
  changeFromPrevious: number | null;
  /** This topic is the Study Roadmap's #1 priority pick right now — drives the map's "Next"
   *  marker. Independent of `masteryPercent`'s color (design rule #1's own-goal comparison stays
   *  purely percentage-driven; this is a separate "what to do next" signal, same source the Study
   *  Plan and Dashboard already use). */
  isNext: boolean;
}

/** A syllabus section — the map's outer ring. */
export interface KnowledgeMapSection {
  id: string;
  /** Syllabus section code, e.g. "1.1" (`Section.code`). */
  code: string;
  name: string;
  /** Mean over practiced topics; `null` before any. */
  masteryPercent: number | null;
  practicedTopicCount: number;
  topicCount: number;
  /** Any topic in this section is the roadmap's #1 pick. */
  hasNext: boolean;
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
  /** Any section in this subject has the roadmap's #1 pick. */
  hasNext: boolean;
  sections: KnowledgeMapSection[];
}

/** `GET /student/progress/knowledge-map` — the student's own mastery over the whole syllabus. */
export interface KnowledgeMapOverview {
  /** Mastery the student's goal level asks for, shown as a reference tick — no longer the
   *  Weak/Building/Strong color cutoff, which is the fixed Std §2.3 bands instead. */
  targetPercent: number;
  /** `User.goalCompetencyLevel` (1–5), `null` until the student sets one — shown as the map's
   *  center "Level X" chip. Independent of `overallPercent`'s color; this is the goal, not a
   *  grade. */
  goalLevel: number | null;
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
