import type { LibraryDomain } from '@topsprep/types';
import { PbBadge, PbMasteryRing } from '@topsprep/ui';
import type { LibraryTypeFilter } from '../../../lib/library-filter';
import { countDomainMatches } from '../../../lib/library-filter';

export interface DomainTabsProps {
  domains: LibraryDomain[];
  activeDomainCode: string;
  keyword: string;
  typeFilter: LibraryTypeFilter;
  onChange: (domainCode: string) => void;
}

/**
 * @description The Library's folder-tab domain row (Standards §6.16): 4 equal columns, a mastery
 * ring + code on the active row, the full name clamped to 2 lines, and a status line that's
 * either "N sections" (no filter active), a "N matches" pill, or "No matches" (which drops the
 * tab to 0.55 opacity but keeps it clickable — it never disables).
 */
export function DomainTabs({
  domains,
  activeDomainCode,
  keyword,
  typeFilter,
  onChange,
}: DomainTabsProps): React.JSX.Element {
  const filtering = keyword.trim().length > 0 || typeFilter !== 'all';

  return (
    <div role="tablist" aria-label="Domain" className="grid grid-cols-4 gap-1">
      {domains.map((domain) => {
        const active = domain.code === activeDomainCode;
        const matchCount = filtering ? countDomainMatches(domain, keyword, typeFilter) : null;
        const noMatches = matchCount !== null && matchCount === 0;

        return (
          <button
            key={domain.code}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(domain.code)}
            className={`flex flex-col gap-1.5 rounded-t-2xl border border-pb-border px-4 pt-3 pb-2 text-left transition-[height,background] duration-200 ${
              active
                ? 'h-[104px] border-b-pb-surface bg-pb-surface'
                : 'h-24 bg-pb-surface-2 hover:bg-pb-surface-3'
            } ${noMatches && !active ? 'opacity-55' : ''}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[12px] font-bold tabular-nums ${active ? 'text-pb-ink' : 'text-pb-muted'}`}
              >
                {domain.code}
              </span>
              <PbMasteryRing pct={domain.pct} size={18} />
            </div>
            <p
              className={`line-clamp-2 text-[13px] leading-[1.3] ${active ? 'font-bold' : 'font-medium'} text-pb-ink`}
            >
              {domain.name}
            </p>
            <div className="min-h-5">
              {matchCount === null ? (
                <span className="text-[11px] font-medium text-pb-muted">
                  {domain.sections.length} sections
                </span>
              ) : matchCount > 0 ? (
                <PbBadge tone="green">{matchCount} matches</PbBadge>
              ) : (
                <span className="text-[11px] font-semibold text-pb-muted">No matches</span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
