// MOCK: backend endpoint not built yet. Per-day study plan lessons and the weekly-focus
// breakdown have no backend support (see CLOSED_DECISIONS.md § API-ENDPOINTS, "screens with no
// backing data") — `StudyPlanOverview` (`@topsprep/types`) doesn't even carry these fields yet.
// This file is swappable for a real endpoint later without touching `study-plan/page.tsx`'s
// component layer. "Completed" state here is static sample state, not derived from any real
// session history — lessons are only ever marked done by finishing their session (Standards §S5).

export interface StudyPlanLesson {
  id: string;
  domainCode: 'M1' | 'M2' | 'M3' | 'M4';
  /** Eyebrow line above the title, e.g. "Data Understanding & Utilization"
   * (`screenshots/09-study-plan.jpg`). */
  category: string;
  title: string;
  /** The "Why: …" line (Standards §S5 session row). */
  whyText: string;
  completed: boolean;
  topicId: string | null;
}

/** Today's queue — the Day panel's session rows for the selected (today's) date. */
export const MOCK_TODAY_QUEUE: StudyPlanLesson[] = [
  {
    id: 'lesson-1',
    domainCode: 'M2',
    category: 'Data Understanding & Utilization',
    title: 'Normalization: 2NF → 3NF',
    whyText: 'Why: you missed 3 of 4 normalization items last attempt.',
    completed: false,
    topicId: 'database-design',
  },
  {
    id: 'lesson-2',
    domainCode: 'M3',
    category: 'Information Security',
    title: 'Web attacks: SQLi, XSS, CSRF',
    whyText: 'Why: security is your lowest domain at 44%.',
    completed: false,
    topicId: 'infosec-fundamentals',
  },
  {
    id: 'lesson-3',
    domainCode: 'M1',
    category: 'Software Design',
    title: 'Object-oriented design principles',
    whyText: 'Why: builds on what you finished yesterday.',
    completed: true,
    topicId: 'oop-principles',
  },
];

export interface StudyPlanDay {
  /** 0 (Mon) – 6 (Sun), matching the week strip's Mon-first order. */
  weekdayIndex: number;
  date: Date;
  lessonCount: number;
  isRestDay: boolean;
}

/**
 * Builds a Mon–Sun week of day-strip stats around `today`, so the strip always centers on
 * whatever week is actually current instead of a hardcoded date range. Sunday is a rest day;
 * every other day gets a small, deterministic lesson count (2–3) so the strip always has
 * something to show.
 */
export function mockWeekDays(referenceDate: Date): StudyPlanDay[] {
  const monday = new Date(referenceDate);
  const mondayOffset = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - mondayOffset);
  monday.setHours(0, 0, 0, 0);

  return Array.from({ length: 7 }, (_, weekdayIndex) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + weekdayIndex);
    const isRestDay = weekdayIndex === 6;
    return {
      weekdayIndex,
      date,
      lessonCount: isRestDay ? 0 : 1 + ((weekdayIndex * 7) % 3),
      isRestDay,
    };
  });
}

export interface StudyPlanWeeklyFocusSegment {
  code: 'M1' | 'M2' | 'M3' | 'M4';
  label: string;
  minutes: number;
  colorVar: string;
}

/** "This week's focus" stacked bar — minutes of study time planned per domain, weighted to weak areas. */
export const MOCK_WEEKLY_FOCUS: StudyPlanWeeklyFocusSegment[] = [
  { code: 'M3', label: 'Systems & Security', minutes: 90, colorVar: 'var(--pb-domain-sec)' },
  { code: 'M2', label: 'Data Mgmt', minutes: 60, colorVar: 'var(--pb-domain-data)' },
  { code: 'M1', label: 'Software Dev', minutes: 45, colorVar: 'var(--pb-domain-sw)' },
  { code: 'M4', label: 'IT Business', minutes: 30, colorVar: 'var(--pb-domain-biz)' },
];
