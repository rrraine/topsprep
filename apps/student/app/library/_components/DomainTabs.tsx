import type { LibraryDomain } from '@topsprep/types';
import { PbBadge, PlayIcon } from '@topsprep/ui';
import type { LibraryTypeFilter } from '../../../lib/library-filter';
import { countDomainMatches } from '../../../lib/library-filter';

export interface DomainTabsProps {
  domains: LibraryDomain[];
  activeDomainCode: string;
  keyword: string;
  typeFilter: LibraryTypeFilter;
  onChange: (domainCode: string) => void;
  /** Active tab's play button (v4.1): starts a practice exam of every question in that domain. */
  onPracticeDomain: (domainCode: string) => void;
}

/** The content bank's `Area.name` carries its own "M1 " style prefix (e.g. "M1 Software
 *  Development") — the code already has its own line above the name, so strip a leading
 *  repeat of it rather than showing the code twice. */
function nameWithoutCodePrefix(name: string, code: string): string {
  return name.replace(new RegExp(`^${code}\\s+`), '');
}

/** M3's full content-bank name ("Systems Architecture & Information Security") is too long for
 *  this tab's compact width — SCREEN_SPECS.md §Global rules calls it out by name as "shown short
 *  as 'Systems & Security'" here. The other three domains' names already fit as-is. */
const SHORT_DOMAIN_NAME: Partial<Record<string, string>> = {
  M3: 'Systems & Security',
};

function displayDomainName(name: string, code: string): string {
  return SHORT_DOMAIN_NAME[code] ?? nameWithoutCodePrefix(name, code);
}

/**
 * @description The Library's folder-tab domain row (Standards §6.16, v4.1 changes): 4 equal,
 * content-sized columns (no mastery ring — just the code, the name, and a status line), all the
 * same height regardless of which is active (the prototype's own domain tabs, unlike the taller
 * dashboard-style file tabs). `items-end` keeps every tab's bottom edge flush with the panel
 * below, instead of the row's shortest tab floating above it; `relative z-[1] mb-[-1px]` lifts the
 * row above the panel's own `border-top` and overlaps it by 1px, so that border is covered by the
 * active tab's (color-matched, invisible) bottom edge instead of showing through as a stray line
 * under the active tab's title. The status line is either
 * "N% completed" (the share of the domain's questions answered at least once; no filter
 * active — section/question counts are no longer shown), a "N matches"
 * pill, or "No matches" (which drops the tab to 0.55 opacity but keeps it clickable — it never
 * disables). The active tab also gets a separate circular Practice button (v4.1), absolutely
 * positioned as a sibling of the tab button, not nested inside it, so its own hover/focus never
 * toggles the tab.
 */
export function DomainTabs({
  domains,
  activeDomainCode,
  keyword,
  typeFilter,
  onChange,
  onPracticeDomain,
}: DomainTabsProps): React.JSX.Element {
  const filtering = keyword.trim().length > 0 || typeFilter !== 'all';

  return (
    <div
      role="tablist"
      aria-label="Domain"
      // Phones: the active tab takes the spare width, the other three stay just wide enough for
      // their code. From `sm` up, four equal columns.
      className="relative z-[1] mb-[-1px] grid [grid-template-columns:var(--library-tab-cols)] items-end gap-1 sm:grid-cols-4"
      style={
        {
          '--library-tab-cols': domains
            .map((domain) => (domain.code === activeDomainCode ? 'minmax(0,1fr)' : 'auto'))
            .join(' '),
        } as React.CSSProperties
      }
    >
      {domains.map((domain) => {
        const active = domain.code === activeDomainCode;
        const matchCount = filtering ? countDomainMatches(domain, keyword, typeFilter) : null;
        const noMatches = matchCount !== null && matchCount === 0;

        return (
          <div key={domain.code} className="relative">
            <button
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(domain.code)}
              className={`flex w-full flex-col gap-1 rounded-t-2xl border border-pb-border py-3 pl-3.5 text-left transition-[background] duration-200 ${
                active
                  ? 'border-b-pb-surface bg-pb-surface pr-20'
                  : 'bg-pb-surface-2 pr-3.5 hover:bg-pb-surface-3'
              } ${noMatches && !active ? 'opacity-55' : ''}`}
            >
              <span
                className={`self-start text-[12px] font-bold tabular-nums ${active ? 'rounded bg-pb-green-100 px-1.5 text-pb-green-700' : 'text-pb-muted'}`}
              >
                {domain.code}
              </span>
              {/* On phones only the active tab has room for its name and status; the others
               * shrink to just their code ("M2", "M3", "M4"). */}
              <p
                className={`line-clamp-2 text-[13px] font-bold leading-[1.3] ${active ? '' : 'max-sm:hidden'} text-pb-ink`}
              >
                <span className={active ? 'rounded bg-pb-green-100 px-1.5 text-pb-green-700' : ''}>
                  {displayDomainName(domain.name, domain.code)}
                </span>
              </p>
              <div className={`min-h-5 ${active ? '' : 'max-sm:hidden'}`}>
                {matchCount === null ? (
                  <span className="text-[11px] font-medium text-pb-muted">
                    {domain.pct ?? 0}% completed
                  </span>
                ) : matchCount > 0 ? (
                  <PbBadge tone="green">{matchCount} matches</PbBadge>
                ) : (
                  <span className="text-[11px] font-semibold text-pb-muted">No matches</span>
                )}
              </div>
            </button>
            {active ? (
              <button
                type="button"
                onClick={() => onPracticeDomain(domain.code)}
                aria-label={`Start ${domain.code} practice exam`}
                className="group absolute top-1/2 right-10 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border border-pb-action bg-transparent transition-colors duration-200 hover:bg-pb-action"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 left-1/2 h-[max(100%,44px)] w-[max(100%,44px)] -translate-x-1/2 -translate-y-1/2"
                />
                <PlayIcon className="size-3 fill-pb-action text-pb-action transition-colors duration-200 group-hover:fill-pb-surface group-hover:text-pb-surface" />
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
