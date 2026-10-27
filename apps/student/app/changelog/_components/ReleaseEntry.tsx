import { formatReleaseDate, type ChangelogRelease } from '../../../lib/changelog';
import { CHANGE_GROUP_BADGES } from '../../constants/changelog.constant';
import { InlineMarkdown } from './InlineMarkdown';

interface ReleaseEntryProps {
  release: ChangelogRelease;
  isCurrent: boolean;
}

/**
 * @description One release on the /changelog timeline: a dot on the rail, then a card with the
 * version, date, title, summary, every change tagged by group, and the PRs it shipped in. The
 * current release gets a green dot and a green card surface.
 */
export function ReleaseEntry({ release, isCurrent }: ReleaseEntryProps): React.JSX.Element {
  const prLabel = release.pullRequests.length === 1 ? 'PR' : 'PRs';

  return (
    <li id={`v${release.version}`} className="relative scroll-mt-24 pl-12 sm:pl-16">
      <div className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center">
        {isCurrent ? (
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded-full bg-pb-green-400 ring-4 ring-pb-green-100"
          />
        ) : (
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded-full border-2 border-pb-separator bg-pb-surface"
          />
        )}
      </div>

      <article
        className={`rounded-2xl border p-5 ${
          isCurrent ? 'border-pb-green-200 bg-pb-green-50' : 'border-pb-border bg-pb-surface'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`#v${release.version}`}
            className="rounded-md bg-pb-ink px-2 py-0.5 font-mono text-xs font-semibold text-pb-surface hover:bg-pb-ink-hover"
          >
            v{release.version}
          </a>
          {isCurrent && (
            <span className="rounded-md border border-pb-green-200 bg-pb-green-100 px-2 py-0.5 text-[11px] font-semibold uppercase leading-tight tracking-wide text-pb-green-700">
              Current
            </span>
          )}
          <time
            dateTime={release.endDate ?? release.date}
            className="ml-auto font-mono text-xs text-pb-muted"
          >
            {formatReleaseDate(release)}
          </time>
        </div>

        <div className="mt-3">
          <h2 className="font-heading text-xl font-bold tracking-tight text-pb-ink">
            {release.title ?? `Version ${release.version}`}
          </h2>
          {release.summary && (
            <p className="mt-1 text-sm leading-relaxed text-pb-muted">
              <InlineMarkdown text={release.summary} />
            </p>
          )}
        </div>

        <ul className="mt-4 space-y-2.5 sm:space-y-2">
          {release.items.map((item, i) => {
            const badge = CHANGE_GROUP_BADGES[item.group];
            return (
              <li key={i} className="flex flex-col items-start gap-1 sm:flex-row sm:gap-3">
                <span
                  className={`w-fit shrink-0 rounded-[4px] border px-1.5 py-1 text-center font-mono text-[10px] font-semibold uppercase leading-none sm:mt-0.5 sm:w-[76px] ${badge.className}`}
                >
                  {badge.label}
                </span>
                <span className="text-sm leading-snug text-pb-ink">
                  <InlineMarkdown text={item.text} />
                </span>
              </li>
            );
          })}
        </ul>

        {release.pullRequests.length > 0 && (
          <p className="mt-4 flex items-center gap-1.5 border-t border-pb-hairline pt-3 font-mono text-xs text-pb-muted">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 text-pb-green-700"
            >
              <path d="M4 4h7l9 9-7 7-9-9V4Z" />
              <circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" stroke="none" />
            </svg>
            Shipped in {prLabel} {release.pullRequests.map((n) => `#${n}`).join(', ')}
          </p>
        )}
      </article>
    </li>
  );
}
