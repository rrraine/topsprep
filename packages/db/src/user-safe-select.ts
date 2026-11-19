import type { Prisma } from '../generated/prisma/client.js';

/**
 * Excludes `passwordHash` from every Prisma query touching `User` — apply this
 * explicitly rather than relying on a global default (per docs/CONVENTIONS.md §3).
 *
 * This is an allowlist, not a denylist: a column added to `User` stays invisible
 * to callers until it is listed here, which is the intended failure direction.
 * `googleId` is deliberately omitted alongside `passwordHash` — an OAuth subject is a
 * provider-issued account identifier, not profile data, and nothing user-facing
 * needs it.
 */
export const userSafeSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  schoolId: true,
  region: true,
  role: true,
  emailVerifiedAt: true,
  termsAcceptedAt: true,
  targetExamDate: true,
  customTargetExamDate: true,
  goalCompetencyLevel: true,
  studyDays: true,
  sessionLengthMinutes: true,
  firstSuggestedTopicId: true,
  studyPlanConfiguredAt: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.UserSelect;
