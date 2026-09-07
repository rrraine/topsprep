import type { DashboardChartPoint } from './admin-dashboard.interface.js';
import type { UserManagementLevel } from './user-management.interface.js';

export type UserProfileAccountStatus = 'active' | 'suspended';

/** Identity + status fields shown in the Single User Profile page's header card. */
export interface UserProfileHeader {
  id: string;
  name: string;
  email: string;
  studentId: string;
  program: string;
  /** e.g. "3rd Year" — empty string when not on record. */
  year: string;
  level: UserManagementLevel | null;
  status: UserProfileAccountStatus;
  /** Pre-formatted, e.g. "Feb 3, 2026". */
  enrolledLabel: string;
  /** Pre-formatted relative time, e.g. "2h ago". */
  lastActiveLabel: string;
}

/** The 7-stat summary row beneath the header card. */
export interface UserProfileStats {
  preTestScore: number;
  currentScore: number;
  scoreGain: number;
  sessions: number;
  mockExams: number;
  roadmapPercent: number;
  activeWeeks: number;
  totalWeeks: number;
}

/** One competency domain's mastery score (0-100) — drives both the radar chart and the bar list beneath it. */
export interface UserProfileDomainScore {
  domain: string;
  score: number;
}

/** One competency domain's Study Roadmap completion, e.g. "SW Dev: 28/30". */
export interface UserProfileRoadmapDomain {
  domain: string;
  completed: number;
  total: number;
}

/** One entry in the Score Trajectory card's "recent history" list beneath the chart. */
export interface UserProfileScoreHistoryEntry {
  label: string;
  score: number;
  /** `null` for the oldest entry in the list — there's nothing before it to diff against. */
  delta: number | null;
}

/** One entry in the Recent Sessions list — a week's exam result (if any) and session count. */
export interface UserProfileRecentSession {
  week: string;
  sessionCount: number;
  examScore: number | null;
}

/** One bar in the Weekly Activity list. */
export interface UserProfileWeeklyActivity {
  week: string;
  sessionCount: number;
  examScore: number | null;
}

/** Label/value rows in the Study Information card. */
export interface UserProfileStudyInfo {
  assessmentStatus: string;
  overallReadinessLabel: string;
  /** e.g. "52 → 91 (+39)". */
  scoreGainLabel: string;
  /** e.g. "8 of 8 weeks". */
  activeWeeksLabel: string;
  /** e.g. "Active today". */
  studyStreakLabel: string;
  /** e.g. "63 sessions". */
  totalSessionsLabel: string;
}

/** Full payload for one student's Single User Profile page. */
export interface UserProfileDetail {
  header: UserProfileHeader;
  stats: UserProfileStats;
  domainScores: UserProfileDomainScore[];
  strengths: string[];
  focusAreas: string[];
  scoreTrajectory: DashboardChartPoint[];
  scoreHistory: UserProfileScoreHistoryEntry[];
  roadmapProgress: UserProfileRoadmapDomain[];
  studyInfo: UserProfileStudyInfo;
  recentSessions: UserProfileRecentSession[];
  weeklyActivity: UserProfileWeeklyActivity[];
}
