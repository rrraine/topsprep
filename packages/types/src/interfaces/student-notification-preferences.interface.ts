/** Account Settings' Notifications tab (S14) — Student-only (see `StudentNotificationPreference`
 *  in `schema.prisma`; Admin Profile's identical gap, docs/TO-RESOLVE.md #40, stays separate). */
export interface StudentNotificationPreferences {
  studyReminders: boolean;
  weeklyProgressReport: boolean;
  newQuestionSets: boolean;
  /** 24h "HH:mm". */
  reminderTime: string;
  /** 0 (Mon) – 6 (Sun), matching the spec's "M T W T F S S" day pills. */
  reminderDays: number[];
}

export const DEFAULT_STUDENT_NOTIFICATION_PREFERENCES: StudentNotificationPreferences = {
  studyReminders: true,
  weeklyProgressReport: true,
  newQuestionSets: false,
  reminderTime: '20:00',
  reminderDays: [0, 1, 2, 3, 4],
};
