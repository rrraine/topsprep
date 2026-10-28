import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHANGE_GROUPS, type ChangeGroup } from '../app/constants/changelog.constant';

export interface ChangelogItem {
  group: ChangeGroup;
  /** Inline Markdown (`**bold**`, `` `code` ``, `[text](url)`), PR references removed. */
  text: string;
}

export interface ChangelogRelease {
  version: string;
  /** YYYY-MM-DD. Release day, or the first day of a retroactive range. */
  date: string;
  /** YYYY-MM-DD last day of a retroactive range, else null. */
  endDate: string | null;
  title: string | null;
  summary: string | null;
  items: ChangelogItem[];
  /** PR numbers referenced anywhere in the release, ascending. */
  pullRequests: number[];
}

// `next build` runs from apps/student (repo root is two levels up), but a build started from the
// repo root finds it in the working directory. Only read at build time: /changelog is
// force-static, so the file never needs to exist on the server.
const CHANGELOG_CANDIDATES = [
  join(process.cwd(), '..', '..', 'CHANGELOG.md'),
  join(process.cwd(), 'CHANGELOG.md'),
];

function changelogFile(): string {
  const found = CHANGELOG_CANDIDATES.find((path) => existsSync(path));
  if (!found) {
    throw new Error(`CHANGELOG.md not found. Looked in: ${CHANGELOG_CANDIDATES.join(', ')}`);
  }
  return found;
}

const RELEASE_HEADING =
  /^## \[(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\] — (\d{4}-\d{2}-\d{2})(?: → (\d{4}-\d{2}-\d{2}))?(?: — (.+))?$/;
// "(PR #43)", "(PR #25, #29, #30)" — the whole parenthetical goes.
const PR_PARENTHETICAL = /\s*\(PRs? (#\d+(?:,\s*#\d+)*)\)/g;
// "(shared screens, PR #44)" — only the PR part goes.
const PR_TRAILING_CLAUSE = /,\s*PRs? (#\d+(?:,\s*#\d+)*)\)/g;

function isChangeGroup(value: string): value is ChangeGroup {
  return (CHANGE_GROUPS as readonly string[]).includes(value);
}

/** Moves PR references out of an item's text into `found`; the card footer lists them instead. */
function extractPullRequests(text: string, found: Set<number>): string {
  const collect = (refs: string): void => {
    for (const ref of refs.matchAll(/#(\d+)/g)) found.add(Number(ref[1]));
  };
  return text
    .replace(PR_PARENTHETICAL, (_, refs: string) => {
      collect(refs);
      return '';
    })
    .replace(PR_TRAILING_CLAUSE, (_, refs: string) => {
      collect(refs);
      return ')';
    });
}

/**
 * @description Parses the released versions in CHANGELOG.md, newest first. `[Unreleased]` is
 * skipped. The format is enforced by `pnpm changelog:check` in CI, so anything unexpected here
 * throws to fail the build instead of rendering a broken page.
 */
export function readChangelog(): ChangelogRelease[] {
  const releases: ChangelogRelease[] = [];
  let release: ChangelogRelease | null = null;
  let group: ChangeGroup | null = null;
  let prs = new Set<number>();
  const summary: string[] = [];

  const finish = (): void => {
    if (!release) return;
    release.summary = summary.join(' ').trim() || null;
    release.items = release.items.map((item) => ({
      ...item,
      text: extractPullRequests(item.text, prs),
    }));
    release.pullRequests = [...prs].sort((a, b) => a - b);
    releases.push(release);
  };

  for (const line of readFileSync(changelogFile(), 'utf8').split('\n')) {
    if (line.startsWith('## ')) {
      finish();
      release = null;
      group = null;
      prs = new Set();
      summary.length = 0;
      const match = RELEASE_HEADING.exec(line);
      if (match) {
        const [, version, date, endDate, title] = match;
        release = {
          version,
          date,
          endDate: endDate ?? null,
          title: title ?? null,
          summary: null,
          items: [],
          pullRequests: [],
        };
      }
      continue;
    }
    if (!release || line.trim() === '' || line.trim() === '---' || /^\[[^\]]+\]: /.test(line)) {
      continue;
    }
    if (line.startsWith('### ')) {
      const name = line.slice(4).trim();
      if (!isChangeGroup(name)) {
        throw new Error(`CHANGELOG.md ${release.version}: unknown group "### ${name}"`);
      }
      group = name;
    } else if (line.startsWith('- ')) {
      if (!group) throw new Error(`CHANGELOG.md ${release.version}: bullet outside a group`);
      release.items.push({ group, text: line.slice(2).trim() });
    } else if (group && release.items.length > 0) {
      // Continuation of a wrapped bullet.
      const last = release.items[release.items.length - 1];
      last.text = `${last.text} ${line.trim()}`;
    } else if (!group) {
      summary.push(line.trim());
    }
  }
  finish();

  return releases;
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "Oct 24, 2026", or a range like "Sep 30 – Oct 13, 2026" for retroactive releases. */
export function formatReleaseDate(release: ChangelogRelease): string {
  const start = new Date(`${release.date}T00:00:00Z`);
  if (!release.endDate) return DATE_FORMAT.format(start);
  return DATE_FORMAT.formatRange(start, new Date(`${release.endDate}T00:00:00Z`));
}
