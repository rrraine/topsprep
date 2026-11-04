#!/usr/bin/env node
// Release & changelog tooling for TOPSPREP — process in docs/RELEASING.md.
//
//   node scripts/changelog.mjs check                    Validate CHANGELOG.md (+ package versions)
//   node scripts/changelog.mjs release <bump> [opts]    Cut a release: <bump> = patch|minor|major|X.Y.Z
//        --title "Short release name"                   Optional name shown after the date
//        --dry-run                                      Print the result, write nothing
//   node scripts/changelog.mjs versions                 Released versions, newest first
//   node scripts/changelog.mjs notes <version>          One release's notes (GitHub Release body)
//   node scripts/changelog.mjs title <version>          One release's GitHub Release title
//
// No dependencies on purpose — runs on a bare Node 20+ (CI's release job skips `pnpm install`).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHANGELOG_PATH = join(ROOT, 'CHANGELOG.md');
const REPO_URL = 'https://github.com/rrraine/topsprep';
const TIME_ZONE = 'Asia/Manila';

// The product version lives in these files and they always match. packages/* are internal,
// never published, and stay at 0.0.0.
const VERSIONED_PACKAGES = [
  'package.json',
  'apps/student/package.json',
  'apps/admin/package.json',
  'apps/api/package.json',
];

const UNRELEASED_PLACEHOLDER = 'Nothing yet. Add new work here until the next version is cut.';

// The only `###` groups a release may use. The /changelog page renders each as a badge, so keep
// this in sync with CHANGE_GROUP_BADGES in apps/student/app/constants/changelog.constant.ts.
const CHANGE_GROUPS = ['Everyone', 'Student', 'Admin', 'Mastery', 'Security', 'Under the hood'];

const SEMVER = String.raw`\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?`;
const DATE = String.raw`\d{4}-\d{2}-\d{2}`;
// ## [0.7.0] — 2026-10-16 → 2026-10-18 — Accounts, profiles & password recovery
//              ^ release date   ^ optional range end   ^ optional title
const RELEASE_HEADING = new RegExp(
  `^## \\[(${SEMVER})\\] — (${DATE})(?: → (${DATE}))?(?: — (.+))?$`,
);
const UNRELEASED_HEADING = '## [Unreleased]';
const LINK_REF = /^\[([^\]]+)\]: (\S+)$/;

class ChangelogError extends Error {}

// ---------------------------------------------------------------------------------------------
// Parsing

/**
 * @description Splits CHANGELOG.md into its preamble, `[Unreleased]` section, release sections
 * (in file order) and trailing link references. Throws on anything it can't place.
 */
function parse(text) {
  const lines = text.split('\n');
  const headings = [];
  const links = new Map();
  const errors = [];

  lines.forEach((line, i) => {
    if (line.startsWith('## ')) headings.push(i);
    const ref = LINK_REF.exec(line);
    if (ref) links.set(ref[1], { url: ref[2], line: i + 1 });
  });

  const sections = headings.map((start, n) => {
    const end = n + 1 < headings.length ? headings[n + 1] : lines.length;
    const body = lines
      .slice(start + 1, end)
      .filter((line) => !LINK_REF.test(line))
      .join('\n')
      .replace(/(\n\s*---\s*)+\s*$/, '') // trailing section separator
      .trim();
    return { heading: lines[start], line: start + 1, body };
  });

  let unreleased = null;
  const releases = [];
  for (const section of sections) {
    if (section.heading === UNRELEASED_HEADING) {
      if (unreleased)
        errors.push(`line ${section.line}: duplicate "${UNRELEASED_HEADING}" section`);
      if (releases.length) errors.push(`line ${section.line}: [Unreleased] must come first`);
      unreleased = section;
      continue;
    }
    const match = RELEASE_HEADING.exec(section.heading);
    if (!match) {
      errors.push(
        `line ${section.line}: bad heading "${section.heading}" — expected ` +
          '"## [X.Y.Z] — YYYY-MM-DD" (optionally "→ YYYY-MM-DD" and "— Title")',
      );
      continue;
    }
    const [, version, date, endDate, title] = match;
    releases.push({ ...section, version, date, endDate: endDate ?? null, title: title ?? null });
  }
  if (!unreleased) errors.push(`missing "${UNRELEASED_HEADING}" section`);

  return { lines, unreleased, releases, links, errors };
}

function compareSemver(a, b) {
  const [coreA, preA] = a.split('-', 2);
  const [coreB, preB] = b.split('-', 2);
  const partsA = coreA.split('.').map(Number);
  const partsB = coreB.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (partsA[i] !== partsB[i]) return partsA[i] - partsB[i];
  if (preA === preB) return 0;
  if (!preA) return 1; // 1.0.0 > 1.0.0-rc.1
  if (!preB) return -1;
  return preA.localeCompare(preB, undefined, { numeric: true });
}

function isRealDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function expectedLink(releases, index) {
  const { version } = releases[index];
  const previous = releases[index + 1];
  return previous
    ? `${REPO_URL}/compare/v${previous.version}...v${version}`
    : `${REPO_URL}/releases/tag/v${version}`;
}

/**
 * @description The body shape the /changelog page relies on: an optional one-paragraph summary,
 * then `### Group` sections (from CHANGE_GROUPS, each used once) holding `- ` bullet points.
 * Returns the problems found, as messages.
 */
function bodyProblems(body) {
  const problems = [];
  const groups = [];
  let itemsInGroup = 0;
  let summaryParagraphs = 0;
  let previousBlank = true;

  const closeGroup = () => {
    if (groups.length && itemsInGroup === 0) problems.push(`"### ${groups.at(-1)}" has no bullets`);
  };

  for (const line of body.split('\n')) {
    const blank = line.trim() === '';
    if (/^#{1,2} /.test(line) || /^#{4,} /.test(line)) {
      problems.push(`"${line}" — only "###" group headings are allowed inside a release`);
    } else if (line.startsWith('### ')) {
      closeGroup();
      const group = line.slice(4).trim();
      if (!CHANGE_GROUPS.includes(group)) {
        problems.push(`"### ${group}" is not a group — use one of: ${CHANGE_GROUPS.join(', ')}`);
      }
      if (groups.includes(group)) problems.push(`"### ${group}" appears twice`);
      groups.push(group);
      itemsInGroup = 0;
    } else if (/^- /.test(line)) {
      if (!groups.length) problems.push('bullets must sit under a "### Group" heading');
      itemsInGroup++;
    } else if (!blank && !groups.length) {
      if (previousBlank) summaryParagraphs++;
    } else if (!blank && !/^\s+\S/.test(line)) {
      problems.push(`"${line.slice(0, 40)}…" — text under a group must be a "- " bullet`);
    }
    previousBlank = blank;
  }
  closeGroup();

  if (summaryParagraphs > 1) problems.push('the summary above the groups must be one paragraph');
  if (!groups.length) problems.push('release has no "### Group" sections');
  return problems;
}

function readPackageVersions() {
  return VERSIONED_PACKAGES.map((path) => ({
    path,
    version: JSON.parse(readFileSync(join(ROOT, path), 'utf8')).version ?? null,
  }));
}

// ---------------------------------------------------------------------------------------------
// check

/**
 * @description Every rule CHANGELOG.md must satisfy so each entry renders (on GitHub, as a
 * GitHub Release, and on the in-app changelog page) the same way. Returns a list of problems.
 */
function validate(text, packageVersions) {
  const parsed = parse(text);
  const { unreleased, releases, links } = parsed;
  const errors = [...parsed.errors];

  const seen = new Set();
  releases.forEach((release, i) => {
    const where = `line ${release.line} [${release.version}]`;
    if (seen.has(release.version)) errors.push(`${where}: duplicate version`);
    seen.add(release.version);

    const older = releases[i + 1];
    if (older && compareSemver(release.version, older.version) <= 0) {
      errors.push(
        `${where}: must be newer than the entry below it (${older.version}) — newest first`,
      );
    }
    for (const date of [release.date, release.endDate].filter(Boolean)) {
      if (!isRealDate(date)) errors.push(`${where}: "${date}" is not a real date`);
    }
    if (release.endDate && release.endDate < release.date) {
      errors.push(`${where}: range end ${release.endDate} is before its start ${release.date}`);
    }
    const lastDay = (r) => r.endDate ?? r.date;
    if (older && lastDay(release) < lastDay(older)) {
      errors.push(`${where}: dated earlier than the older release ${older.version}`);
    }
    for (const problem of bodyProblems(release.body)) errors.push(`${where}: ${problem}`);

    const link = links.get(release.version);
    const expected = expectedLink(releases, i);
    if (!link) errors.push(`${where}: missing link reference "[${release.version}]: ${expected}"`);
    else if (link.url !== expected) {
      errors.push(`line ${link.line}: [${release.version}] should link to ${expected}`);
    }
  });

  if (unreleased) {
    if (unreleased.body !== UNRELEASED_PLACEHOLDER) {
      for (const problem of bodyProblems(unreleased.body)) {
        errors.push(`line ${unreleased.line} [Unreleased]: ${problem}`);
      }
    }
    const link = links.get('Unreleased');
    const expected = releases.length
      ? `${REPO_URL}/compare/v${releases[0].version}...HEAD`
      : `${REPO_URL}/commits/HEAD`;
    if (!link) errors.push(`missing link reference "[Unreleased]: ${expected}"`);
    else if (link.url !== expected)
      errors.push(`line ${link.line}: [Unreleased] should link to ${expected}`);
  }

  for (const [label, { line }] of links) {
    if (label !== 'Unreleased' && !seen.has(label)) {
      errors.push(`line ${line}: link reference [${label}] has no matching release`);
    }
  }

  const current = releases[0]?.version;
  if (current) {
    for (const { path, version } of packageVersions) {
      if (version !== current) {
        errors.push(
          `${path}: version is ${version ?? '(none)'}, but the latest release is ${current}`,
        );
      }
    }
  }

  return errors;
}

function check() {
  const errors = validate(readFileSync(CHANGELOG_PATH, 'utf8'), readPackageVersions());
  if (errors.length) {
    throw new ChangelogError(
      `CHANGELOG.md has ${errors.length} problem(s):\n  - ${errors.join('\n  - ')}`,
    );
  }
  console.log('CHANGELOG.md OK');
}

// ---------------------------------------------------------------------------------------------
// release

function nextVersion(current, bump) {
  if (new RegExp(`^${SEMVER}$`).test(bump)) {
    if (current && compareSemver(bump, current) <= 0) {
      throw new ChangelogError(`${bump} is not newer than the current version ${current}`);
    }
    return bump;
  }
  const [major, minor, patch] = (current ?? '0.0.0').split('-')[0].split('.').map(Number);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  if (bump === 'patch') return `${major}.${minor}.${patch + 1}`;
  throw new ChangelogError(`Unknown bump "${bump}" — use patch, minor, major, or an exact X.Y.Z`);
}

function todayInManila() {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());
}

/** Inserts/updates `version` right after `name` so it sits where npm puts it. */
function withVersion(pkg, version) {
  if ('version' in pkg) return { ...pkg, version };
  const out = {};
  for (const [key, value] of Object.entries(pkg)) {
    out[key] = value;
    if (key === 'name') out.version = version;
  }
  if (!('version' in out)) return { version, ...pkg };
  return out;
}

function release(args) {
  const bump = args.find((arg) => !arg.startsWith('--'));
  const titleIndex = args.indexOf('--title');
  const title = titleIndex >= 0 ? args[titleIndex + 1]?.trim() : null;
  const dryRun = args.includes('--dry-run');
  if (!bump || bump === title)
    throw new ChangelogError('Usage: release <patch|minor|major|X.Y.Z> [--title "…"] [--dry-run]');

  const text = readFileSync(CHANGELOG_PATH, 'utf8');
  check(); // never build a release on top of a broken changelog
  const { lines, unreleased, releases } = parse(text);

  const notes = unreleased.body === UNRELEASED_PLACEHOLDER ? '' : unreleased.body;
  if (!notes) {
    throw new ChangelogError('[Unreleased] is empty — add what changed before cutting a release.');
  }

  const current = releases[0]?.version ?? null;
  const version = nextVersion(current, bump);
  const heading = `## [${version}] — ${todayInManila()}${title ? ` — ${title}` : ''}`;

  // Rebuild: preamble, fresh [Unreleased], the new release, then everything from the old newest
  // release onward (its link refs included).
  const preamble = lines
    .slice(0, unreleased.line - 1)
    .join('\n')
    .trimEnd();
  const restStart = releases.length
    ? releases[0].line - 1
    : lines.findIndex((l) => LINK_REF.test(l));
  let rest = restStart >= 0 ? lines.slice(restStart).join('\n') : '';

  const unreleasedLink = `[Unreleased]: ${REPO_URL}/compare/v${version}...HEAD`;
  const versionLink = `[${version}]: ${
    current
      ? `${REPO_URL}/compare/v${current}...v${version}`
      : `${REPO_URL}/releases/tag/v${version}`
  }`;
  rest = rest.replace(/^\[Unreleased\]: .*$/m, `${unreleasedLink}\n${versionLink}`);

  const output = [
    preamble,
    '',
    UNRELEASED_HEADING,
    '',
    UNRELEASED_PLACEHOLDER,
    '',
    '---',
    '',
    heading,
    '',
    notes,
    '',
    rest.trimEnd(),
    '',
  ].join('\n');

  const packages = VERSIONED_PACKAGES.map((path) => {
    const pkg = JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
    return { path, json: `${JSON.stringify(withVersion(pkg, version), null, 2)}\n` };
  });

  const errors = validate(
    output,
    VERSIONED_PACKAGES.map((path) => ({ path, version })),
  );
  if (errors.length)
    throw new ChangelogError(`Generated changelog is invalid:\n  - ${errors.join('\n  - ')}`);

  if (dryRun) {
    console.log(`[dry run] ${current ?? '(none)'} → ${version}\n\n${heading}\n\n${notes}\n`);
    console.log(`[dry run] would update CHANGELOG.md and ${VERSIONED_PACKAGES.join(', ')}`);
    return;
  }

  writeFileSync(CHANGELOG_PATH, output);
  for (const { path, json } of packages) writeFileSync(join(ROOT, path), json);

  console.log(`Released ${current ?? '(none)'} → ${version} in CHANGELOG.md and package.json files.

Next (docs/RELEASING.md):
  1. Review the diff, then commit:   git commit -am "[RELEASE] chore: Release v${version}"
  2. Open a PR development → main and merge it.
  3. The Release workflow tags v${version} on main and publishes the GitHub Release.
  4. Bring the tag back:              git checkout development && git pull && git merge origin/main`);
}

// ---------------------------------------------------------------------------------------------
// versions / notes / title — read-only helpers for the Release workflow

function findRelease(version) {
  const { releases } = parse(readFileSync(CHANGELOG_PATH, 'utf8'));
  const found = releases.find((r) => r.version === version?.replace(/^v/, ''));
  if (!found) throw new ChangelogError(`No release "${version}" in CHANGELOG.md`);
  return { found, releases };
}

function main() {
  const [command, ...args] = process.argv.slice(2);
  switch (command) {
    case 'check':
      return check();
    case 'release':
      return release(args);
    case 'versions':
      return console.log(
        parse(readFileSync(CHANGELOG_PATH, 'utf8'))
          .releases.map((r) => r.version)
          .join('\n'),
      );
    case 'notes': {
      const { found, releases } = findRelease(args[0]);
      const link = expectedLink(releases, releases.indexOf(found));
      const range = found.endDate ? `${found.date} → ${found.endDate}` : found.date;
      return console.log(`_Released ${range}_\n\n${found.body}\n\n**Full changelog:** ${link}`);
    }
    case 'title': {
      const { found } = findRelease(args[0]);
      return console.log(`v${found.version}${found.title ? ` — ${found.title}` : ''}`);
    }
    default:
      throw new ChangelogError(
        'Commands: check | release <bump> | versions | notes <v> | title <v>',
      );
  }
}

try {
  main();
} catch (error) {
  if (!(error instanceof ChangelogError)) throw error;
  console.error(error.message);
  process.exit(1);
}
