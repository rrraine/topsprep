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
  /** `CompetencyDomain.code`, e.g. `"TECHNOLOGY"` — the two-tier routing's domain axis. */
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
