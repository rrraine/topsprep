/**
 * Fields Auth is expected to eventually own. `email` can source from `SafeUser.email` once a
 * real "current user" fetch exists on the frontend; `firstName`/`lastName` currently have NO
 * backend field at all — `SafeUser` (packages/types/interfaces/safe-user.interface.ts) only has
 * `id`/`email`/`role`/timestamps, no name. All three stay `null` until that's addressed — see the
 * README note filed against this ticket for the Auth team.
 */
export interface StudentProfileIdentity {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
}

/** Profile header's stat row. */
export interface StudentProfileStats {
  studyStreakDays: number;
  sessionCount: number;
  /** Pre-formatted, e.g. "Aug 2026". `null` until account-creation date is available here. */
  memberSinceLabel: string | null;
}

/**
 * Full payload for the Student profile overview endpoint. `program`/`university` (e.g.
 * "BSCS 3-A" / "University of Santo Tomas") have no backend field yet either — same story as
 * `firstName`/`lastName`. Student ID, Course, and Year & Section are intentionally NOT part of
 * this contract: per the ticket, those fields have no backend source at all right now and are
 * purely local, user-editable form state on the page itself.
 */
export interface StudentProfileOverview {
  identity: StudentProfileIdentity;
  program: string | null;
  university: string | null;
  stats: StudentProfileStats;
}
