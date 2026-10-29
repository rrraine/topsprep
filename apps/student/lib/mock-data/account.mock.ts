// MOCK: Settings/Account screens the backend has no field or endpoint for yet (reminder prefs,
// report-a-problem, data export, account deletion). See CLOSED_DECISIONS.md § API-ENDPOINTS
// ("screens with no backing data") — these are typed and swappable for a real endpoint later;
// nothing here persists across a reload. Kept deliberately local to the student app rather than
// in `@topsprep/types`, since these shapes haven't been reviewed by backend and aren't yet "the
// contract backend devs should target" the way the other `*.interface.ts` files are.

export interface StudentNotificationPreferences {
  studyReminders: boolean;
  weeklyProgressReport: boolean;
  newQuestionSets: boolean;
  /** 24h "HH:mm". */
  reminderTime: string;
  /** 0 (Mon) – 6 (Sun), matching the spec's "M T W T F S S" day pills. */
  reminderDays: number[];
}

export const DEFAULT_NOTIFICATION_PREFERENCES: StudentNotificationPreferences = {
  studyReminders: true,
  weeklyProgressReport: true,
  newQuestionSets: false,
  reminderTime: '20:00',
  reminderDays: [0, 1, 2, 3, 4],
};

export type ReportProblemType = 'bug' | 'wrong-answer' | 'content-issue' | 'account' | 'other';

export const REPORT_PROBLEM_TYPES: Array<{ id: ReportProblemType; label: string }> = [
  { id: 'bug', label: 'Bug' },
  { id: 'wrong-answer', label: 'Wrong answer' },
  { id: 'content-issue', label: 'Content issue' },
  { id: 'account', label: 'Account' },
  { id: 'other', label: 'Other' },
];

/** The page select's options. SCREEN_SPECS §S14 drops the prototype's "Browse" entry. */
export const REPORT_PROBLEM_PAGES = [
  'Dashboard',
  'Study plan',
  'Library',
  'Review',
  'Mock Exam',
  'Progress',
  'Settings',
  'Other',
] as const;

export interface ReportProblemPayload {
  type: ReportProblemType;
  page: string;
  description: string;
}

/** Pretends to send the report. Always "succeeds" after a short delay — there's no backend
 * endpoint yet (`review-queue/` isn't the right owner either; this is a support/ops concern).
 * Takes the real payload shape so swapping in a real endpoint later is a one-line change here,
 * even though nothing in this stub reads it. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- shape kept for the real endpoint later
export async function submitProblemReportMock(payload: ReportProblemPayload): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 500));
}

/** Pretends to delete the account. Never actually called destructively — the confirmation dialog
 * is real, this stub just lets the UI be built ahead of the real endpoint. */
export async function deleteAccountMock(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 500));
}

function toCsvRow(values: Array<string | number>): string {
  return values.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',');
}

/** Builds a minimal CSV from whatever the profile overview already has client-side (no real
 * "scores, sessions and study plan" export endpoint exists yet — Settings §S14). Good enough to
 * give the button a real file to download instead of a no-op. */
export function buildStudyDataCsv(rows: {
  memberSinceLabel: string | null;
  studyStreakDays: number;
  sessionCount: number;
  targetExamDate: string | null;
  goalLevel: number | null;
}): string {
  const header = toCsvRow([
    'Member since',
    'Study streak (days)',
    'Sessions completed',
    'Target exam date',
    'Goal level',
  ]);
  const row = toCsvRow([
    rows.memberSinceLabel ?? '',
    rows.studyStreakDays,
    rows.sessionCount,
    rows.targetExamDate ?? '',
    rows.goalLevel ?? '',
  ]);
  return `${header}\n${row}\n`;
}
