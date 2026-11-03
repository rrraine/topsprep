import type { Role } from '../types/role.type.js';

// Mirrors userSafeSelect (packages/db) — passwordHash is never part of this shape.
export interface SafeUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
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
