"""Section C: refactorings (read from real Git history at build time) and code organization."""
from reportlab.platypus import Spacer

from common import H1, H2, H3, H4, P, bullets, code_block, esc, git, kv_table, make_table

REPO_URL = "https://github.com/rrraine/topsprep"


def show(rev, path):
    return git("show", f"{rev}:{path}")


def lines(text, start, end):
    return "\n".join(text.splitlines()[start - 1:end])


def between(text, a, b, include_b=True):
    i = text.index(a)
    j = text.index(b, i) + (len(b) if include_b else 0)
    return text[i:j]


def commit_info(h):
    out = git("show", "-s", "--format=%H|%an|%ad|%s", "--date=short", h).strip().split("|", 3)
    return out


def refactor_block(n, title, h, smell, technique, why, before_cap, before, after_cap, after, note=None):
    full, author, date, subject = commit_info(h)
    f = [H3(f"C.1.{n} {title}")]
    f.append(kv_table([
        ("Commit", f"{esc(h)} - {esc(subject)}<br/>Author recorded in Git: {esc(author)}, {esc(date)}<br/>"
                   f"Link: {REPO_URL}/commit/{full}"),
        ("Code smell / problem", smell),
        ("Technique applied", technique),
    ], widths=(1.2, 4)))
    f.append(H4("BEFORE"))
    f += code_block(before, before_cap)
    f.append(H4("AFTER"))
    f += code_block(after, after_cap)
    f.append(H4("Why this improves the code"))
    f.append(P(why))
    if note:
        f.append(P(f"<i>{note}</i>", "small"))
    return f


def section_c():
    f = H1("C. Code Refactoring and Implementation Quality")
    f.append(H2("C.1 Refactorings"))
    f.append(P("Three refactorings were verified from Git history. For each one the BEFORE and AFTER code below is read directly "
               "from the parent and the commit itself, not reconstructed. Commit links point to the repository's origin remote."))

    # ---- 1: extract hook
    pre = show("d40c237^", "apps/student/app/dashboard/page.tsx")
    before1 = (between(pre, "const EMPTY_SIDEBAR_IDENTITY", "return false;\n}") + "\n\n// ... inside the component:\n"
               + between(pre, "const identityCookiePresent", "EMPTY_SIDEBAR_IDENTITY;"))
    hook = show("d40c237", "packages/ui/src/hooks/useSessionIdentity.ts")
    post = show("d40c237", "apps/student/app/dashboard/page.tsx")
    after1 = hook.strip() + "\n\n// apps/student/app/dashboard/page.tsx, inside the component:\n" + between(post, "const sessionIdentity", "'Student');")
    f += refactor_block(
        1, "Extract the session-identity hook", "d40c237",
        "Duplicated code: the same useSyncExternalStore logic for reading the identity cookie safely during hydration was "
        "copy-pasted into 13 Student and Admin pages.",
        "Extract Method (a reusable React hook, packages/ui/src/hooks/useSessionIdentity.ts) and Remove Duplicated Code.",
        "Every page now has a one-line call. The hydration-safe behaviour (server snapshot during hydration, real identity afterwards) "
        "lives in one tested place, so a fix there reaches all 13 pages. The commit message records 40 lines of duplication removed.",
        "Dashboard page before: local helper functions and a 6-line useSyncExternalStore call",
        before1, "Shared hook (new file) and the dashboard page after", after1)

    # ---- 2: error-parsing consolidation
    pre2 = show("4310bfa^", "apps/student/lib/auth-api.ts")
    before2 = between(pre2, "/**\n * @description Thrown by `login`/`register`", "return `${operation} failed: ${response.status}`;\n}")
    api = show("4310bfa", "packages/ui/src/lib/api-error.ts")
    after2 = lines(api, 1, 26) + "\n// ...\n\n// apps/student/lib/auth-api.ts after the commit:\n" + between(show("4310bfa", "apps/student/lib/auth-api.ts"), "import { ApiError as AuthApiError", "export { AuthApiError };")
    f += refactor_block(
        2, "Consolidate duplicated API error handling", "4310bfa",
        "Duplicated code: the Student and Admin apps each carried a byte-identical AuthApiError class, and three near-duplicate "
        "inline error-body parsers were scattered across lib/*-api.ts files.",
        "Extract Class / Move Method into a shared module (@topsprep/ui/api-error) and Remove Duplicated Code, with a re-export "
        "that keeps the old AuthApiError name working.",
        "One ApiError class and one readApiErrorMessage now serve both apps, typed against the shared ApiErrorResponse. "
        "The commit touched 9 files for +94 / -86 lines, and existing instanceof AuthApiError checks keep working unchanged.",
        "apps/student/lib/auth-api.ts before: its own error class and parser", before2,
        "Shared module (first lines) and the new import/re-export", after2,
        note="This commit is labelled 'feat' in its message but its body describes a consolidation of duplicated code with no new behaviour, "
             "so it is counted here as a refactoring.")

    # ---- 3: rename
    pre3 = show("ac3e854^", "apps/api/src/student/exam-countdown.util.ts")
    post3 = show("ac3e854", "apps/api/src/student/exam-countdown.util.ts")
    before3 = between(pre3, "export function toExamCountdown(", "topcitGoalLevelLabel(goalLevel);")
    after3 = between(post3, "export function toExamCountdown(", "topcitGoalLevelLabel(goalCompetencyLevel);")
    dto_b = between(show("ac3e854^", "apps/api/src/student/dto/update-exam-goal.dto.ts"), "@IsInt()", "goalLevel?: number;")
    dto_a = between(show("ac3e854", "apps/api/src/student/dto/update-exam-goal.dto.ts"), "@IsInt()", "goalCompetencyLevel?: number;")
    f += refactor_block(
        3, "Rename goalLevel to goalCompetencyLevel", "ac3e854",
        "Inconsistent naming: the User field goalLevel did not match the schema's CompetencyLevel concept, so the name hid what the "
        "number refers to across the database, DTOs, shared types, services and frontend.",
        "Rename Field / Rename Variable, carried through the layers by a migration that renames the column and its CHECK "
        "constraint in place (no data loss).",
        "The name now says what it is (a competency level) and matches the schema. One concept has one name from the database column to "
        "the DTO to the countdown utility, which reduces misreads. UI-local identifiers for the level picker were intentionally left unchanged.",
        "exam-countdown.util.ts and update-exam-goal.dto.ts before", before3 + "\n\n" + dto_b,
        "The same code after the rename", after3 + "\n\n" + dto_a)

    f.append(H3("C.1.4 Verification notes"))
    f += bullets([
        "Other commits with 'refactor' in their subject (for example 784ac28, 45f11a3, 6b1eb02) are mostly styling, formatting or feature-adjacent "
        "changes and were not counted, because they do not show a clear structural improvement of existing code.",
        "Commit 2641ddc (schema rebrand with Question/Option/Answer naming) is a genuine large rename refactoring, but it is entangled "
        "with a schema redesign, so it is described in D.1 instead of being used as a before/after example.",
        "Three verified refactorings meets the requirement; further candidates would be extracting the long student.service.ts "
        "(about 1,200 lines of tests suggest a large service) into smaller services.",
    ], "bullet")

    f.append(H2("C.2 Code Organization"))
    f.append(P("Pebble is a Turborepo/pnpm monorepo. <b>apps/student</b> and <b>apps/admin</b> are Next.js App Router frontends "
               "(app/ routes, app/constants/ for route and copy constants, lib/ for API clients, hooks/ for data hooks). "
               "<b>packages/ui</b> holds shared React components and client libraries (session, auth-token, api-error), "
               "<b>packages/types</b> the *.interface.ts payload shapes shared with the API, and <b>packages/db</b> the Prisma schema, "
               "migrations, seed scripts and the generated client published as @topsprep/db. <b>apps/api</b> is a NestJS modular monolith: "
               "only auth/, student/ and admin/ expose controllers; content-bank/, progress-sync/, roadmap/, mock-exam/, notifications/, "
               "ai-gateway/, execution/, mail/, school/ and support/ are internal services called module to module. Controllers stay "
               "thin and call services; DTOs validate input with class-validator; PrismaService and Redis services isolate persistence. "
               "Files are kebab-case, classes PascalCase, with *.util.ts for pure logic and *.spec.ts beside the code they test. "
               "Schema changes go only through Prisma migrations."))
    return f
