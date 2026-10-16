/** Icon variant for a top-row KPI card on the Admin dashboard. */
export type DashboardKpiIcon = 'users' | 'active-users' | 'questions' | 'review';

/** Accent color variant for a top-row KPI card on the Admin dashboard. */
export type DashboardKpiTone = 'gold' | 'indigo' | 'amber' | 'red';

/** One top-row summary card, e.g. "Total Users". */
export interface DashboardKpiCard {
  id: string;
  label: string;
  value: number;
  deltaLabel: string;
  icon: DashboardKpiIcon;
  tone: DashboardKpiTone;
}

/** One point on the User Growth / Weekly Sessions charts. */
export interface DashboardChartPoint {
  label: string;
  value: number;
}

/** One row of the Content Distribution breakdown, one per competency domain topic. */
export interface DashboardTopicDistribution {
  /** The syllabus topic's id — unique, unlike `topic` (see below). */
  id: string;
  /** Display label. Topic names repeat across the syllabus (e.g. "Requirements Management" is in
   *  both M1 and M4), so a repeated name carries its syllabus number: "Requirements Management
   *  (1.4.1)". */
  topic: string;
  count: number;
}

/** Icon variant for a Recent Activity feed entry. */
export type DashboardActivityIcon = 'assessment' | 'content' | 'user' | 'review';

/** One entry in the Recent Activity feed. */
export interface DashboardActivityItem {
  id: string;
  icon: DashboardActivityIcon;
  title: string;
  subtitle: string;
  timestamp: string;
}

/** One bottom-row secondary stat, e.g. "Mock Exam Questions". */
export interface DashboardQuickStat {
  id: string;
  label: string;
  value: string;
  sublabel: string;
  actionLabel?: string;
}

/** Full payload for the Admin dashboard overview endpoint. */
export interface AdminDashboardOverview {
  kpis: DashboardKpiCard[];
  userGrowth: DashboardChartPoint[];
  weeklySessions: DashboardChartPoint[];
  contentDistribution: DashboardTopicDistribution[];
  recentActivity: DashboardActivityItem[];
  quickStats: DashboardQuickStat[];
}
