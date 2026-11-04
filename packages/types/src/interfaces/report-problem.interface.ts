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

/** Payload for `POST /student/report-problem` — a store-only support ticket, no triage workflow
 *  (see `ReportedProblem` in `schema.prisma`). */
export interface ReportProblemPayload {
  type: ReportProblemType;
  page: string;
  description: string;
}
