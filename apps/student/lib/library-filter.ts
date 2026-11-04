import type {
  LibraryDomain,
  LibraryQuestion,
  LibraryQuestionType,
  LibrarySection,
  LibrarySubtopic,
} from '@topsprep/types';

/** `'all'` plus every `LibraryQuestionType` — the Library's question-type filter value. */
export type LibraryTypeFilter = 'all' | LibraryQuestionType;

/** A `[start, end)` slice of a string that matched the keyword — the Library highlights these
 *  with `green-100`/`green-700` (Standards §6.16/README "Highlighting"). */
export interface HighlightRange {
  start: number;
  end: number;
}

/**
 * @description Every case-insensitive occurrence of `keyword` in `text`, as `[start, end)`
 * ranges for the caller to render as highlighted spans. Empty for an empty keyword — nothing to
 * highlight when there's no search.
 */
export function highlightRanges(text: string, keyword: string): HighlightRange[] {
  if (!keyword) return [];
  const haystack = text.toLowerCase();
  const needle = keyword.toLowerCase();
  const ranges: HighlightRange[] = [];
  let from = 0;
  while (from <= haystack.length) {
    const index = haystack.indexOf(needle, from);
    if (index === -1) break;
    ranges.push({ start: index, end: index + needle.length });
    from = index + needle.length;
  }
  return ranges;
}

function textContains(text: string, keyword: string): boolean {
  return text.toLowerCase().includes(keyword.toLowerCase());
}

/**
 * @description Whether `question` counts as a search match: its own text/number contains the
 * keyword, or it inherits a match because its Section or Subtopic name does ("a section or
 * subtopic name match includes all of its questions as matches" — README "Search" rules). Always
 * `true` when `keyword` is empty, since an empty keyword means "no search active".
 */
export function questionMatchesKeyword(
  question: LibraryQuestion,
  section: LibrarySection,
  subtopic: LibrarySubtopic,
  keyword: string,
): boolean {
  if (!keyword.trim()) return true;
  return (
    textContains(question.text, keyword) ||
    textContains(question.num, keyword) ||
    textContains(section.name, keyword) ||
    textContains(subtopic.name, keyword)
  );
}

/** The type filter alone only narrows by type — it never requires a keyword. */
export function questionMatchesType(question: LibraryQuestion, type: LibraryTypeFilter): boolean {
  return type === 'all' || question.type === type;
}

/** A question is "matching" for counts/highlighting/auto-open purposes when it passes both the
 *  keyword and the type filter — the two "stack" (README "Search"/"Type filter" rules). */
export function questionMatches(
  question: LibraryQuestion,
  section: LibrarySection,
  subtopic: LibrarySubtopic,
  keyword: string,
  type: LibraryTypeFilter,
): boolean {
  return (
    questionMatchesKeyword(question, section, subtopic, keyword) &&
    questionMatchesType(question, type)
  );
}

/** Matching questions within one Subtopic. */
export function matchingQuestionsInSubtopic(
  section: LibrarySection,
  subtopic: LibrarySubtopic,
  keyword: string,
  type: LibraryTypeFilter,
): LibraryQuestion[] {
  return subtopic.questions.filter((question) =>
    questionMatches(question, section, subtopic, keyword, type),
  );
}

/** Matching questions within one Section (across all its Subtopics). */
export function matchingQuestionsInSection(
  section: LibrarySection,
  keyword: string,
  type: LibraryTypeFilter,
): LibraryQuestion[] {
  return section.subtopics.flatMap((subtopic) =>
    matchingQuestionsInSubtopic(section, subtopic, keyword, type),
  );
}

/** Total matching questions in a Domain — the domain tab's "N matches" pill (Standards §6.16). */
export function countDomainMatches(
  domain: LibraryDomain,
  keyword: string,
  type: LibraryTypeFilter,
): number {
  return domain.sections.reduce(
    (total, section) => total + matchingQuestionsInSection(section, keyword, type).length,
    0,
  );
}

/** Total questions in a Domain, ignoring filters — the tab's plain "N sections" fallback count
 *  needs this only indirectly (it counts sections, not questions); exported for completeness. */
export function totalDomainQuestions(domain: LibraryDomain): number {
  return domain.sections.reduce(
    (total, section) =>
      total + section.subtopics.reduce((sum, subtopic) => sum + subtopic.questions.length, 0),
    0,
  );
}

export interface AutoSwitchResult {
  /** The domain to show. Unchanged from `currentDomainCode` unless it had zero matches. */
  domainCode: string;
  /** "No matches in M1 · showing M4" — `null` when no switch happened. */
  jumpNote: string | null;
}

/**
 * @description The Library's tab auto-switch rule (README "Tab switching"): if the current
 * domain has no matches, jump to the first domain (in `domains` order) that has at least one,
 * and return the jump note to show. Staying on a domain that already has matches returns a
 * `null` note. Callers only run this while a keyword is active — the type filter alone never
 * triggers a switch (README "Browsing"/"Type filter" rules).
 * @param domains - Every domain, in display order (M1 → M4).
 * @param currentDomainCode - The tab the user is currently on.
 * @param keyword - The active search keyword.
 * @param type - The active type filter.
 */
export function pickAutoSwitchDomain(
  domains: LibraryDomain[],
  currentDomainCode: string,
  keyword: string,
  type: LibraryTypeFilter,
): AutoSwitchResult {
  const current = domains.find((domain) => domain.code === currentDomainCode);
  const currentHasMatches = current ? countDomainMatches(current, keyword, type) > 0 : false;
  if (currentHasMatches || !keyword.trim()) {
    return { domainCode: currentDomainCode, jumpNote: null };
  }

  const firstWithMatches = domains.find((domain) => countDomainMatches(domain, keyword, type) > 0);
  if (!firstWithMatches) {
    // No domain has a match at all — the empty state handles this; keep the current tab.
    return { domainCode: currentDomainCode, jumpNote: null };
  }

  return {
    domainCode: firstWithMatches.code,
    jumpNote: `No matches in ${currentDomainCode} · showing ${firstWithMatches.code}`,
  };
}

/** Section ids that should auto-open while a keyword is active: any Section with at least one
 *  matching question (README "While a keyword is active: every matching section opens
 *  automatically"). */
export function autoOpenSectionIds(
  domain: LibraryDomain,
  keyword: string,
  type: LibraryTypeFilter,
): Set<string> {
  const ids = new Set<string>();
  for (const section of domain.sections) {
    if (matchingQuestionsInSection(section, keyword, type).length > 0) ids.add(section.id);
  }
  return ids;
}

/** Subtopic ids whose question list should auto-open while a keyword is active. */
export function autoOpenSubtopicIds(
  domain: LibraryDomain,
  keyword: string,
  type: LibraryTypeFilter,
): Set<string> {
  const ids = new Set<string>();
  for (const section of domain.sections) {
    for (const subtopic of section.subtopics) {
      if (matchingQuestionsInSubtopic(section, subtopic, keyword, type).length > 0)
        ids.add(subtopic.id);
    }
  }
  return ids;
}
