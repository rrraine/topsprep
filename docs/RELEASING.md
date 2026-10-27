# Releasing & Versioning

How TOPSPREP gets version numbers, how to cut a release, and how `CHANGELOG.md` must be written.
Tooling: `scripts/changelog.mjs` (run through `pnpm release` / `pnpm changelog:check`) and
`.github/workflows/release.yml`.

## 1. Version numbers

We use [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`.

| Bump    | When                                                 | Example           |
| ------- | ---------------------------------------------------- | ----------------- |
| `MAJOR` | Breaking change or a big product milestone           | `1.0.0` (rebrand) |
| `MINOR` | New features, nothing broken                         | `0.7.0` → `0.8.0` |
| `PATCH` | Bug fixes only                                       | `0.8.0` → `0.8.1` |
| `-rc.N` | Release candidate before a big release (pre-release) | `1.0.0-rc.1`      |

- **Version by release, not by sprint.** A sprint is how we plan work. A version marks something
  shipped to prod. A sprint can ship zero, one or several releases, and a hotfix gets its own
  patch version mid-sprint. Put the sprint number in the changelog notes if useful, never in the
  version.
- **Pre-1.0 (`0.x`)** means features are still changing. `1.0.0` is reserved for the **Pebble
  rebrand** launch.
- **One product version.** Root `package.json`, `apps/student`, `apps/admin` and `apps/api` always
  carry the same version. `packages/*` are internal, never published, and stay at `0.0.0`.
- `0.1.0`–`0.7.0` were assigned retroactively (2026-10-27) from the merged-PR history.

## 2. Where versions live

| Thing                     | Lives on                           | Who creates it                            |
| ------------------------- | ---------------------------------- | ----------------------------------------- |
| `version` in package.json | Release PR → `main`                | `pnpm release` (you)                      |
| `CHANGELOG.md` entry      | Release PR → `main`                | You write `[Unreleased]`; script dates it |
| Git tag `vX.Y.Z`          | The `main` commit deployed to prod | Release workflow (automatic)              |
| GitHub Release page       | GitHub → Releases                  | Release workflow (automatic)              |

- **Tags only go on `main`.** `main` auto-deploys to prod, so a tag means "this exact commit is
  live". Never tag `development` or a feature branch.
- **`development` gets tags by merging `main` back** after each release (step 5 below). A tag
  belongs to a commit, not a branch, so once `development` contains that commit it "has" the tag.
- **Dev deploys are not releases.** Identify a dev build by its commit hash.
- **Branches:** `main` (prod, tagged), `development` (integration + dev environment), and an
  optional short-lived `release/<version>` freeze branch (§4a). Never tag any branch but `main`,
  except plain `-rc.N` tags on a freeze branch.

## 3. Day to day: keep `[Unreleased]` current

Every PR with a change a student or admin would notice adds a line under `## [Unreleased]` in
`CHANGELOG.md`, in the same PR. Pure refactors, tests and tooling can skip it.

```md
## [Unreleased]

### Student

- Short Answer items now accept common spelling variants (PR #52).

### Admin

- Content Bank can filter by competency domain (PR #53).
```

- **Groups:** only these six `###` headings, each at most once: `Everyone` (both apps),
  `Student`, `Admin`, `Mastery`, `Security`, `Under the hood`. Each one becomes the badge in
  front of its lines on `/changelog` (`Under the hood` shows as "internal").
- **Bullets:** every change is a `- ` bullet under a group. Write for a reader who doesn't read
  code: what they can now do, not which file changed.
- **PR numbers:** add them as `(PR #52)` or `(PR #52, #53)`. The page moves them out of the line
  into a "Shipped in PRs …" footer, so write the sentence so it still reads well without them.
- **Inline formatting:** `**bold**`, `` `code` `` and `[text](https://…)` only.
- **Summary (optional):** one plain sentence above the first group. It's shown under the release
  title, so it's worth adding before you cut the release.
- Replace the "Nothing yet…" placeholder line with your first entry.

## 3a. The `/changelog` page

The Student app serves `CHANGELOG.md` at **`/changelog`** (`apps/student/app/changelog/`). It's
public: signed-out visitors and both roles can open it. It's built once at `next build`
(force-static), so it updates on the next deploy after a release. `[Unreleased]` is never shown.
It uses the Pebble rebrand palette (`--color-pb-*` tokens in `packages/ui/src/styles/theme.css`).

## 4. Cutting a release

Do this at the end of a sprint, if `[Unreleased]` has something worth shipping, or any time for a
hotfix.

```bash
git checkout development && git pull

pnpm release minor --dry-run                    # preview: shows the next version + notes
pnpm release minor --title "Short release name" # patch | minor | major | exact X.Y.Z
```

`pnpm release`:

1. Validates `CHANGELOG.md` and refuses to run if `[Unreleased]` is empty.
2. Moves `[Unreleased]` into `## [X.Y.Z] — YYYY-MM-DD — Title` (today's date, Asia/Manila).
3. Adds a fresh `[Unreleased]` section and fixes the compare links at the bottom.
4. Sets `version` in all four `package.json` files.

It does **not** commit, tag or push. Then:

```bash
git diff                                       # check the entry reads well
git commit -am "[RELEASE] chore: Release vX.Y.Z"
git push
```

Open a PR **`development` → `main`** titled `[RELEASE] chore: Release vX.Y.Z` and merge it.

## 4a. Freeze branch (big or risky releases only)

Normal sprints use no release branch: features merge into `development` as they finish, so the dev
environment tests them continuously. Cut a **`release/<version>`** branch only when a release needs
stabilizing while new work keeps landing on `development` (e.g. `1.0.0`).

It is cut **from** `development` at freeze time. It is not a place to collect work beforehand.

1. **Cut it:**
   ```bash
   git checkout development && git pull
   git checkout -b release/1.0.0 && git push -u origin release/1.0.0
   ```
2. **Fixes only.** Stabilization PRs go into `release/1.0.0` (branch `fix/<author>/<description>`
   off it), each with its `[Unreleased]` line. CI runs on those PRs. New features keep going to
   `development` and wait for the next release.
3. **Release candidates (optional).** Mark a build to test with a plain tag on the branch:
   ```bash
   git tag -a v1.0.0-rc.1 -m "v1.0.0-rc.1" && git push origin v1.0.0-rc.1
   ```
   RC tags are the one exception to "never tag by hand": no changelog entry, no `package.json`
   bump. Only the real version gets those. The release branch is not auto-deployed (Deploy only
   covers `main` and `development`), so test it locally with `pnpm dev` on the branch.
4. **Ship it.** On the release branch run `pnpm release 1.0.0 --title "…"` (or `minor` /
   `patch`), commit `[RELEASE] chore: Release v1.0.0`, and open a PR **`release/1.0.0` → `main`**.
   Merging it triggers §5 as usual.
5. **Back-merge and clean up.** Merge `main` into `development` (§5) so the fixes and version
   reach it, then delete `release/1.0.0`.

Keep a freeze branch short-lived (days, not weeks). The longer it lives, the more it drifts from
`development`.

## 5. What happens after merge (automatic)

1. **CI** runs on `main`, including `pnpm changelog:check`.
2. **Deploy** ships `main` to prod.
3. **Release** (`.github/workflows/release.yml`) tags `vX.Y.Z` on that commit and publishes a
   GitHub Release whose notes are the version's changelog section.

Then bring `main` back into `development`, so it has the tag and any hotfixes:

```bash
git checkout development && git pull && git merge origin/main && git push
```

## 6. Hotfixes

A fix that can't wait for the sprint: branch `fix/<author>/<description>` off `main`, add the
entry under `[Unreleased]`, run `pnpm release patch`, PR into `main`, then do the merge-back from
§5.

## 7. The `1.0.0` rebrand release

Use the freeze branch (§4a): cut `release/1.0.0` from `development`, stabilize it with fix-only
PRs, tag `v1.0.0-rc.1`, `-rc.2`, … for test builds, then ship:

```bash
pnpm release 1.0.0 --title "Pebble"   # on release/1.0.0, then PR into main
```

Release candidates are plain tags and have no changelog entry. Don't run `pnpm release` with an
`-rc` version for them.

## 8. `CHANGELOG.md` format rules

`pnpm changelog:check` enforces these in CI and the pre-release step, so every entry renders the
same on GitHub, on its GitHub Release page and on the in-app changelog page:

- Exactly one `## [Unreleased]` section, first.
- Release headings exactly `## [X.Y.Z] — YYYY-MM-DD`, optionally `→ YYYY-MM-DD` (a date range,
  used for the retroactive entries) and `— Title`. The separators are em dashes (`—`) and an arrow
  (`→`), not `-` or `->`.
- Newest first, no duplicates, real dates, no empty releases.
- Release body: an optional one-paragraph summary, then `###` groups from the list in §3 (each
  used once, none empty), with only `- ` bullets under them. The `/changelog` build also fails on
  an unknown group, so a bad entry never reaches the page.
- A link reference at the bottom for `[Unreleased]` and every version, pointing to its GitHub
  compare range (the oldest points to its tag page). `pnpm release` writes these. Only hand-edit
  them when fixing an old entry.
- The newest version equals `version` in all four `package.json` files.

Editing an old entry's wording is fine. Don't change a released version's number or date.

## 9. Backfilling GitHub Releases

The workflow only publishes Releases for versions that have a tag on GitHub. For tags created by
hand (e.g. the retroactive `v0.1.0`–`v0.6.0`): `git push origin v0.1.0 v0.2.0 …`, then run
**Actions → Release → Run workflow** on `main`. It skips any version that already has a Release.

## 10. Commands

```bash
pnpm changelog:check                         # validate CHANGELOG.md + package versions
pnpm release <patch|minor|major|X.Y.Z> [--title "…"] [--dry-run]
node scripts/changelog.mjs versions          # released versions, newest first
node scripts/changelog.mjs notes 0.7.0       # one version's release notes
```
