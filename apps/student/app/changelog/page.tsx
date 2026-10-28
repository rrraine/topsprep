import type { Metadata } from 'next';
import Link from 'next/link';
import { readChangelog } from '../../lib/changelog';
import { SIGN_IN_PATH } from '../constants/auth-routes.constant';
import { PRODUCT_NAME } from '../constants/changelog.constant';
import { PebbleLogo } from './_components/PebbleLogo';
import { ReleaseEntry } from './_components/ReleaseEntry';

// Built once from CHANGELOG.md at `next build`. A new release means a new deploy anyway.
export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: `Changelog — ${PRODUCT_NAME}`,
  description: `Every ${PRODUCT_NAME} release, newest first.`,
};

/**
 * @description Public changelog (/changelog): every released version from CHANGELOG.md as a
 * timeline of cards. Open to everyone; proxy.ts never redirects away from it.
 */
export default function ChangelogPage(): React.JSX.Element {
  const releases = readChangelog();
  const current = releases[0];

  return (
    <div className="flex min-h-screen w-full flex-col bg-pb-surface text-pb-ink">
      <header className="sticky top-0 z-30 border-b border-pb-border bg-pb-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={SIGN_IN_PATH} aria-label={`${PRODUCT_NAME} home`}>
            <PebbleLogo />
          </Link>
          <Link
            href={SIGN_IN_PATH}
            className="inline-flex items-center gap-1.5 rounded-full bg-pb-ink px-4 py-2 text-sm font-semibold text-pb-surface transition-colors hover:bg-pb-ink-hover"
          >
            Open {PRODUCT_NAME}
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">Changelog</h1>
          <p className="mt-2 text-sm leading-relaxed text-pb-muted sm:text-base">
            What&apos;s new in {PRODUCT_NAME}, newest first.
          </p>

          {current && (
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center rounded-full border border-pb-green-200 bg-pb-green-50 px-3 py-1 font-mono text-xs font-semibold text-pb-green-700">
                Currently v{current.version}
              </span>
              <span className="inline-flex items-center rounded-full border border-pb-border bg-pb-shade-2 px-3 py-1 font-mono text-xs font-semibold text-pb-muted">
                {releases.length} {releases.length === 1 ? 'release' : 'releases'}
              </span>
            </div>
          )}

          {releases.length === 0 ? (
            <p className="mt-10 rounded-2xl border border-dashed border-pb-dashed p-8 text-center text-sm text-pb-muted">
              No releases yet.
            </p>
          ) : (
            <ol className="relative mt-10 space-y-5 before:absolute before:bottom-4 before:left-[21px] before:top-4 before:w-0.5 before:bg-pb-border">
              {releases.map((release, i) => (
                <ReleaseEntry key={release.version} release={release} isCurrent={i === 0} />
              ))}
            </ol>
          )}
        </div>
      </main>

      <footer className="border-t border-pb-border">
        <p className="mx-auto max-w-3xl px-4 py-6 text-xs leading-relaxed text-pb-muted sm:px-6">
          Versions follow MAJOR.MINOR.PATCH: major for big milestones, minor for new features, patch
          for fixes.
        </p>
      </footer>
    </div>
  );
}
