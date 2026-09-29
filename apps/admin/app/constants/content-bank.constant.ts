import type { FilterGroup } from '@topsprep/ui';

/**
 * Path of the Content Bank list endpoint, relative to `API_BASE_URL`. `content-bank/` stays
 * internal-only (no controller of its own, per CLAUDE.md's module map) — this route lives on
 * `AdminController` (`apps/api/src/admin/`), which calls into `ContentBankService`. Guarded by
 * `JwtAuthGuard`/`RolesGuard('ADMIN')` — `content-bank-api.ts` attaches the `Authorization`
 * header via `@topsprep/ui/auth-token`; see `docs/API-ENDPOINTS.md` for the query params.
 */
export const CONTENT_BANK_ITEMS_ENDPOINT = '/admin/content-bank/items';

/**
 * Filter groups for the "Filter by" popover. Topic mirrors the dashboard's Content Distribution
 * breakdown (same seven competency-domain topics); Type/Difficulty/Status mirror
 * `ContentBankItemType` / `ContentBankDifficulty` / `ContentBankStatus` from `@topsprep/types`.
 */
export const CONTENT_BANK_FILTER_GROUPS: FilterGroup[] = [
  {
    id: 'topic',
    label: 'Topic',
    options: [
      { value: 'SW Development', label: 'SW Development' },
      { value: 'Data Structures & Algo', label: 'Data Structures & Algo' },
      { value: 'Database Design', label: 'Database Design' },
      { value: 'Network & Security', label: 'Network & Security' },
      { value: 'Software Engineering', label: 'Software Engineering' },
      { value: 'Math for Computing', label: 'Math for Computing' },
      { value: 'AI & Machine Learning', label: 'AI & Machine Learning' },
    ],
  },
  {
    id: 'type',
    label: 'Type',
    options: [
      { value: 'multiple-choice', label: 'Multiple Choice' },
      { value: 'short-answer', label: 'Short Answer' },
      { value: 'description', label: 'Description' },
      { value: 'coding', label: 'Coding' },
      { value: 'diagramming', label: 'Diagramming' },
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

/** Topic options for the Add Question modal — the same seven competency domains as the filter. */
export const CONTENT_BANK_TOPICS: string[] =
  CONTENT_BANK_FILTER_GROUPS.find((group) => group.id === 'topic')?.options.map(
    (option) => option.value,
  ) ?? [];
