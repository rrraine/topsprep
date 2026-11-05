import type { TopcitModuleCode } from './student-dashboard.interface.js';

/** "Your Priority" card at the top of the Study Plan page. */
export interface StudyPlanPriority {
  /** The recommended topic's id — starts a one-topic TARGETED practice session.
   *  `null` alongside `topicName`. */
  topicId: string | null;
  /** e.g. "Networking Fundamentals". `null` until there's a personalized recommendation. */
  topicName: string | null;
  /** e.g. "M3 · Systems Architecture & Information Security". `null` alongside `topicName`. */
  moduleLabel: string | null;
  /** The recommended topic's domain code, e.g. "M3" — pairs with `topicId` to build that
   *  practice session's `PracticeConfig`. `null` alongside `topicId`. */
  domainCode: TopcitModuleCode | null;
  /** `null` renders "—" instead of a mock competency percentage. */
  competencyPercent: number | null;
  /** e.g. "Recommended because this is currently one of your weakest areas." */
  reasonText: string | null;
  recommendedTopicCount: number;
  estimatedMinutes: number;
}

/** One of the four "TOPCIT Syllabus" module summary cards. */
export interface StudyPlanModuleSummary {
  code: TopcitModuleCode;
  name: string;
  questionsCompleted: number;
  questionsTotal: number;
}

export type StudyPlanTopicStatus = 'not-started' | 'developing' | 'strong' | 'priority';

/** One row in the expandable topic list. */
export interface StudyPlanTopic {
  id: string;
  /** e.g. "Networking Fundamentals". Static syllabus reference data. */
  name: string;
  moduleCode: TopcitModuleCode;
  /** Always `'not-started'` until the knowledge-tracing engine has assessment data for the student. */
  status: StudyPlanTopicStatus;
  /** `null` until the student has attempted at least one item on this topic. */
  competencyPercent: number | null;
}

/**
 * Full payload for the Study Plan overview endpoint. Topic *names* and module summaries are
 * largely static syllabus/content-bank facts, but every per-student figure — the
 * priority recommendation, competency percentages, questions-completed counts, and topic
 * statuses — defaults to null/zero/"not-started" (see `EMPTY_STUDY_PLAN_OVERVIEW` in
 * `apps/student/lib/study-plan-api.ts`) until the diagnostic assessment and adaptive engine
 * (SRS UC-2.1 / UC-4.1) produce real data.
 */
/** One row of the Day panel's session queue (Standards §S5). */
export interface StudyPlanLesson {
  id: string;
  domainCode: TopcitModuleCode;
  /** Eyebrow line above the title, e.g. "Data Understanding & Utilization". */
  category: string;
  title: string;
  /** The "Why: …" line. */
  whyText: string;
  /** Finishing a real Study Area session on this topic today is the only way this flips true. */
  completed: boolean;
  topicId: string | null;
}

/** "This week's focus" stacked-bar segment — planned minutes per domain, weighted to weak areas. */
export interface StudyPlanWeeklyFocusSegment {
  code: TopcitModuleCode;
  label: string;
  minutes: number;
}

/** The "My plan" card's editable preferences (Standards: My plan, v4.1). Stored on the user
 *  profile, not derived — `studyDays`/`sessionLengthMinutes` are pure scheduling preferences, with
 *  no effect yet on the roadmap's actual lesson-queueing algorithm (`weekdayLessonCount`/
 *  `todayQueue` are unaffected by them). `targetExamDate` duplicates `StudentProfileExamGoal`'s
 *  field — same underlying column, exposed here too so the card can show/edit it without a second
 *  fetch. */
export interface StudyPlanPreferences {
  /** Monday-first (index 0 = Monday ... 6 = Sunday). Always has at least one `true` entry. */
  studyDays: boolean[];
  /** One of 15/30/45/60. */
  sessionLengthMinutes: number;
  /** `YYYY-MM-DD`, or `null` if the student hasn't set one. */
  targetExamDate: string | null;
}

export interface StudyPlanOverview {
  priority: StudyPlanPriority;
  moduleSummaries: StudyPlanModuleSummary[];
  topics: StudyPlanTopic[];
  /** Total questions across the whole syllabus content bank. */
  totalQuestions: number;
  /** Total achievable points across the whole syllabus content bank. */
  totalPoints: number;
  /** Today's recommended session queue — the same topics driving `priority`, reshaped into
   *  lesson rows. Empty once the student has finished every recommended topic for today. */
  todayQueue: StudyPlanLesson[];
  /** Recommended lesson count for a non-rest weekday, same every week (not day-specific) — the
   *  week strip's Sunday is always a rest day regardless of this value. */
  weekdayLessonCount: number;
  weeklyFocus: StudyPlanWeeklyFocusSegment[];
  studyPlanPreferences: StudyPlanPreferences;
}
