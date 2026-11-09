"""Cover page, table of contents, Section A and Section B."""
import re

from reportlab.lib.units import inch
from reportlab.platypus import PageBreak, Spacer

from common import (
    PLACEHOLDERS, BODY_W, Counter, H1, H2, H3, H4, P, PlaceholderBox, REPO, S, bullets, code_block, esc, figure, git,
    kv_table, make_table, shot_placeholder, table_caption, toc_flowable,
)

TEAM_PH = '<font color="#7a5c00"><b>[TEAM TO PROVIDE: %s]</b></font>'


def ph(text):
    PLACEHOLDERS.append(text)
    return TEAM_PH % esc(text)


def cover():
    f = []
    f += [Spacer(1, 0.55 * inch)]
    f += [P("<b>CEBU INSTITUTE OF TECHNOLOGY UNIVERSITY</b>", "ctr"), P("COLLEGE OF COMPUTER STUDIES", "ctr")]
    f += [Spacer(1, 1.0 * inch)]
    f += [P("Final Software Project Documentation", "title")]
    f += [P("for", "ctr"), Spacer(1, 4)]
    f += [P("<b>Pebble - TOPCIT AI-Adaptive Reviewer</b>", "ctrb")]
    f += [P("(developed under the working name TOPSPREP / NITSPrep)", "ctr")]
    f += [Spacer(1, 0.55 * inch)]
    members = "<br/>".join([
        "Gianna Katrin Carreon", "Aaron Dei Jatayna", "Venice Jonah Juarez", "Ivann James Paradero", "Lorraine Quezada",
    ])
    rows = [
        ("Project title", "Pebble - TOPCIT AI-Adaptive Reviewer (repository: topsprep)"),
        ("Group name", ph("Group name (not stated in the SRS, SDD or repository; the repository README only gives team code 2526-sem2-cs342-03)")),
        ("Group members", members),
        ("Course and section", "Software Engineering (CS342), team code 2526-sem2-cs342-03 - " + ph("confirm course title and section")),
        ("Submission date", ph("Submission date")),
    ]
    f += [kv_table(rows, widths=(1.1, 3), font=10)]
    f += [Spacer(1, 0.35 * inch)]
    f += [P("<i>Member names are taken from the team's Software Test Document (docs/SoftwareTesting.pdf) "
            "and are listed there as the document authors. Items in yellow-highlighted brackets must be "
            "supplied by the team before submission.</i>", "small")]
    return f


def toc():
    f = [PageBreak(), P("<b>Table of Contents</b>", "h2")]
    f.append(toc_flowable())
    return f


# ------------------------------------------------------------------ Section A
FEATURES = [
    ("1.1", "Account Registration", "Student self-registration with email and password, or Google OAuth 2.0; role is always Student.",
     "Completed",
     "POST /auth/register, GET /auth/google; email verification added (GET /auth/verify-email, POST /auth/resend-verification, POST /auth/request-verification-email) "
     "and a /verify-email page was added in this release cycle. Covered by 72 AuthService unit tests."),
    ("1.2", "Log-in", "Email/password and Google sign-in, JWT access + rotating refresh token, logout, password reset.",
     "Completed",
     "POST /auth/login, /auth/refresh, /auth/logout, forgot/reset password, change password; Redis-backed token revocation; "
     "per-IP and per-account rate limiting (5 attempts / 15 min)."),
    ("2.1", "Diagnostic Placement Assessment", "Initial assessment that seeds the student's per-domain mastery.",
     "Completed (modified)",
     "Final design is a fixed 20-question Pre-Assessment (pre-assessment.json) with a stored result and a review page, not the "
     "sampler-based diagnostic in the SDD. The old diagnostic endpoints were removed 2026-10-31."),
    ("3.1", "Study Area", "Scoped practice on one syllabus topic chosen from the Roadmap.",
     "Completed (modified)",
     "SessionMode.STUDY_AREA no longer exists. Scoped practice is delivered as a TARGETED session (chosen topics, types and "
     "question count, routed server-side)."),
    ("3.2", "Zen Mode", "Endless adaptive practice across the whole syllabus.",
     "Completed", "ZEN sessions with adaptive two-tier routing in progress-sync/item-routing.util.ts and per-item feedback."),
    ("3.3", "Mock Exam", "Timed full-paper simulation with a post-attempt report.",
     "Completed",
     "Official TOPCIT paper (75 items, 150 min, 1000 pts), autosave, flags, submit, result, history and Benchmark tab; no "
     "feedback during the attempt. Item content volume depends on the deployed database."),
    ("3.4", "Practical Task Practice", "Coding / diagramming tasks run through Judge0 and draw.io.",
     "Not Implemented",
     "The PERFORMANCE question type (Coding, UML Diagram, Case Analysis) was cut from the schema (2026-10-31). Only the "
     "execution/ Judge0 client and POST /student/practice/run-code remain, retained for a future feature."),
    ("4.1", "AI-Guided Study Roadmap", "Ordered topic sequence from pre-assessment results, re-ranked after practice.",
     "Completed", "roadmap/ module (ranking util, RoadmapService, Study Plan overview) with real data on /roadmap and /study-plan."),
    ("4.2", "Knowledge Map", "Per-topic mastery visualization.",
     "Completed", "GET /student/progress/knowledge-map (ProgressInsightsService)."),
    ("4.3", "Study Profile Radar", "Radar compared with the student's own earlier baseline only.",
     "Completed", "GET /student/progress/radar; no peer comparison."),
    ("4.4", "Session History Log", "Every practice session saved and used for progress views.",
     "Completed", "PracticeSession / QuestionResponse stored server-side; session results and history endpoints. The offline/IndexedDB "
     "design was dropped (online-only scope, 2026-11-03)."),
    ("5.1", "Content Bank CRUD", "Admin create / edit / delete of items, with AI-assisted drafting and review.",
     "Partially Completed",
     "Create, list, view, change status, delete, import and syllabus taxonomy routes exist. There is no route to edit an item's content "
     "after creation, and the AI-draft review-queue/ module does not exist (docs/CODE-MAP.md)."),
    ("5.2", "Student Account Management", "Admin list, view and manage student accounts.",
     "Completed",
     "GET/POST /admin/users, GET /admin/users/:id, POST /admin/users/:id/revoke-sessions. 2FA and per-device session revoke are shown as "
     "'Coming soon'."),
    ("5.3", "Analytics and Reporting", "Admin analytics over student activity.",
     "Partially Completed",
     "GET /admin/dashboard/overview provides platform activity figures. No dedicated reporting or export routes were found."),
]

EXTRAS = [
    ("Notifications", "In-app bell for students and admins, notification rules, student preferences (notifications/ module)."),
    ("School autocomplete and Benchmark", "school/ module; aggregate-only percentile / mean score by All users, region and school group."),
    ("Report a Problem", "POST /student/report-problem stored in ReportedProblem (no admin triage UI)."),
    ("Account deletion", "DELETE /auth/account soft-deletes and scrubs personal fields."),
    ("Email verification", "Required before a Student can log in; single-use Redis token, link to /verify-email."),
    ("Admin reviewer accounts", "Admin can create Student, Admin and Admin reviewer accounts."),
    ("Public Changelog and Privacy pages", "/changelog (built from CHANGELOG.md) and /privacy, readable without signing in."),
]


def section_a():
    f = H1("A. Software Functionality and Completion")
    f.append(P("This section compares the approved Software Design Description (SDD, docs/official_docs/SDD - Pebble.docx.md) "
               "against the code on the repository's current branch. Status was decided from the controllers, services and schema, "
               "and from docs/CODE-MAP.md, which was verified against the code on 2026-11-03. No feature is marked Completed "
               "on the strength of the SDD alone."))
    f.append(H2("A.1 Feature Completion Table"))
    f.append(table_caption("Approved SDD features and their final implementation status"))
    rows = []
    for no, name, desc, status, rem in FEATURES:
        rows.append([no, f"<b>{esc(name)}</b>", esc(desc), f"<b>{esc(status)}</b>", esc(rem)])
    f.append(make_table(["SDD", "Feature", "Description", "Status", "Remarks"], rows, [0.4, 1.2, 1.9, 1.0, 3.2], font=7.6))
    done = sum(1 for r in FEATURES if r[3].startswith("Completed"))
    part = sum(1 for r in FEATURES if r[3] == "Partially Completed")
    notimpl = sum(1 for r in FEATURES if r[3] == "Not Implemented")
    f.append(Spacer(1, 6))
    f.append(P(f"<b>Summary:</b> of {len(FEATURES)} SDD features, {done} are Completed (including {sum(1 for r in FEATURES if r[3] == 'Completed (modified)')} "
               f"whose design changed), {part} are Partially Completed and {notimpl} is Not Implemented. "
               "\"Completed (modified)\" means the feature works, but not as the SDD originally described it; see D.1."))
    f.append(table_caption("Implemented features that are not in the approved SDD"))
    f.append(make_table(["Feature", "What exists"], [[f"<b>{esc(a)}</b>", esc(b)] for a, b in EXTRAS], [1.6, 5]))

    f.append(H2("A.2 Screenshots of Completed Features"))
    f.append(P("No screenshots were embedded. The repository's docs/handoff folders hold design-handoff images that were not "
               "confirmed to come from the running implementation, so each completed feature below has a numbered placeholder. "
               "Replace each yellow box with a real capture of the deployed or local app that shows populated data."))
    shots = [
        ("Account Registration (1.1)", "Sign-up form on the Student app after filling it in", "A valid email, password rules ticked, and the 'verify your email' notice after submitting"),
        ("Log-in and email verification (1.2)", "The /verify-email page after clicking the emailed link", "The 'Email verified' confirmation and the Log in button"),
        ("Pre-Assessment (2.1)", "A pre-assessment question mid-way and the result screen", "Question text with options, then per-domain scores"),
        ("Study Area / Targeted practice (3.1)", "A Targeted session with a question answered", "Immediate feedback, explanation, and the topic chosen"),
        ("Zen Mode (3.2)", "A Zen question answered", "Question, chosen answer, correctness feedback"),
        ("Mock Exam in progress (3.3)", "The Mock Exam screen with the timer and question list", "Timer, flagged question, answered count"),
        ("Mock Exam result (3.3)", "The post-submission result and AI report", "Projected score, readiness level, per-domain breakdown"),
        ("AI-Guided Study Roadmap (4.1)", "The Roadmap page after a completed pre-assessment", "Ordered focus areas and the next action"),
        ("Knowledge Map and Radar (4.2, 4.3)", "The Progress page", "Topic mastery nodes and the radar against the student's own baseline"),
        ("Session History Log (4.4)", "The session results / history view", "Several past sessions with answered and correct counts"),
        ("Content Bank (5.1)", "Admin Content Bank list with filters", "Several items, type / difficulty / status filters, pagination"),
        ("Student Account Management (5.2)", "Admin User Management list and a student profile", "Several students and the revoke-sessions action"),
        ("Analytics (5.3) / Admin dashboard", "Admin dashboard overview", "Platform activity figures with real data"),
    ]
    for feat, cap, show in shots:
        f.append(shot_placeholder(feat, cap, show, height=1.05 * inch))

    f.append(H2("A.3 Demonstration Video"))
    f.append(P("The demonstration video must be 5-10 minutes long and recorded on the <b>deployed</b> system."))
    f.append(PlaceholderBox("Demonstration video link", ["Insert the shareable video URL here before submission."], height=0.5 * inch))
    f.append(Spacer(1, 6))
    f.append(P("<b>Recommended contents:</b>", "bodyL"))
    f += bullets([
        "System introduction (about 30 s): what Pebble is and who it is for.",
        "Login and authentication: register, verify the emailed link, log in; show the Admin sign-in separately.",
        "Main features: Pre-Assessment, Roadmap, a Targeted and a Zen session, the Progress page.",
        "Important workflows: a full Mock Exam attempt from start to submission, then the result and AI report.",
        "Admin workflows: Content Bank filtering and creation, User Management and revoking a session.",
        "Closing: show the deployed URL in the address bar and summarize what was demonstrated.",
    ])
    return f


# ------------------------------------------------------------------ Section B
def git_stats():
    total = git("rev-list", "--count", "HEAD").strip()
    first = git("log", "--reverse", "--format=%ad", "--date=short").splitlines()[0]
    last = git("log", "-1", "--format=%ad", "--date=short").strip()
    authors = [l.strip() for l in git("shortlog", "-sn", "HEAD").splitlines() if l.strip()]
    prs = len([l for l in git("log", "--merges", "--format=%s", "--grep=Merge pull request").splitlines() if l])
    branches = [b for b in git("branch", "-r").splitlines() if "HEAD" not in b]
    return total, first, last, authors, prs, len(branches)


def section_b():
    f = H1("B. Deployment and Source-Code Repository")
    f.append(H2("B.1 Live Deployment Information"))
    f.append(P("The hosting plan below is taken from docs/DEPLOYMENT.md and the workflows in .github/workflows/. "
               "This audit read the configuration only; it did not open the sites, so liveness is not verified."))
    f.append(table_caption("Hosting configuration documented in the repository"))
    f.append(kv_table([
        ("Live deployment URL", ph("Live deployment URL to submit") + "<br/>Documented production Student URL: https://pebble.lorraine.dev"),
        ("Admin app URL (documented)", "https://admin.pebble.lorraine.dev"),
        ("API base URL (documented)", "https://api.pebble.lorraine.dev"),
        ("Hosting platform", "AWS EC2 (backend), Neon (database), Vercel Hobby (frontends)"),
        ("Frontend hosting", "Vercel Hobby, four projects (student and admin, each for dev and prod), deployed from GitHub Actions with the Vercel CLI"),
        ("Backend hosting", "One AWS EC2 Ubuntu 22.04 VM (2 vCPU, 2 GB RAM) in ap-southeast-1, Docker Compose, Caddy reverse proxy (infra/Caddyfile)"),
        ("Database hosting", "Neon PostgreSQL (topsprep-prod for production; a separate database for dev)"),
        ("Other services", "Redis and Judge0 run in the same Docker Compose stack; Resend (email); Gemini API (AI)"),
    ], widths=(1.3, 3.2)))
    f.append(H2("B.2 Deployed System Screenshot"))
    f.append(shot_placeholder("Deployed system with address bar", "A browser window on the live Student app, address bar visible", "The full URL of the deployed site and a logged-in page with real data", height=1.4 * inch))
    f.append(H2("B.3 Test Account Credentials"))
    f.append(P("Provide a dedicated instructor test account only. Do not use a personal account or password."))
    f.append(kv_table([
        ("Test account URL", ph("Test account URL")),
        ("Username or email", ph("Test account email")),
        ("Password", ph("Test account password (dedicated test account only)")),
    ], widths=(1.3, 3)))
    f.append(H2("B.4 GitHub Repository"))
    remote = git("remote", "get-url", "origin").strip()
    f.append(kv_table([
        ("Repository URL", ph("GitHub repository link") + f"<br/>Detected from git remote 'origin' (to be confirmed by the team): {esc(remote)}"),
        ("Visibility", ph("Repository visibility (docs/DEPLOYMENT.md describes it as a private repository)") + "<br/>If private, add the instructor as a collaborator."),
    ], widths=(1.3, 3)))
    f.append(H2("B.5 GitHub Contribution Evidence"))
    total, first, last, authors, prs, branches = git_stats()
    f.append(P(f"From the local clone: <b>{esc(total)}</b> commits on the current branch between {esc(first)} and {esc(last)}, "
               f"<b>{prs}</b> merge commits titled 'Merge pull request', and <b>{branches}</b> remote branches."))
    f.append(table_caption("Commits per author name in local Git history (git shortlog -sn)"))
    rows = []
    for a in authors:
        m = re.match(r"(\d+)\s+(.*)", a)
        rows.append([esc(m.group(2)), m.group(1)])
    f.append(make_table(["Author name in commits", "Commits"], rows, [3, 1]))
    f.append(P("<i>Git records several author names (for example 'Aaron' and 'Aaron Jatayna'). The mapping of these names to the "
               "five team members was not verified and is left for the team to confirm; no names were merged.</i>", "small"))
    f.append(Spacer(1, 4))
    f.append(shot_placeholder("GitHub commit history", "github.com repository > Commits", "Commits from every member, with author names visible", height=1.1 * inch))
    f.append(shot_placeholder("GitHub Contributors / Insights", "Insights > Contributors", "Per-member contribution graph", height=1.1 * inch))
    f.append(shot_placeholder("Branches and merged pull requests", "Branches page and Pull requests > Closed", "Feature branches and merged PRs", height=1.1 * inch))

    f.append(H2("B.6 README Documentation"))
    f.append(P("The root README.md (163 lines) was inspected against the required contents."))
    f.append(table_caption("README completeness check"))
    f.append(make_table(["Required content", "Present?", "Where / note"], [
        ["Project description", "Yes", "Opening paragraphs describe the app, its two clients and the knowledge-tracing engine."],
        ["Technology stack", "Yes", "'Stack' section and monorepo layout."],
        ["Setup and installation instructions", "Yes", "'Getting started' with prerequisites, install, env copy, Docker, migrations, dev."],
        ["Required environment variable names", "No", "It says to copy .env.example files but does not list names; only JUDGE0_BASE_URL is mentioned."],
        ["Deployed application URL", "No", "No URL appears in the README (docs/DEPLOYMENT.md holds them)."],
    ], [2, 0.7, 4], font=8))
    f.append(P("The README was not overwritten. A proposed version that keeps all existing content and adds the two missing items is "
               "saved as README.updated.md in the repository root for the team to review and adopt."))

    f.append(H2("B.7 Security and .gitignore"))
    gi = open(f"{REPO}/.gitignore", encoding="utf-8").read().splitlines()
    excerpt = "\n".join(gi[:34])
    f += code_block(excerpt, "Listing: first 34 lines of the repository .gitignore (no secret values)")
    f.append(P("<b>Checks performed</b> (file names only were inspected; no secret value was read into this document):"))
    f += bullets([
        "A pattern scan of all tracked files for AWS access keys, Anthropic-style keys, GitHub tokens, Google client secrets and private-key blocks found <b>no matches</b>.",
        "The Git history for every branch was searched for any added .env file other than the .example templates: <b>none found</b>.",
        "Only these env files are tracked: .env.example, apps/admin/.env.example, apps/student/.env.example, infra/.env.prod.example. .gitignore excludes .env and .env.* except those templates.",
        "Deployment secrets (AWS, Vercel, EC2 SSH key) are documented as GitHub repository secrets, not files in the repo.",
    ])
    return f
