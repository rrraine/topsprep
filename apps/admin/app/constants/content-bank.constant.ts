import type { FilterGroup } from '@topsprep/ui';
import type {
  ContentBankDifficulty,
  ContentBankItemType,
  ContentBankStatus,
  PerformanceSubtype,
  SyllabusTaxonomyArea,
} from '@topsprep/types';

/**
 * Path of the Content Bank list endpoint, relative to `API_BASE_URL`. `content-bank/` stays
 * internal-only (no controller of its own, per CLAUDE.md's module map) — this route lives on
 * `AdminController` (`apps/api/src/admin/`), which calls into `ContentBankService`. Guarded by
 * `JwtAuthGuard`/`RolesGuard('ADMIN')` — `content-bank-api.ts` attaches the `Authorization`
 * header via `@topsprep/ui/auth-token`; see `docs/API-ENDPOINTS.md` for the query params.
 */
export const CONTENT_BANK_ITEMS_ENDPOINT = '/admin/content-bank/items';

/**
 * Filter groups for the "Filter by" popover, minus Topic — Type/Difficulty/Status mirror
 * `ContentBankItemType` / `ContentBankDifficulty` / `ContentBankStatus` from `@topsprep/types`.
 * Topic isn't a fixed list (391 real syllabus Topics, fetched from the backend, same taxonomy the
 * Add Question modal's cascading selector uses) — `buildTopicFilterGroup` builds it dynamically
 * and the Content Bank page prepends it to this array before handing it to `FilterPopover`.
 */
export const CONTENT_BANK_FILTER_GROUPS: FilterGroup[] = [
  {
    id: 'type',
    label: 'Question Type',
    options: [
      { value: 'multiple-choice', label: 'MCQ' },
      { value: 'short-answer', label: 'Short Answer' },
      { value: 'description', label: 'Description' },
      { value: 'performance', label: 'Performance' },
    ],
  },
  {
    id: 'difficulty',
    label: 'Difficulty',
    options: [
      { value: 'easy', label: 'Easy' },
      { value: 'medium', label: 'Medium' },
      { value: 'hard', label: 'Hard' },
    ],
  },
  {
    id: 'status',
    label: 'Status',
    options: [
      { value: 'published', label: 'Published' },
      { value: 'draft', label: 'Draft' },
      { value: 'under-review', label: 'Under Review' },
    ],
  },
];

/**
 * @description Flattens the Area → Section → Subsection → Topic tree down to one Topic-filter
 * option per distinct Topic *name*, sorted alphabetically — filtering happens by `item.topic`
 * (a name string on the Content Bank row, see `ContentBankItem`), not by id, so the couple of
 * names that repeat across different Subsections (e.g. "Requirements Management") collapse into
 * one option here; selecting it matches every item under either real Topic row.
 * @param taxonomy - The tree `fetchSyllabusTaxonomy` returns — pass `[]` while it's still loading.
 */
export function buildTopicFilterGroup(taxonomy: SyllabusTaxonomyArea[]): FilterGroup {
  const names = new Set<string>();
  for (const area of taxonomy) {
    for (const section of area.sections) {
      for (const subsection of section.subsections) {
        for (const topic of subsection.topics) {
          names.add(topic.name);
        }
      }
    }
  }
  const options = [...names]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({
      value: name,
      label: name,
    }));
  return { id: 'topic', label: 'Topic', options };
}

/** Statuses an Admin reviewer can add or import a question as. Publishing needs a second
 *  person's approval in the Review queue, so it isn't one of them. */
export const REVIEWER_AUTHORING_STATUSES: ContentBankStatus[] = ['draft', 'under-review'];

/** Status names as admins see them, and the chip tone each uses (published reads as "done"). */
export const QUESTION_STATUS_META: Record<
  ContentBankStatus,
  { label: string; tone: 'strong' | 'neutral' | 'ink' }
> = {
  published: { label: 'Published', tone: 'strong' },
  'under-review': { label: 'Under review', tone: 'ink' },
  draft: { label: 'Draft', tone: 'neutral' },
};

/**
 * The button that moves a question to each status, from the View question modal. Publishing from
 * Under review is an approval by a second admin, so it says so.
 */
export const QUESTION_STATUS_ACTION: Record<ContentBankStatus, string> = {
  'under-review': 'Send for review',
  draft: 'Move back to draft',
  published: 'Approve & publish',
};

export const QUESTION_TYPE_LABEL: Record<ContentBankItemType, string> = {
  'multiple-choice': 'Multiple choice',
  'short-answer': 'Short answer',
  description: 'Description',
  performance: 'Performance',
};

export const PERFORMANCE_SUBTYPE_LABEL: Record<PerformanceSubtype, string> = {
  CODING: 'Coding',
  UML_DIAGRAM: 'UML / diagram',
  CASE_ANALYSIS: 'Case analysis',
};

export const QUESTION_DIFFICULTY_LABEL: Record<ContentBankDifficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};
