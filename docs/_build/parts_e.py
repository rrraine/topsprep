"""Section E: Software Test Document following docs/SoftwareTesting.pdf, updated with real execution results."""
import json
import os
import re
import subprocess

from reportlab.lib.units import inch
from reportlab.platypus import PageBreak, Spacer

from common import (
    Counter, BODY_W, H1, H2, H3, H4, HERE, P, PlaceholderBox, REPO, S, bullets, code_block, esc, kv_table, make_table,
    shot_placeholder, table_caption,
)

LOG = os.environ.get("API_UNIT_LOG", "")
RUN_DATE = "2026-11-09"
E2E_DATE = "2026-11-10"
E2E_LOG = os.path.join(HERE, "api-e2e.log")
TESTER_PH = '<font color="#7a5c00"><b>[TEAM TO PROVIDE: tester name]</b></font>'

CASES = json.load(open(os.path.join(HERE, "template_cases.json"), encoding="utf-8"))

FIX = {
    "A": "Fixture A: test DB migrated; one local student maria.santos@cit.edu and one Google-linked student ana.google@gmail.com (googleId g-1001).",
    "B": "Fixture B: logged-in student with targetExamDate 2026-11-15 and goal level 2; clock fixed at 2026-10-05T02:00:00Z (10:00 Manila).",
    "C": "Fixture C: students Juan (caller) and Maria; one syllabus topic T1; clock fixed at 2026-10-05T02:00:00Z.",
    "D": "Fixture D: logged-in Admin and a Content Bank fixture of practice items and drafts (PracticeItem / ItemDraft era).",
    "E": "Fixture E: logged-in Admin and students pedro, maria and juan; Juan holds a valid access token.",
}
MOD = {"REG": ("A", "Account Registration"), "EXM": ("B", "Exam Goal and Countdown"), "STK": ("C", "Practice Session and Study Streak"),
       "CB": ("D", "Content Bank Browsing and Filtering"), "USR": ("E", "Admin Student Account Management")}

AS = "apps/api/src/auth/auth.service.spec.ts"
EC = "apps/api/src/student/exam-countdown.util.spec.ts"
PS = "apps/api/src/progress-sync/progress-sync.service.spec.ts"

# case id -> (spec file, test title(s), note)
PASS = {
    "REG-01": (AS, "register > creates a Student account with a hashed password and returns a signed session",
               "Service level. The expected result changed since the template: register no longer sets a refresh cookie because the email must be verified before first login."),
    "REG-02": (AS, "register > throws ConflictException on a duplicate email (Prisma P2002)", "Service level; the 409 mapping is NestJS's ConflictException."),
    "REG-22": (AS, "register > never accepts a client-supplied role - always hardcodes Student", ""),
    "REG-25": (AS, "loginOrRegisterWithGoogle > registers a new Student account on first sign-in, pre-verified", "Service level; the redirect is not exercised."),
    "REG-26": (AS, "loginOrRegisterWithGoogle > rejects with ConflictException when the email already belongs to a local account", "Service level."),
    "REG-27": (AS, "loginOrRegisterWithGoogle > logs in an existing account matched by googleId, without creating a new one", "Service level."),
    "REG-28": (AS, "loginOrRegisterWithGoogle > rejects an unverified Google email without querying the database", "Service level (UnauthorizedException)."),
    "REG-30": (AS, "register > rethrows unexpected errors instead of swallowing them", ""),
    "STK-28": (PS, "getStudyActivitySummary > skips a SUBMITTED row that has no completedAt but still counts it as a completed session", "Mocked query, as the case describes."),
    "REG-32": (AS, "loginOrRegisterWithGoogle unexpected create error > rethrows a non-P2002 database error instead of masking it as a conflict", ""),
    "REG-31": (AS, "loginOrRegisterWithGoogle > throws ConflictException on a duplicate-email race during create (Prisma P2002)", ""),
    "EXM-17": (AS + " and " + EC, "updateStudentExamGoal > clears both date columns when targetExamDate is explicitly nulled; daysUntilExamFrom > is null when no exam date is set",
               "The exam date is now stored in targetExamDate / customTargetExamDate."),
    "EXM-20": (EC, "toExamCountdown > returns the all-zero/null empty state when no exam date is set", ""),
    "EXM-21": (EC, "toExamCountdown > counts down to 00:00 Asia/Manila on the exam date; splits a partial-day remainder into days/hours/minutes",
               "The spec uses its own dates; the behaviour class matches this case."),
    "EXM-22": (EC, "toExamCountdown > shows 0 days 0 hours 1 minute one minute before the exam start (23:59 Manila)", ""),
    "EXM-23": (EC, "toExamCountdown > clamps to all-zero exactly at the exam instant", ""),
    "EXM-24": (EC, "toExamCountdown > clamps to all-zero once the exam instant has passed, but keeps the date label", ""),
    "STK-02": (PS, "startSession > creates a bare session for ZEN with no config", "The final session API takes a config for TARGETED sessions and none for ZEN."),
    "STK-10": (PS, "completeSession > marks the session submitted, scoped to its owner and to IN_PROGRESS", ""),
    "STK-11": (PS, "completeSession > throws NotFoundException ... (wrong owner, missing session, or already SUBMITTED)", ""),
    "STK-12": (PS, "completeSession > throws NotFoundException ... (wrong owner, missing session, or already SUBMITTED)", ""),
    "STK-14": (PS, "getStudyActivitySummary > reports no data when the student has never completed a session", ""),
    "STK-15": (PS, "getStudyActivitySummary > counts a streak of 1 when only today has a completed session", ""),
    "STK-16": (PS, "getStudyActivitySummary > keeps a live streak alive when today has no session yet, but resumes from yesterday", ""),
    "STK-17": (PS, "getStudyActivitySummary > resets to 0 once the last activity is more than a day stale", ""),
    "STK-20": (PS, "getStudyActivitySummary > counts consecutive days including today, and stops at a gap", ""),
}

from e2e_map import E2E, E2E_FAIL  # noqa: E402

FAIL = E2E_FAIL

# Kept (not deleted) so the numbering stays intact; stays Not Executed with a not-applicable note.
_NA = ("Not applicable: no longer needed. The coding / short-answer / diagramming filter values and the PracticeItem "
       "fixture this case relied on were removed when Question replaced PracticeItem, so it is not run.")
RETIRED = {cid: _NA for cid in ("CB-07", "CB-09", "CB-10", "CB-11", "CB-12")}


def reason(c):
    cid = c["id"]
    if cid in RETIRED:
        return RETIRED[cid]
    pre = cid.split("-")[0]
    if pre == "REG":
        return "Not executed: no unit test asserts this case; no e2e test in apps/api/test covers it (the e2e suite was run against PostgreSQL and Redis on " + E2E_DATE + ")."
    if pre == "EXM":
        return "Not executed: covered only by DTO validation or by data-specific cases that neither the unit tests nor the e2e suite contain (e2e suite run on " + E2E_DATE + ")."
    if pre == "STK":
        if cid in ("STK-07", "STK-08", "STK-09"):
            return "Not executed: the 6-hour idle rule moved to the scheduled sweepAbandonedSessions task; the case needs rewriting against that task."
        return "Not executed: no unit test asserts this exact case and no e2e test covers it (e2e suite run on " + E2E_DATE + ")."
    if pre == "CB":
        return "Not executed: the fixture uses the removed PracticeItem / ItemDraft tables, the listing now reads Question / QuestionDraft, and no unit test covers GET /admin/content-bank/items listing; the case needs rewriting."
    return "Not executed: no unit test or e2e test covers the admin user list or revoke-sessions endpoint (e2e suite run on " + E2E_DATE + ")."


def status_of(cid):
    if cid in FAIL:
        return "Fail"
    return "Pass" if (cid in PASS or cid in E2E) else "Not Executed"


def _short(s):
    s = s.replace(" (Section 3 introduction)", "").replace(" (Supertest)", "")
    s = re.sub(r"with the JSON body in 3\.\d+\.\d+", "with the test data", s)
    s = re.sub(r" with 3\.\d+\.\d+\.?$", ".", s)
    s = s.replace("Query the users table for the email and compare the row (or its absence)", "Query users and compare")
    return s


def passed():
    return [c for c in CASES if status_of(c["id"]) == "Pass"]


def failed():
    return [c for c in CASES if status_of(c["id"]) == "Fail"]


# ---------------------------------------------------------------- coverage parsing
def coverage_rows():
    if not LOG or not os.path.exists(LOG):
        return None, []
    rows = []
    allfiles = None
    for ln in open(LOG, encoding="utf-8", errors="replace"):
        m = re.match(r"\s*(All files|src/[\w-]+|[\w./-]+\.ts)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|", ln)
        if m:
            row = (m.group(1), m.group(2), m.group(3), m.group(4), m.group(5))
            if m.group(1) == "All files":
                allfiles = row
            else:
                rows.append(row)
    return allfiles, rows


def e2e_summary():
    if not os.path.exists(E2E_LOG):
        return ""
    return "\n".join(l.strip() for l in open(E2E_LOG, encoding="utf-8", errors="replace") if re.search(r"Test Files|Tests ", l))


def e2e_counts():
    txt = open(E2E_LOG, encoding="utf-8", errors="replace").read() if os.path.exists(E2E_LOG) else ""
    return (txt.count(" ✓ "), txt.count(" × "))


def run_summary():
    if not LOG or not os.path.exists(LOG):
        return ""
    txt = open(LOG, encoding="utf-8", errors="replace").read()
    keep = [l for l in txt.splitlines() if re.search(r"Test Files|Tests\s|Start at|Duration|Coverage report|% Coverage", l)]
    return "\n".join(l.strip() for l in keep)


def tool_versions():
    pkg = json.load(open(os.path.join(REPO, "apps", "api", "package.json"), encoding="utf-8"))
    dev = pkg.get("devDependencies", {})
    dep = pkg.get("dependencies", {})
    node = subprocess.run(["node", "--version"], capture_output=True, text=True).stdout.strip()
    return node, dev.get("vitest", "?"), dev.get("@vitest/coverage-v8", "?"), dep.get("@nestjs/core", "?")


def section_e():
    f = H1("E. Testing and Quality Assurance")
    f.append(P("This section is the updated Software Test Document. It keeps the structure, headings, module split (A to E), terminology and "
               "case IDs of the team's original document, docs/SoftwareTesting.pdf (version 1.0, 112 pages, 131 test cases), and updates it against "
               "the final code and a real test run. Unlike the original, which was a design-only exercise, results are now recorded: a case is "
               "<b>Pass</b> only where a named automated test that was actually run asserts it, a case is <b>Fail</b> where such a test ran and did not meet the case's expected result, and every other case is <b>Not Executed</b>."))

    passed_n = len(passed())
    total = len(CASES)
    node, vitest, cov, nest = tool_versions()

    f.append(H2("E.1 Updated Software Test Document"))
    f.append(H3("1. Introduction"))
    f.append(H4("1.1 System Overview"))
    f.append(P("Pebble (working name TOPSPrep) is an AI-adaptive web app that helps Filipino BSIT/BSCS students review for the TOPCIT exam. "
               "A Student app and an Admin app (both Next.js) use one NestJS modular-monolith backend and a PostgreSQL database through Prisma, with Redis for rate limits and token revocation. "
               "The five test modules are unchanged from the original document: A Account Registration (SDD 1.1), B Exam Goal and Countdown, "
               "C Practice Session and Study Streak, D Content Bank Browsing and Filtering, and E Admin Student Account Management."))
    f.append(H4("1.2 Test Approach"))
    f.append(P("Four design techniques were used for every module: Equivalence Partitioning (EP, called EV in the original), Boundary Value Analysis (BVA), "
               "Decision Table testing and statement/branch coverage. The original document traced coverage by hand against commit a1e9518. "
               "Since then the schema was rewritten (Question replaced PracticeItem, STUDY_AREA mode was removed, email verification was added), so each case was re-checked against the final code. "
               "Execution covered two layers: the repository's automated <b>unit</b> tests (Vitest, 2026-11-09) and the HTTP <b>e2e</b> tests (Vitest + Supertest) run on 2026-11-10 against local PostgreSQL 17 and Redis 7 started from infra/docker-compose.yml."))
    f.append(H4("1.3 Definitions and Acronyms"))
    f.append(make_table(["Term", "Definition"], [
        ["EP / EV", "Equivalence Partitioning: dividing an input into classes the system treats alike, so one value represents each class."],
        ["BVA", "Boundary Value Analysis: testing at and next to the edges of a valid range (min-1, min, min+1, nominal, max-1, max, max+1)."],
        ["Decision table", "A table of conditions and rules mapping each combination to an action; '-' means the outcome does not depend on that condition."],
        ["Pass", "A case whose result was observed in a real run of a named automated test."],
        ["Fail", "A case where a test that was run did not meet the case's expected result."],
        ["Not Executed", "A case that was not run, or could not be mapped to a test that was run. It is not counted as Pass or Fail."],
        ["Not applicable", "A Not Executed case that is no longer needed because its feature no longer exists in the final code; the row is kept so case numbering is unchanged."],
        ["DTO / JWT / bcrypt / citext / P2002", "As defined in the original document: request validation class, session token, password hash (72-byte limit), case-insensitive email column, Prisma unique-violation code."],
        ["Study day", "A calendar date in the Asia/Manila timezone, used by the streak and the countdown."],
    ], [1.2, 4.5]))

    f.append(H3("2. Test Plan"))
    f.append(H4("2.1 Features to be Tested"))
    f += bullets([
        "<b>Module A - Account Registration:</b> email format, length (254) and case-insensitive duplicate rejection; password length 8 to 72 and complexity; optional names up to 100; Student-only role; Google profile handling (missing, unverified, linked, new). <i>Changed:</i> a password account must now verify its email before logging in.",
        "<b>Module B - Exam Goal and Countdown:</b> goal level 1 to 5; exam date not in the past and not more than 5 years ahead; null clears; countdown in days, hours and minutes to 00:00 Manila, clamped at zero. <i>Changed:</i> field renamed goalCompetencyLevel; official ExamDate rows and a custom date column.",
        "<b>Module C - Practice Session and Study Streak:</b> starting and completing sessions, stale-session sweep, streak over Asia/Manila days with a 400-day lookback. <i>Changed:</i> STUDY_AREA / topicId removed; sessions are TARGETED, ZEN or MOCK_EXAM.",
        "<b>Module D - Content Bank Browsing and Filtering:</b> pagination, type / difficulty / status / topic filters and status mapping. <i>Changed:</i> the data model is now Question with QuestionItem / QuestionDraft markers; the original fixtures are obsolete.",
        "<b>Module E - Admin Student Account Management:</b> student-only paginated list, email search, placeholder fields, revoke-sessions.",
    ])
    f.append(H4("2.2 Features not to be Tested"))
    f += bullets([
        "Login, refresh, logout and password reset internals (UC-1.2); they are only used as preconditions here, although AuthService unit tests exist for them.",
        "Rate limiting guards and the Google OAuth state check; third-party internals (bcrypt, JWT signing, Redis, Prisma).",
        "UI rendering of the Next.js clients, and non-functional requirements (performance, load, uptime).",
        "Features not in these five modules: Mock Exam, AI grading, Roadmap and Pre-Assessment have their own unit tests in the repository but no cases in this document.",
    ])
    f.append(H4("2.3 Testing Tools and Environment"))
    f.append(make_table(["Item", "Value"], [
        ["Language / runtime", f"TypeScript, Node.js {node} (engine requirement >= 20)"],
        ["Framework under test", f"NestJS {nest} (apps/api), class-validator for DTOs"],
        ["Data layer", "PostgreSQL via Prisma 7; Redis"],
        ["Unit test runner", f"Vitest {vitest} (apps/api, files *.spec.ts); command used: pnpm --filter api exec vitest run --coverage"],
        ["Coverage tool", f"@vitest/coverage-v8 {cov}"],
        ["API (e2e) tests", "Vitest + Supertest in apps/api/test/ (command: pnpm --filter api test:e2e); run on 2026-11-10 against PostgreSQL 17 and Redis 7 (Docker). Before the run the pending migration 20261105211106_add_user_first_suggested_topic was applied to the local dev database."],
        ["Test doubles", "Unit tests: PrismaService and TokenRevocationService mocked, Google profile stubbed, fake timers fix the clock. E2e tests: real database and Redis; the Google profile is stubbed"],
        ["Source under test", "Current working tree of the repository (branch checked out when the run was made)"],
        ["Run date", RUN_DATE],
    ], [1.3, 4.6]))

    f.append(H4("2.4 Test Design Techniques"))
    f.append(H4("2.4.1 Equivalence Partitioning (EP)"))
    f.append(table_caption("Equivalence classes by input, with the cases that represent them"))
    ep = [
        ["A", "Email", "Well-formed, 254 chars or fewer, not registered [REG-01]", "Malformed [REG-04]; missing [REG-05]; over 254 [REG-08]; already registered, any case [REG-02, 03]"],
        ["A", "Password", "8 to 72 chars with upper, lower, digit [REG-01]", "Missing [REG-12]; under 8 [REG-13]; over 72 [REG-18]; no upper [REG-19]; no lower [REG-20]; no digit [REG-21]"],
        ["A", "First / last name", "Omitted [REG-01]; 1 to 100 chars [REG-23]", "Over 100 [REG-24]"],
        ["A", "Extra role field", "Present, stripped, account stays Student [REG-22]", "(never honoured)"],
        ["A", "Google profile", "Email present and verified; new Google ID [REG-25]; linked ID [REG-27]", "Missing email [REG-29]; unverified [REG-28]; email owned by a local account [REG-26]"],
        ["B", "goalLevel", "Integer 1 to 5 [EXM-01]; omitted [EXM-18]", "Below 1 [EXM-02]; above 5 [EXM-07]; non-integer [EXM-08]"],
        ["B", "targetExamDate", "Today to +5 years [EXM-11, 13]; null clears [EXM-17]; omitted [EXM-01]", "Not a date [EXM-09]; in the past [EXM-10]; more than 5 years out [EXM-16]"],
        ["B", "Countdown state", "No date [EXM-20]; future start [EXM-21]; passed, clamped [EXM-24]", "-"],
        ["C", "mode (retired parts marked)", "ZEN or MOCK_EXAM [STK-02]; STUDY_AREA [STK-01, retired]", "Unknown or missing mode [STK-04, 05]; topicId misuse [STK-03, 06, retired]"],
        ["C", "Session to complete", "Own IN_PROGRESS session [STK-10]", "Already SUBMITTED [STK-11]; another student's [STK-12]; not a UUID [STK-13]"],
        ["C", "Streak shape", "Run ending today [STK-15, 19]; ending yesterday [STK-16]", "No run, or last one 2+ days ago [STK-14, 17]; unfinished sessions [STK-26]"],
        ["D", "page / pageSize", "page >= 1; pageSize 1 to 100; defaults 1 and 20 [CB-01, 16, 20]", "page < 1 [CB-15]; non-integer [CB-25]; pageSize < 1 or > 100 [CB-19, 23]"],
        ["D", "type / difficulty / status", "Valid values and omitted [CB-02 to CB-06, 09 to 11]", "Unknown values [CB-05, 08, 12]; type values retired with QuestionType change [CB-07, 08]"],
        ["E", "page / pageSize / search", "page >= 1; pageSize 1 to 100; search matching a student email in any case [USR-02, 03]", "page < 1 [USR-07]; pageSize < 1 or > 100 [USR-11, 14]; search matching only an Admin [USR-04]"],
        ["E", "Revoke target id", "Existing student UUID [USR-17]", "Not a UUID [USR-18]; unknown id [USR-19] and Admin id [USR-20] (current behaviour, open question)"],
    ]
    f.append(make_table(["Module", "Input", "Valid classes", "Invalid classes"], ep, [0.5, 1.0, 2.4, 2.9], font=7.2))
    f.append(H4("2.4.2 Boundary Value Analysis (BVA)"))
    f.append(table_caption("Boundaries tested (min-1, min, min+1, nominal, max-1, max, max+1) and their cases"))
    bva = [
        ["A", "Email length (min 6, max 254)", "5 chars [REG-09]; 6 [REG-10]; 7 [REG-11]; 21 [REG-01]; 253 [REG-06]; 254 [REG-07]; 255 [REG-08]"],
        ["A", "Password length (8 to 72)", "7 [REG-13]; 8 [REG-14]; 9 [REG-15]; 16 [REG-01]; 71 [REG-16]; 72 [REG-17]; 73 [REG-18]"],
        ["A", "First name length (0 to 100)", "100 [REG-23]; 101 [REG-24]"],
        ["B", "goalLevel (1 to 5)", "0 [EXM-02]; 1 [EXM-03]; 2 [EXM-04]; 3 [EXM-01]; 4 [EXM-05]; 5 [EXM-06]; 6 [EXM-07]"],
        ["B", "Days to exam date (0 to 5 years)", "-1 [EXM-10]; 0 [EXM-11]; +1 [EXM-12]; +60 [EXM-13]; +5y-1 [EXM-14]; +5y [EXM-15]; +5y+1 [EXM-16]"],
        ["B", "Time to exam start (00:00 Manila)", "1 min before [EXM-22]; at start [EXM-23]; after start [EXM-24]"],
        ["C", "Idle time before a session is abandoned (6 h)", "under 6 h [STK-09]; exactly 6 h [STK-08]; over 6 h [STK-07]"],
        ["C", "Streak lookback (400 days)", "399 [STK-21]; 400 [STK-22]; 401 capped at 400 [STK-23]"],
        ["C", "Manila day edge", "23:59:59 [STK-24]; 00:00:00 [STK-25]"],
        ["D", "page and pageSize", "page 0 [CB-15], 1 [CB-16]; pageSize 0 [CB-19], 1 [CB-20], 99 [CB-21], 100 [CB-22], 101 [CB-23]"],
        ["E", "page and pageSize", "page 0 [USR-07], 1 [USR-08]; pageSize 0 [USR-11], 1 [USR-12], 99 [USR-15], 100 [USR-13], 101 [USR-14]"],
    ]
    f.append(make_table(["Module", "Input", "Boundary values and cases"], bva, [0.5, 1.9, 4.4], font=7.4))
    f.append(H4("2.4.3 Decision Table"))
    f.append(table_caption("Module A decision table: registration (local and Google)"))
    f.append(make_table(["Rule", "Path", "Input valid", "Google email verified", "Google ID linked", "Email registered", "Action", "Cases"], [
        ["1", "Local", "Y", "-", "-", "N", "Create Student, hash password, 201 (final: no refresh cookie, verification email sent)", "REG-01, 06, 07, 10, 11, 14 to 17, 22, 23"],
        ["2", "Local", "Y", "-", "-", "Y", "409 Conflict, no record", "REG-02, 03"],
        ["3", "Local", "N", "-", "-", "-", "400 validation error", "REG-04, 05, 08, 09, 12, 13, 18 to 21, 24"],
        ["4", "Google", "N (no email)", "-", "-", "-", "Rejected, ?googleError=missing_email", "REG-29"],
        ["5", "Google", "Y", "N", "-", "-", "401, ?googleError=email_not_verified", "REG-28"],
        ["6", "Google", "Y", "Y", "Y", "-", "Sign in existing account, no new record", "REG-27"],
        ["7", "Google", "Y", "Y", "N", "Y", "409, ?googleError=account_conflict", "REG-26, 31"],
        ["8", "Google", "Y", "Y", "N", "N", "Create Student, googleId set, pre-verified, redirect with code", "REG-25"],
    ], [0.35, 0.5, 0.7, 0.8, 0.7, 0.7, 2.5, 1.2], font=6.9))
    f.append(table_caption("Module B decision tables: exam-date update and countdown"))
    f.append(make_table(["Rule", "Conditions", "Action", "Cases"], [
        ["B1", "targetExamDate absent", "Keep stored date, 204", "EXM-01, 18"],
        ["B2", "Present and null", "Clear date, 204, countdown hidden", "EXM-17"],
        ["B3", "Present, not a valid date", "400 must be a valid date", "EXM-09, 19"],
        ["B4", "Valid, before today (Manila)", "400 cannot be in the past", "EXM-10"],
        ["B5", "Valid, more than 5 years ahead", "400 cannot be more than 5 years out", "EXM-16"],
        ["B6", "Valid, today to +5 years", "Save as UTC midnight, 204", "EXM-11 to 15"],
        ["D1", "No exam date stored", "All zeros, label null, daysUntilExam null", "EXM-20"],
        ["D2", "Date stored, start still in future", "Days / hours / minutes remaining", "EXM-21, 22"],
        ["D3", "Date stored, start passed", "All zeros, label kept, daysUntilExam 0", "EXM-23, 24"],
    ], [0.5, 2.3, 2.9, 1.2], font=7.2))
    f.append(table_caption("Modules C, D and E decision tables (condensed)"))
    f.append(make_table(["Module", "Decision", "Rules and actions", "Cases"], [
        ["C", "Streak", "No SUBMITTED session in 400 days: 0. Completed today: count back from today. Not today but yesterday: count back from yesterday. Neither: 0.", "STK-14 to 28"],
        ["C", "Complete session", "Owner's IN_PROGRESS session: 204 and SUBMITTED. Any other combination: 404.", "STK-10 to 12"],
        ["C", "Start session (retired rule)", "Original rule keyed on STUDY_AREA and topicId; replaced by 'config only on TARGETED'.", "STK-01 to 06"],
        ["D", "Tables queried", "type short-answer: empty list. Otherwise status none: items plus pending and rejected drafts; published: items only; under-review: pending drafts; draft: rejected drafts. Approved drafts never listed.", "CB-01 to 07"],
        ["E", "User listed?", "Role Student and (no search or email contains search, any case): listed. Otherwise hidden.", "USR-01 to 06"],
        ["E", "Revoke sessions", "Not a UUID: 400. Valid UUID: 204 and tokens revoked, even for an unknown id or an Admin (current behaviour; open question).", "USR-17 to 20"],
    ], [0.6, 1.1, 4.1, 1.1], font=7.2))

    f.append(H4("2.4.4 Statement / Branch Coverage Plan"))
    allf, cov_rows = coverage_rows()
    f.append(P("The original document planned 100% statement and branch coverage by manual tracing against commit a1e9518. Those line-number traces no longer apply to the "
               "rewritten code, so the figures are not reproduced. Coverage is now <b>measured</b> by the V8 coverage tool during the unit-test run and reported in E.5."))

    f.append(H3("3. Test Cases"))
    f.append(P(f"All {total} cases from the original document are carried forward with their original IDs. Status uses only Pass, Fail or Not Executed. "
               f"<b>{passed_n} cases are Pass</b>, each tied to a named test that passed in a real run; <b>{len(failed())} Fail</b>; <b>{total - passed_n - len(failed())} are Not Executed</b>. "
               "Where a case maps to a test, the Actual Result names it and notes any difference from the case's wording. "
               "Unit-test evidence is service-level; e2e evidence (2026-11-10) goes through real HTTP, PostgreSQL and Redis."))
    f.append(P("<b>Fixtures</b> (from the original Section 3 introduction):", "bodyL"))
    f += bullets([esc(v) for v in FIX.values()], "bullet")
    cw = [0.55, 1.0, 0.7, 1.05, 0.8, 1.05, 1.2, 0.68, 0.7]
    hdr = ["ID", "Scenario", "Preconditions", "Test steps", "Test data", "Expected result", "Actual result", "Status", "Tester / date"]
    for pre in ("REG", "EXM", "STK", "CB", "USR"):
        letter, name = MOD[pre]
        mods = [c for c in CASES if c["id"].startswith(pre + "-")]
        f.append(H4(f"Module {letter} - {name} ({len(mods)} cases)"))
        f.append(table_caption(f"Module {letter} test cases"))
        rows = []
        for c in mods:
            cid = c["id"]
            steps = " ".join(f"{i}. {esc(_short(s))}" for i, s in enumerate(c["steps"], 1))
            exp = esc(re.sub(r"^Expected:\s*", "", c["expected"]))
            if cid in FAIL:
                fspec, t, why = FAIL[cid]
                actual = f"e2e test <i>{esc(fspec)}</i>, '{esc(t)}': FAILED on {E2E_DATE}. {esc(why)}"
                status = "<b>Fail</b>"
                td = f"{TESTER_PH}<br/>{E2E_DATE}"
            elif cid in PASS or cid in E2E:
                parts = []
                if cid in PASS:
                    spec, title, note = PASS[cid]
                    parts.append(f"Unit test <i>{esc(spec)}</i>, '{esc(title)}': passed ({RUN_DATE})." + (f" {esc(note)}" if note else ""))
                if cid in E2E:
                    espec, t, note = E2E[cid]
                    parts.append(f"e2e test <i>{esc(espec)}</i>, '{esc(t)}': passed ({E2E_DATE}). {esc(note)}")
                actual = " ".join(parts)
                status = "<b>Pass</b>"
                td = f"{TESTER_PH}<br/>{E2E_DATE if cid in E2E else RUN_DATE}"
            else:
                actual = esc(reason(c))
                status = "<b>Not Executed</b>"
                td = "-"
            rows.append([f"<b>{cid}</b>", esc(c["purpose"]), esc(FIX[letter].split(":")[0]), steps, esc(c["inputs"]), exp, actual, status, td])
        f.append(make_table(hdr, rows, cw, font=6.2))
        f.append(P("<i>Each case's technique mapping is as in the original document (EP class, BVA point and decision rule).</i>", "tiny"))

    # ------------------------------------------------------------- E.2
    f.append(H2("E.2 Test Execution Evidence"))
    f.append(P("Evidence is the unmodified summary lines printed by the test runner, copied from the saved run log. It is terminal output, not a screenshot."))
    Counter.fig += 1
    f += code_block(run_summary() or "(run log not available)", f"Figure {Counter.fig}. Terminal output of the Vitest unit-test run with coverage (apps/api); supports all Pass cases in E.1", max_lines=12)
    Counter.fig += 1
    f += code_block(e2e_summary() or "(e2e log not available)", f"Figure {Counter.fig}. Terminal output of the Vitest e2e run (pnpm --filter api test:e2e) against PostgreSQL and Redis, 2026-11-10; supports the e2e Pass and Fail entries in E.1", max_lines=12)
    f.append(shot_placeholder("Test runner screenshot", "Run: pnpm --filter api exec vitest run --coverage and capture the terminal showing 'Test Files 54 passed' and the coverage table",
                              "Related cases: REG-01, 02, 22, 25-28, 30, 31; EXM-17, 20, 21, 23, 24; STK-02, 10-12, 14-17, 20", height=1.2 * inch))
    f.append(shot_placeholder("Application UI or API result for a Not Executed case", "Run pnpm --filter api test:e2e with the Docker PostgreSQL and Redis up, and capture the terminal",
                              "Related cases: REG-01 to 29, EXM-01 to 19, STK-02 to 13, CB-01 to 25 (selected), USR-01 to 20", height=1.1 * inch))

    # ------------------------------------------------------------- E.3
    f.append(H2("E.3 Defect Log"))
    f.append(P("Only defects supported by a record in this audit are listed: two found by reading the code and fixed in Git commits, four found by running the test suites and the TypeScript compiler, and one design question documented in the original test document. All seven are now fixed."))
    f.append(table_caption("Defect log"))
    f.append(make_table(["ID", "Description", "Severity (assessed)", "Status", "Steps to reproduce", "How fixed", "Related case"], [
        ["DEF-01", "The emailed verification link opened /verify-email, but the Student app had no such page, so accounts stayed unverified and login kept answering 'Please verify your email'.", "Major",
         "Fixed", "Register an account, click the link in the email, then log in.", "Added the /verify-email page and verifyEmail() client call; commit 5254a9d.", "REG-01 (verification flow)"],
        ["DEF-02", "When login was rate limited (5 attempts per 15 min) the message said only 'wait a few minutes' although the server sends the exact Retry-After seconds, which the browser could not read.", "Minor",
         "Fixed", "Enter a wrong password six times in 15 minutes.", "Exposed Retry-After via CORS and showed the wait in minutes; commit 93d0a2b.", "-"],
        ["DEF-03", "apps/api/test/content-bank-draft-content.e2e-spec.ts passed { id, text } objects where the service expects a string list of options, so the file failed the TypeScript check and the test failed at run time with a Prisma validation error.", "Low (test code only)",
         "Fixed", "Run pnpm --filter api exec tsc --noEmit, or pnpm --filter api test:e2e.", "The test now sends options as strings and expects the stored correct answer as a list; it passes and the file type-checks.", "-"],
        ["DEF-05", "Nine auth e2e tests and one password-reset test assumed that registering sets a refresh cookie and allows an immediate login. Since email verification was added, register sets no cookie and login answers 403 until the email is verified, so they failed.", "Medium (test code out of date, not a product bug)",
         "Fixed", "Start PostgreSQL and Redis, then run pnpm --filter api test:e2e before the fix.", "The tests now verify the email (as the emailed link does) before logging in; the register test now asserts no cookie, an unverified bcrypt-hashed STUDENT row, and a new test asserts the 403 for an unverified login.", "REG-01"],
        ["DEF-06", "The e2e suite covered only authentication, Redis and one content-bank case, so Modules B to E had no HTTP-level tests and most of their cases were Not Executed.", "Medium (test gap)",
         "Fixed", "Run the pre-update case list: 105 of 131 cases were Not Executed.", "Wrote 110 new e2e tests (register-validation, exam-goal, practice-session, content-bank-list, study-streak, admin-users); 126 cases now Pass.", "REG, EXM, STK, CB, USR"],
        ["DEF-07", "GET /admin/users?search= is meant to ignore letter case (the email column is citext), but an upper-case search term returns no rows because Prisma sends the term as plain text.", "Low",
         "Fixed", "As an admin, request /admin/users?search=MARIA when maria@example.com exists.", "Added mode: 'insensitive' to the contains filter in AuthService.listStudents. USR-03 now passes (it was an expected failure).", "USR-03"],
        ["DEF-04", "POST /admin/users/:id/revoke-sessions returns 204 for an unknown user id and for an Admin id, without checking existence or role. The original test document flags this as an open question for the team.", "Low (design question)",
         "Fixed", "POST the route with a random UUID.", "Decision: an unknown id returns 404 and an Admin id returns 403 (new AuthService.revokeStudentSessions checks the account first). USR-19 and USR-20 now assert this.", "USR-19, USR-20"],
    ], [0.5, 2.2, 0.7, 0.45, 1.3, 1.4, 0.7], font=6.9))

    # ------------------------------------------------------------- E.4
    f.append(H2("E.4 Testing Summary"))
    n_pass = passed_n
    f.append(table_caption(f"Results for the {total} cases carried over from the Software Test Document"))
    f.append(kv_table([
        ("Total test cases", str(total)),
        ("Total executed test cases", f"{n_pass + len(failed())}"),
        ("Passed", f"{n_pass}"),
        ("Failed", str(len(failed()))),
        ("Not executed", f"{total - n_pass - len(failed())}"),
        ("Pass rate", f"({n_pass} / {n_pass + len(failed())}) x 100 = <b>{100.0 * n_pass / max(n_pass + len(failed()), 1):.1f}%</b> of executed cases"),
        ("Share of all cases executed", f"{100.0 * (n_pass + len(failed())) / total:.1f}% ({n_pass + len(failed())} of {total})" + ("" if total == n_pass + len(failed()) else f"; the pass rate above says nothing about the other {total - n_pass - len(failed())} cases")),
    ], widths=(1.5, 3.2)))
    f.append(Spacer(1, 6))
    f.append(P(f"<b>Whole automated suite (separate from the {total} cases):</b> the full apps/api unit-test run executed 54 test files and 571 tests; all 571 passed. "
               "These tests cover many features beyond the five modules, so they are reported here but not added to the pass rate above."))
    ep, ef = e2e_counts()
    f.append(P("<b>E2e suite (2026-11-10, PostgreSQL 17 + Redis 7):</b> 12 test files and 159 tests ran through real HTTP, guards, PostgreSQL and Redis: <b>all 159 passed</b> (USR-03 passes since DEF-07 was fixed). "
               "Before this update 11 of 49 e2e tests failed because they no longer matched the final behaviour (email verification before login, a wrong MCQ payload); those tests were fixed (DEF-03, DEF-05) and 110 new e2e tests were written for Modules A to E."))

    f.append(H2("E.5 Code Coverage"))
    f.append(P("Automated unit tests were used (Vitest with the V8 coverage provider). Percentages below are copied from the run's coverage table; nothing is estimated."))
    if allf:
        f.append(table_caption("Measured coverage, apps/api unit tests (all files, the source folders behind the five modules, and two full-name service files; long file names are truncated by the tool, so folders are used)"))
        want = {"src/auth", "src/student", "src/progress-sync", "src/content-bank", "src/admin", "src/roadmap", "src/mock-exam", "auth.service.ts", "admin.service.ts", "student.service.ts"}
        sel = [r for r in cov_rows if r[0] in want]
        data = [["<b>All files</b>", allf[1], allf[2], allf[3], allf[4]]] + [[esc(r[0]), r[1], r[2], r[3], r[4]] for r in sel]
        f.append(make_table(["File", "% Statements", "% Branches", "% Functions", "% Lines"], data, [2.4, 1, 1, 1, 1], font=8))
        f.append(Spacer(1, 6))
        dirs = [r for r in sel if r[0].startswith("src/")]
        lo = min(dirs, key=lambda r: float(r[1]))
        hi = max(dirs, key=lambda r: float(r[1]))
        f.append(P(f"Overall the unit tests reach {allf[1]}% of statements, {allf[2]}% of branches, {allf[3]}% of functions and {allf[4]}% of lines. "
                   f"Among the folders shown, statement coverage ranges from {lo[1]}% ({esc(lo[0])}) to {hi[1]}% ({esc(hi[0])}). "
                   "The weakest areas for this document's modules are admin.service.ts and the content-bank folder, which is why those modules rely mainly on the e2e tests. "
                   "Coverage was measured for the unit-test run only; the e2e run was not instrumented, so its coverage is not reported."))
    else:
        f.append(P("Coverage report not available in this build."))
    f.append(shot_placeholder("Coverage report screenshot", "Open apps/api/coverage (run with --coverage) or capture the terminal coverage table",
                              "The All files row and the auth, student and progress-sync service rows", height=1.2 * inch))
    return f
