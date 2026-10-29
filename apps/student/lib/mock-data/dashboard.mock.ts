// MOCK: backend endpoint not built yet. `student/dashboard/overview` (see
// `app/constants/dashboard.constant.ts`) 404s until the `student/` module implements it, so
// `useStudentDashboardOverview` falls back to this populated sample payload instead of
// `EMPTY_STUDENT_DASHBOARD_OVERVIEW` — every widget on the dashboard gets something to show
// rather than a wall of zero states. Matches `StudentDashboardOverview` exactly, so swapping in
// the real endpoint later is a one-line change in `dashboard-api.ts`, not a component rewrite.

import type { StudentDashboardOverview } from '@topsprep/types';

export const MOCK_STUDENT_DASHBOARD_OVERVIEW: StudentDashboardOverview = {
  daysUntilExam: 42,
  goal: {
    levelLabel: 'Level 3 — Competent',
    currentPoints: 640,
    targetPoints: 1000,
    pointsToNextLevel: 110,
  },
  mission: {
    topicId: 'networking-fundamentals',
    moduleLabel: 'M3 · Networking Fundamentals',
    isPriority: true,
    description: 'Finish 8 practice items on subnetting and routing basics.',
    reasonText: 'Recommended because M3 is currently your weakest area.',
    activityCount: 8,
    estimatedMinutes: 20,
  },
  weeklyProgress: {
    daysStudied: 4,
    totalDaysInWeek: 7,
    questionsPracticed: 57,
    accuracyPercent: 72,
    days: [
      { label: 'M', active: true },
      { label: 'T', active: true },
      { label: 'W', active: false },
      { label: 'T', active: true },
      { label: 'F', active: true },
      { label: 'S', active: false },
      { label: 'S', active: false },
    ],
  },
  countdown: {
    days: 42,
    hours: 11,
    minutes: 30,
    examDateLabel: 'December 10, 2026',
    goalLevelLabel: 'Level 3 — Competent',
  },
  streak: {
    currentStreakDays: 6,
    activeDaysThisWeek: 4,
    heatmap: Array.from({ length: 7 }, (_, week) =>
      Array.from({ length: 7 }, (_, day) => (week + day) % 4),
    ),
    hasData: true,
  },
  competencyProfile: {
    modules: [
      { code: 'M1', label: 'Software Dev', percent: 78, baselinePercent: 60, status: 'best' },
      { code: 'M2', label: 'Data Management', percent: 65, baselinePercent: 50, status: 'none' },
      {
        code: 'M3',
        label: 'Systems & Security',
        percent: 42,
        baselinePercent: 38,
        status: 'focus',
      },
      { code: 'M4', label: 'IT Business', percent: 70, baselinePercent: 55, status: 'none' },
    ],
    targetPercent: 70,
    focusModuleLabel: 'M3 — Systems & Security',
    strongestModuleLabel: 'M1 — Software Dev',
  },
};
