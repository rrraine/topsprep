import type { Role } from '../types/role.type.js';

// Mirrors userSafeSelect (packages/db) — passwordHash is never part of this shape.
export interface SafeUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  /** FK to the admin-curated `School` table — `null` until set/skipped. Resolve the display name
   *  via `SchoolService`/the `schoolRef` relation; this interface only carries the id. */
  schoolId: string | null;
  /** A `PH_REGIONS` code — `null` until set. */
  region: string | null;
  role: Role;
  /** When the student accepted the Terms & Conditions — `null` until they do (per account). */
  termsAcceptedAt: Date | null;
  targetExamDate: Date | null;
  goalCompetencyLevel: number | null;
  /** Monday-first (index 0 = Monday ... 6 = Sunday). Study Plan's "My plan" card. */
  studyDays: boolean[];
  sessionLengthMinutes: number;
  /** `null` until the student first saves their study plan (still on the every-day / 30 min defaults). */
  studyPlanConfiguredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
