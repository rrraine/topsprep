import type { Role } from '../types/role.type.js';

// Mirrors userSafeSelect (packages/db) — password is never part of this shape.
export interface SafeUser {
  id: string;
  email: string;
  /** Null until set — captured at sign-up (optional) or via the Profile page. */
  firstName: string | null;
  lastName: string | null;
  /** The school the student entered, as typed (trimmed) — `null` until set. */
  school: string | null;
  /** A `PH_REGIONS` code — `null` until set. */
  region: string | null;
  role: Role;
  targetExamDate: Date | null;
  goalCompetencyLevel: number | null;
  /** Monday-first (index 0 = Monday ... 6 = Sunday). Study Plan's "My plan" card. */
  studyDays: boolean[];
  sessionLengthMinutes: number;
  createdAt: Date;
  updatedAt: Date;
}
