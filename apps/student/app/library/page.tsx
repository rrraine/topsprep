'use client';

import type { LibraryDomain } from '@topsprep/types';
import {
  LibraryIcon,
  PB_CARD,
  PbGuidedTour,
  PbSearchInput,
  PbSelect,
  PebbleStudentShell,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { LIBRARY_TYPE_FILTER_OPTIONS } from '../constants/library.constant';
import { GUIDED_TOURS } from '../../lib/guided-tours.constant';
import { useGuidedTour } from '../../lib/hooks/use-guided-tour';
import { useLibraryOverview } from '../../lib/hooks/use-library-overview';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';
import {
  autoOpenSectionIds,
  autoOpenSubtopicIds,
  countDomainMatches,
  pickAutoSwitchDomain,
  type LibraryTypeFilter,
} from '../../lib/library-filter';
import { writePendingTargetedConfig } from '../../lib/targeted-practice-config';
import { DomainTabs } from './_components/DomainTabs';
import { LibraryEmptyState } from './_components/LibraryEmptyState';
import { SectionRow } from './_components/SectionRow';

/** Per-domain "what's open while browsing" memory (README "Browsing (no keyword)"). Reading a
 *  domain this map has no entry for defaults to "its first section open, nothing else" during
 *  render — there's no separate effect that writes that default in, so a domain never visited
 *  yet just falls through to it. */
interface BrowseOpenState {
  sectionId: string | null;
  subtopicId: string | null;
}

/** Search-time collapse overrides, tagged with the keyword they were collected under. Reading
 *  this when `keyword` has since changed returns the empty set — the same "adjust state during
 *  render instead of in an effect" pattern React's docs use for resetting state when an input
 *  changes (https://react.dev/learn/you-might-not-need-an-effect), so the keyword-change reset
 *  (README "Search": "those collapses reset when the keyword changes") needs no effect either. */
interface SearchCollapseState {
  keyword: string;
  closedSectionIds: Set<string>;
  closedSubtopicIds: Set<string>;
}

function toQuery(params: Record<string, string>): string {
  return new URLSearchParams(params).toString();
}

/**
 * @description The Library screen (docs/.../design_handoff_library_practice, Standards §6.16):
 * search + type filter, M1–M4 domain tabs, and the Section → Subtopic → Question panel. Behavior
 * follows the handoff's README to the letter — see the inline comments at each rule. Every piece
 * of "what's currently open/active" is derived fresh each render from a small amount of
 * explicitly-written state (manual tab picks, manual open/close toggles) rather than synced via
 * effects, so clearing the keyword or switching domains needs no extra bookkeeping.
 */
export default function LibraryPage(): React.JSX.Element {
  const router = useRouter();
  const shellProps = useStudentShellProps('library');
  const { data, error } = useLibraryOverview();

  const [keyword, setKeyword] = useState('');
  const [typeFilter, setTypeFilter] = useState<LibraryTypeFilter>('all');
  // Set only by an explicit tab click — the "home" domain the keyword-driven auto-switch jumps
  // away from and back to.
  const [manualDomainCode, setManualDomainCode] = useState<string | null>(null);
  const [browseOpen, setBrowseOpen] = useState<Record<string, BrowseOpenState>>({});
  const [tourOpen, setTourOpen] = useGuidedTour('library', shellProps.identity.email);
  const [searchCollapse, setSearchCollapse] = useState<SearchCollapseState>({
    keyword: '',
    closedSectionIds: new Set(),
    closedSubtopicIds: new Set(),
  });

  const domains = data.domains;
  // Total published questions across every domain/section/subtopic — the whole question bank
  // this screen is browsing, not just what's visible in the active tab/filter.
  const totalQuestions = domains.reduce(
    (sum, domain) =>
      sum +
      domain.sections.reduce(
        (sectionSum, section) =>
          sectionSum +
          section.subtopics.reduce(
            (subtopicSum, subtopic) => subtopicSum + subtopic.questions.length,
            0,
          ),
        0,
      ),
    0,
  );
  const filtering = keyword.trim().length > 0 || typeFilter !== 'all';
  const baseDomainCode = manualDomainCode ?? domains[0]?.code ?? null;

  // README "Tab switching": jump to the first domain with a match when the current one has
  // none, and show the jump note; clearing the keyword naturally returns to `baseDomainCode`
  // since `pickAutoSwitchDomain` is a no-op without one. Purely derived — no effect.
  const autoSwitch = baseDomainCode
    ? pickAutoSwitchDomain(domains, baseDomainCode, keyword, typeFilter)
    : null;
  const activeDomainCode = autoSwitch?.domainCode ?? baseDomainCode;
  const jumpNote = autoSwitch?.jumpNote ?? null;

  const activeDomain: LibraryDomain | undefined = domains.find(
    (domain) => domain.code === activeDomainCode,
  );

  // README "Empty state (when nothing matches in any tab)" — a global state, not a per-domain
  // one: `pickAutoSwitchDomain` already tries every domain before giving up, so if we're still
  // here with 0 matches, nowhere has one.
  const globalNoMatches =
    filtering &&
    domains.length > 0 &&
    domains.every((domain) => countDomainMatches(domain, keyword, typeFilter) === 0);

  const activeSearchCollapse = searchCollapse.keyword === keyword ? searchCollapse : null;

  const openSectionIds = useMemo((): Set<string> => {
    if (!activeDomain) return new Set();
    if (filtering) {
      const auto = autoOpenSectionIds(activeDomain, keyword, typeFilter);
      for (const id of activeSearchCollapse?.closedSectionIds ?? []) auto.delete(id);
      return auto;
    }
    // Sections start collapsed by default; students manually expand them as they browse.
    const visited = browseOpen[activeDomain.code];
    const sectionId = visited ? visited.sectionId : null;
    return sectionId ? new Set([sectionId]) : new Set();
  }, [activeDomain, filtering, keyword, typeFilter, activeSearchCollapse, browseOpen]);

  const openSubtopicIds = useMemo((): Set<string> => {
    if (!activeDomain) return new Set();
    if (filtering) {
      const auto = autoOpenSubtopicIds(activeDomain, keyword, typeFilter);
      for (const id of activeSearchCollapse?.closedSubtopicIds ?? []) auto.delete(id);
      return auto;
    }
    const subtopicId = browseOpen[activeDomain.code]?.subtopicId ?? null;
    return subtopicId ? new Set([subtopicId]) : new Set();
  }, [activeDomain, filtering, keyword, typeFilter, activeSearchCollapse, browseOpen]);

  function handleDomainChange(domainCode: string): void {
    // README: "If the user clicks a tab, the jump note is cleared" — picking this domain as the
    // new `manualDomainCode` already does that, since it becomes the new `baseDomainCode` and
    // `pickAutoSwitchDomain` returns no note while the current domain has matches (or none do).
    setManualDomainCode(domainCode);
  }

  function handleToggleSection(sectionId: string): void {
    if (!activeDomain) return;
    if (filtering) {
      setSearchCollapse((prev) => {
        const base =
          prev.keyword === keyword
            ? prev
            : {
                keyword,
                closedSectionIds: new Set<string>(),
                closedSubtopicIds: new Set<string>(),
              };
        const closedSectionIds = new Set(base.closedSectionIds);
        if (closedSectionIds.has(sectionId)) closedSectionIds.delete(sectionId);
        else closedSectionIds.add(sectionId);
        return { keyword, closedSectionIds, closedSubtopicIds: base.closedSubtopicIds };
      });
      return;
    }
    setBrowseOpen((prev) => {
      const current = prev[activeDomain.code];
      const currentSectionId = current ? current.sectionId : (activeDomain.sections[0]?.id ?? null);
      const isOpen = currentSectionId === sectionId;
      return {
        ...prev,
        [activeDomain.code]: { sectionId: isOpen ? null : sectionId, subtopicId: null },
      };
    });
  }

  function handleToggleSubtopic(subtopicId: string): void {
    if (!activeDomain) return;
    if (filtering) {
      setSearchCollapse((prev) => {
        const base =
          prev.keyword === keyword
            ? prev
            : {
                keyword,
                closedSectionIds: new Set<string>(),
                closedSubtopicIds: new Set<string>(),
              };
        const closedSubtopicIds = new Set(base.closedSubtopicIds);
        if (closedSubtopicIds.has(subtopicId)) closedSubtopicIds.delete(subtopicId);
        else closedSubtopicIds.add(subtopicId);
        return { keyword, closedSectionIds: base.closedSectionIds, closedSubtopicIds };
      });
      return;
    }
    setBrowseOpen((prev) => {
      const current = prev[activeDomain.code] ?? {
        sectionId: activeDomain.sections[0]?.id ?? null,
        subtopicId: null,
      };
      const isOpen = current.subtopicId === subtopicId;
      return {
        ...prev,
        [activeDomain.code]: { ...current, subtopicId: isOpen ? null : subtopicId },
      };
    });
  }

  function handleClearSearch(): void {
    setKeyword('');
    setTypeFilter('all');
  }

  // README "Practice": Section Practice pre-selects every one of its subtopics; Subtopic
  // Practice pre-selects only that one (the section's others are listed, unselected).
  function handlePracticeSection(sectionId: string): void {
    if (!activeDomain) return;
    const section = activeDomain.sections.find((candidate) => candidate.id === sectionId);
    if (!section) return;
    const subtopicIds = section.subtopics.map((subtopic) => subtopic.id).join(',');
    router.push(
      `/practice/setup?${toQuery({ domain: activeDomain.code, section: sectionId, subtopics: subtopicIds, type: typeFilter })}`,
    );
  }

  function handlePracticeSubtopic(sectionId: string, subtopicId: string): void {
    if (!activeDomain) return;
    router.push(
      `/practice/setup?${toQuery({ domain: activeDomain.code, section: sectionId, subtopics: subtopicId, type: typeFilter })}`,
    );
  }

  // The active domain tab's play button opens Practice setup like a Section's does, but for the
  // whole domain: every Section is pre-selected and listed as a topic (no subtopics shown).
  function handlePracticeDomain(domainCode: string): void {
    const domain = domains.find((candidate) => candidate.code === domainCode);
    if (!domain) return;
    const hasQuestions = domain.sections.some((section) =>
      section.subtopics.some((subtopic) => subtopic.questions.length > 0),
    );
    if (!hasQuestions) return;
    router.push(`/practice/setup?${toQuery({ domain: domainCode, type: typeFilter })}`);
  }

  // README: "Clicking a question starts a session on that question" — a TARGETED session scoped
  // to just its Subtopic and type, one item.
  function handleStartQuestion(questionId: string): void {
    if (!activeDomain) return;
    for (const section of activeDomain.sections) {
      for (const subtopic of section.subtopics) {
        const question = subtopic.questions.find((candidate) => candidate.id === questionId);
        if (!question) continue;
        writePendingTargetedConfig({
          domain: activeDomain.code,
          subtopicIds: [subtopic.id],
          types: [question.type],
          count: 1,
          timeLimitMin: 0,
          check: 'each',
        });
        router.push('/practice/targeted');
        return;
      }
    }
  }

  return (
    <PebbleStudentShell {...shellProps} onHelpClick={() => setTourOpen(true)}>
      <div className="flex flex-col gap-6">
        <div className="pr-0 sm:pr-[212px]">
          <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">Library</h1>
          <p className="mt-2.5 text-[13px] text-pb-muted">
            The TOPCIT question bank, organized by syllabus.
          </p>
        </div>

        {error ? (
          <p className="text-[13px] text-pb-red-600">Couldn&apos;t reach the library service.</p>
        ) : null}

        {domains.length > 0 ? (
          <div className={`${PB_CARD} flex w-fit items-center gap-3 px-5 py-3`}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pb-surface-3">
              <LibraryIcon className="size-5 text-pb-ink" />
            </span>
            <p className="text-[13px] text-pb-ink">
              <span className="font-bold tabular-nums">{totalQuestions.toLocaleString()}</span>{' '}
              <span className="text-pb-muted">
                question{totalQuestions === 1 ? '' : 's'} in the question bank
              </span>
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-start gap-2.5">
          <div id="l-search" className="min-w-0 flex-1" style={{ flexBasis: 320 }}>
            <PbSearchInput
              value={keyword}
              onChange={setKeyword}
              placeholder="Search questions, sections or a number like 1.1.1-03"
              aria-label="Search the question bank"
            />
          </div>
          <div id="l-type">
            <PbSelect
              value={typeFilter}
              onChange={(value) => setTypeFilter(value as LibraryTypeFilter)}
              options={LIBRARY_TYPE_FILTER_OPTIONS}
              aria-label="Filter by question type"
            />
          </div>
        </div>

        {jumpNote ? (
          <p role="status" className="-mt-2 pl-5 text-[12px] text-pb-muted">
            {jumpNote}
          </p>
        ) : null}

        {domains.length > 0 && activeDomainCode ? (
          <div>
            <div id="l-syl">
              <DomainTabs
                domains={domains}
                activeDomainCode={activeDomainCode}
                keyword={keyword}
                typeFilter={typeFilter}
                onChange={handleDomainChange}
                onPracticeDomain={handlePracticeDomain}
              />
            </div>
            <div
              id="l-topics"
              className="rounded-b-2xl rounded-tr-2xl border border-pb-border bg-pb-surface px-8 py-4"
            >
              {!activeDomain || activeDomain.sections.length === 0 || globalNoMatches ? (
                <LibraryEmptyState keyword={keyword} onClear={handleClearSearch} />
              ) : (
                activeDomain.sections.map((section, index) => (
                  <SectionRow
                    key={section.id}
                    section={section}
                    alternate={index % 2 === 1}
                    open={openSectionIds.has(section.id)}
                    onToggleOpen={() => handleToggleSection(section.id)}
                    keyword={keyword}
                    typeFilter={typeFilter}
                    openSubtopicIds={openSubtopicIds}
                    onToggleSubtopic={handleToggleSubtopic}
                    onPracticeSection={handlePracticeSection}
                    onPracticeSubtopic={handlePracticeSubtopic}
                    onStartQuestion={handleStartQuestion}
                  />
                ))
              )}
            </div>
          </div>
        ) : null}
      </div>

      <PbGuidedTour
        steps={GUIDED_TOURS.library}
        open={tourOpen}
        onClose={() => setTourOpen(false)}
      />
    </PebbleStudentShell>
  );
}
