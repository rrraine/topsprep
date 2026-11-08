// Notification preferences, report-a-problem and account deletion are now real (`account-api.ts`,
// backed by `/student/notifications/preferences`, `/student/report-problem`, `/auth/account`).
// This file keeps only the CSV export, which has no real "scores, sessions and study plan" export
// endpoint yet — it's built client-side from data the profile overview already has.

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
  goalCompetencyLevel: number | null;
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
    rows.goalCompetencyLevel ?? '',
  ]);
  return `${header}\n${row}\n`;
}
