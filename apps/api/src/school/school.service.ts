import { Injectable, NotFoundException } from '@nestjs/common';
import { ReviewStatus } from '@topsprep/db';
import {
  FUZZY_MATCH_THRESHOLD,
  levenshteinDistance,
  normalizeSchoolName,
  type SchoolSuggestion,
} from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';

export type { SchoolSuggestion };

/** Returned by `listPendingSchools` — the deferred admin review page's eventual list source. */
export interface PendingSchool {
  id: string;
  name: string;
  createdAt: Date;
}

/** Resolve an existing `School` by id, or a raw typed name (manual/fallback entry). */
export type ResolveSchoolInput = { schoolId: string } | { schoolName: string };

const MAX_SUGGESTIONS = 8;
const NO_PARTIAL_MATCH = 3;

/**
 * @description How well a typed fragment matches a school's normalized name, lower is better:
 * 0 name starts with it, 1 a word in the name starts with it, 2 every typed word appears
 * somewhere in the name, `NO_PARTIAL_MATCH` otherwise. Lets the dropdown narrow as the student
 * types instead of waiting for a near-complete name.
 */
export function partialMatchTier(query: string, name: string): number {
  if (name.startsWith(query)) return 0;
  if (name.split(' ').some((word) => word.startsWith(query)) || name.includes(` ${query}`))
    return 1;
  const tokens = query.split(' ').filter(Boolean);
  if (tokens.length > 0 && tokens.every((token) => name.includes(token))) return 2;
  return NO_PARTIAL_MATCH;
}

/**
 * @description Internal-only — owns the `schools` table (admin-curated school listing, replacing
 * the old free-text `User.school`). Called by `auth/` (resolving a profile update's school pick
 * into a `schoolId`) and `student/` (the onboarding/profile suggest endpoint). Matching is
 * deliberately deterministic, no AI: `normalizeSchoolName` (@topsprep/types) for exact-canonical
 * lookup, then `levenshteinDistance` (@topsprep/types, also used by content-bank's short-answer
 * grading) for fuzzy ranking against `APPROVED` schools only — a still-`PENDING`/`REJECTED` name
 * is never suggested to other students.
 *
 * `listPendingSchools`/`approveSchool`/`rejectSchool` are provisioned for the admin review page
 * this ticket deliberately defers — nothing calls them yet.
 */
@Injectable()
export class SchoolService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * @description Ranked suggestions for a partial school name: a blank query returns the first
   * few `APPROVED` schools alphabetically; an exact normalized match short-circuits
   * (deterministic, no ranking needed); otherwise the top `APPROVED` matches above
   * `FUZZY_MATCH_THRESHOLD`, closest first.
   */
  async suggest(query: string): Promise<SchoolSuggestion[]> {
    const trimmed = query.trim();
    // Blank query: a starter list (alphabetical `APPROVED` schools) so the field opens like the
    // Region dropdown does on focus, before anything is typed.
    if (trimmed.length === 0) {
      return this.prisma.school.findMany({
        where: { status: ReviewStatus.APPROVED },
        orderBy: { name: 'asc' },
        take: MAX_SUGGESTIONS,
        select: { id: true, name: true },
      });
    }
    const normalizedQuery = normalizeSchoolName(trimmed);

    const exact = await this.prisma.school.findUnique({
      where: { normalizedName: normalizedQuery },
      select: { id: true, name: true },
    });
    if (exact) return [exact];

    const approved = await this.prisma.school.findMany({
      where: { status: ReviewStatus.APPROVED },
      select: { id: true, name: true, normalizedName: true },
    });

    return (
      approved
        .map((school) => ({
          id: school.id,
          name: school.name,
          tier: partialMatchTier(normalizedQuery, school.normalizedName),
          similarity:
            1 -
            levenshteinDistance(normalizedQuery, school.normalizedName) /
              Math.max(normalizedQuery.length, school.normalizedName.length),
        }))
        // A partial name ("cebu inst") must match as it is typed; the fuzzy floor alone only
        // passes near-complete names, so it now just catches typos.
        .filter(
          (school) => school.tier < NO_PARTIAL_MATCH || school.similarity >= FUZZY_MATCH_THRESHOLD,
        )
        .sort(
          (a, b) => a.tier - b.tier || b.similarity - a.similarity || a.name.localeCompare(b.name),
        )
        .slice(0, MAX_SUGGESTIONS)
        .map(({ id, name }) => ({ id, name }))
    );
  }

  /** The display name for an already-resolved `schoolId` (Account › Profile, Dashboard reads). */
  async getSchoolById(id: string): Promise<SchoolSuggestion | null> {
    return this.prisma.school.findUnique({ where: { id }, select: { id: true, name: true } });
  }

  /**
   * @description Resolves a profile update's school pick into a `schoolId`. Given `schoolId`,
   * just verifies the row exists (any status — a student may still be linked to their own
   * `PENDING` submission) and returns it unchanged. Given `schoolName` (manual/fallback entry,
   * expected non-blank — callers clear `schoolId` separately for blank/`null`): an exact
   * normalized match reuses that row (even someone else's still-`PENDING` submission, same
   * canonical name); no match creates a new `PENDING` row — this *is* the "send it to the admin
   * for review" fallback, no separate request table needed.
   */
  async resolveForUser(input: ResolveSchoolInput): Promise<string> {
    if ('schoolId' in input) {
      const school = await this.prisma.school.findUnique({
        where: { id: input.schoolId },
        select: { id: true },
      });
      if (!school) throw new NotFoundException('School not found');
      return school.id;
    }

    const name = input.schoolName.trim();
    const normalizedName = normalizeSchoolName(name);

    const existing = await this.prisma.school.findUnique({
      where: { normalizedName },
      select: { id: true },
    });
    if (existing) return existing.id;

    const created = await this.prisma.school.create({
      data: { name, normalizedName, status: ReviewStatus.PENDING },
      select: { id: true },
    });
    return created.id;
  }

  /** Not wired to any route yet — provisioned for the deferred admin review page. */
  listPendingSchools(): Promise<PendingSchool[]> {
    return this.prisma.school.findMany({
      where: { status: ReviewStatus.PENDING },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true, createdAt: true },
    });
  }

  /** Not wired to any route yet — provisioned for the deferred admin review page. */
  async approveSchool(id: string): Promise<void> {
    const result = await this.prisma.school.updateMany({
      where: { id, status: ReviewStatus.PENDING },
      data: { status: ReviewStatus.APPROVED },
    });
    if (result.count === 0) throw new NotFoundException('Pending school not found');
  }

  /** Not wired to any route yet — provisioned for the deferred admin review page. */
  async rejectSchool(id: string): Promise<void> {
    const result = await this.prisma.school.updateMany({
      where: { id, status: ReviewStatus.PENDING },
      data: { status: ReviewStatus.REJECTED },
    });
    if (result.count === 0) throw new NotFoundException('Pending school not found');
  }
}
