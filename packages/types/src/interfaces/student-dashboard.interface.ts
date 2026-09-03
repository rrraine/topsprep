import type { SafeUser } from './safe-user.interface';

/** One competency domain summary shown on the Student dashboard. */
export interface StudentDashboardDomainSummary {
  code: string;
  name: string;
  topicCount: number;
}

/** One syllabus topic shown on the Student dashboard's available-topics list. */
export interface StudentDashboardTopicSummary {
  id: string;
  code: string;
  name: string;
  domainCode: string;
  domainName: string;
  /** Count of published (safe-to-serve) practice items only — never a draft/unapproved item. */
  itemCount: number;
}

/**
 * Full payload for the Student dashboard overview endpoint. `roadmapAvailable` and
 * `knowledgeMapAvailable` are explicit false-until-shipped flags rather than omitted fields or
 * fabricated data: the Study Roadmap and Knowledge Map / Study Profile Radar both need tables
 * (`Roadmap`/`RoadmapEntry`, `MasteryEstimate`) that DATA-MODEL.md designs but that Phase 1
 * implementation hasn't shipped yet (gated on deferred decisions D3/D4). The client should render
 * its own "coming soon" state for either section while its flag is false — the same pattern the
 * Admin dashboard already uses for a KPI/chart with no data yet.
 */
export interface StudentDashboardOverview {
  user: SafeUser;
  domains: StudentDashboardDomainSummary[];
  topics: StudentDashboardTopicSummary[];
  roadmapAvailable: boolean;
  knowledgeMapAvailable: boolean;
}
