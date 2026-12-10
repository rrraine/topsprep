import type { LibraryQuestionType } from '@topsprep/types';
import type { LibraryTypeFilter } from '../../lib/library-filter';

/**
 * Path of the Library overview endpoint, relative to `API_BASE_URL`. Owned by `student/`
 * (`apps/api/src/student/student.controller.ts#getLibraryOverview`) — returns the whole
 * published question bank, syllabus-ordered, with this student's own mastery and per-item last
 * result. See `LibraryOverview` in `@topsprep/types` for the exact response shape.
 */
export const LIBRARY_OVERVIEW_ENDPOINT = '/student/library';

/**
 * Path builder for one Topic's paginated question-list endpoint
 * (`apps/api/src/student/student.controller.ts#getLibraryTopicQuestions`), fetched a page at a
 * time once a Subtopic card is expanded and no search/type filter is active — see `SubtopicCard`.
 */
export function libraryTopicQuestionsEndpoint(topicId: string): string {
  return `/student/library/topics/${topicId}/questions`;
}

/** Rows fetched per page under an expanded Subtopic card — mirrors the old client-side "show 10,
 *  scroll for the rest" cap (`VISIBLE_QUESTION_COUNT`) this pagination replaces, so the default
 *  view looks the same as before. */
export const LIBRARY_TOPIC_QUESTIONS_PAGE_SIZE = 10;

/**
 * Display labels for `LibraryQuestionType` (docs/UI Design Standards.md §6A — "Multiple choice ·
 * Short answer · Descriptive", used verbatim per AGENT_INSTRUCTIONS' "copy is final"; `Performance`
 * was cut along with the type itself, and `Critical Thinking` matches the label used elsewhere,
 * e.g. `ContentBankTable`). A presentation-layer map, not the type itself — other screens (e.g.
 * the Admin Content Bank) label the same values differently ("MCQ").
 */
export const LIBRARY_QUESTION_TYPE_LABEL: Partial<Record<LibraryQuestionType, string>> = {
  'multiple-choice': 'Multiple choice',
  'short-answer': 'Short answer',
  description: 'Descriptive',
  'critical-thinking': 'Critical Thinking',
};

/** Result-row labels for the Practical Playground item types, which the Library does not list. */
export const PRACTICAL_QUESTION_TYPE_LABEL = {
  diagram: 'Diagram design',
  code: 'Program design',
} as const;

/** The Library search row's type `<select>` options (README "Search row") — also the source
 *  Practice Setup's own type picker derives from. Deliberately omits `performance` (see
 *  `LIBRARY_QUESTION_TYPE_LABEL`). */
export const LIBRARY_TYPE_FILTER_OPTIONS: Array<{ value: LibraryTypeFilter; label: string }> = [
  { value: 'all', label: 'All question types' },
  { value: 'multiple-choice', label: 'Multiple choice' },
  { value: 'short-answer', label: 'Short answer' },
  { value: 'description', label: 'Descriptive' },
  { value: 'critical-thinking', label: 'Critical Thinking' },
];

/** Mastery below this percent is "Weak" (docs/UI Design Standards.md §2.3's `weakThreshold`,
 *  default 55). Not yet admin-configurable — see the Standards doc's note on the default. */
export const LIBRARY_WEAK_THRESHOLD = 55;

/** 55–74% is "Building", 75%+ is "Strong" (Standards §2.3). */
export const LIBRARY_STRONG_THRESHOLD = 75;
