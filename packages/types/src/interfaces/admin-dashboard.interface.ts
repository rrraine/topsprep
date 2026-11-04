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

/** The three summary cards at the top of the Admin dashboard. */
export interface AdminDashboardSummary {
  students: {
    /** Registered student accounts. */
    total: number;
    /** Students who started a practice session this Monday–Sunday study week. */
    activeThisWeek: number;
    /** Students with answer-backed mastery estimates, which is what the roadmap is built from. */
    withRoadmap: number;
  };
  questionBank: {
    /** Practice items live in the Content Bank. */
    published: number;
    /** Items eligible for Mock Exam papers. */
    mockExamPool: number;
    /** Mock Exams submitted this study week. */
    mockExamsThisWeek: number;
  };
  review: {
    /** AI-drafted items waiting in the review queue. */
    pending: number;
  };
  /** Completed practice sessions per registered student, all time. */
  avgSessionsPerStudent: number;
}

/** Weak / Building / Strong label for a mastery estimate (see `MASTERY_BAND_THRESHOLDS`). */
export type MasteryBand = 'weak' | 'building' | 'strong';

/** How many students fall in each mastery band. */
export interface MasteryBandCounts {
  weak: number;
  building: number;
  strong: number;
}

/** One TOPCIT module's (syllabus Area's) split across all students who practiced in it. */
export interface StudentMasteryModule {
  /** Syllabus Area code, e.g. `M1`. */
  code: string;
  name: string;
  /** Students with answer-backed estimates in this module. Each is banded by the average of their
   *  topic estimates here. */
  studentCount: number;
  /** `null` while `studentCount` is below `MIN_STUDENTS_FOR_COHORT_STATS`. */
  bands: MasteryBandCounts | null;
}

/** One syllabus topic's split across all students who practiced it. */
export interface StudentMasteryTopic {
  id: string;
  /** Official syllabus code, e.g. `1.2.1.1`. */
  code: string;
  name: string;
  /** Code of the module (Area) the topic belongs to. */
  moduleCode: string;
  studentCount: number;
  /** `null` while `studentCount` is below `MIN_STUDENTS_FOR_COHORT_STATS`. */
  bands: MasteryBandCounts | null;
  /** Practice items for this topic in the Content Bank. */
  itemCount: number;
}

/**
 * Where students are weak and strong, across everyone, never per student. Built from
 * answer-backed `masteryEstimate`s only.
 */
export interface StudentMasteryOverview {
  /** Students with any answer-backed estimate. */
  totalStudents: number;
  /** Every module, in syllabus order, even ones with no data yet. */
  modules: StudentMasteryModule[];
  /** Every topic, in syllabus order, even ones with no data yet. */
  topics: StudentMasteryTopic[];
}

/** Full payload for the Admin dashboard overview endpoint. */
export interface AdminDashboardOverview {
  summary: AdminDashboardSummary;
  userGrowth: DashboardChartPoint[];
  weeklySessions: DashboardChartPoint[];
  contentDistribution: DashboardTopicDistribution[];
  recentActivity: DashboardActivityItem[];
  studentMastery: StudentMasteryOverview;
}
