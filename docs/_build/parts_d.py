"""Section D: change log, diagrams, API documentation (extracted from the controllers), user manual, install guide."""
import glob
import os
import re

from reportlab.lib.units import inch
from reportlab.platypus import PageBreak, Spacer

from common import (
    BODY_W, FIG, H1, H2, H3, H4, P, REPO, S, bullets, code_block, esc, figure, kv_table, make_table, shot_placeholder,
    table_caption,
)

SRC = os.path.join(REPO, "apps", "api", "src")


# ------------------------------------------------------------------------- D.1
CHANGES = [
    ("Added", "Email verification", "Not in the SDD: accounts could log in right after registering.",
     "A password account must verify its email (single-use Redis token, /verify-email page) before it can log in; register no longer returns a refresh cookie. Google accounts are pre-verified.",
     "Security requirement in docs/ARCHITECTURE.md section 9 (verify email before an account is fully active)."),
    ("Modified", "Diagnostic Placement Assessment (2.1)", "Sampler-based diagnostic assessment that seeds mastery.",
     "Fixed 20-question Pre-Assessment from pre-assessment.json with a stored DiagnosticResult and a review page; SessionMode.DIAGNOSTIC and its endpoints removed.",
     "Removed with the 2026-10-31 questions/session schema rewrite (docs/CODE-MAP.md); the pre-assessment does not depend on the question-bank import."),
    ("Modified", "Study Area (3.1)", "SessionMode.STUDY_AREA scoped to one topic via PracticeSession.topicId.",
     "TARGETED sessions carrying a config (topics, types, count) and server-side routing (routeNextItemIds).",
     "STUDY_AREA / topicId were dropped in the schema rewrite (docs/CODE-MAP.md, CLOSED_DECISIONS.md DATABASE 2026-10-31)."),
    ("Removed", "Practical Task Practice (3.4) and the PERFORMANCE item type", "Coding, UML diagram and case-analysis items with Judge0 and draw.io.",
     "The question type is gone (QuestionType is MULTIPLE_CHOICE, SHORT_ANSWER, DESCRIPTIVE, CRITICAL_THINKING). execution/ (Judge0) and the draw.io embed stay in the code.",
     "Cut 2026-10-31 and reaffirmed 2026-11-03; kept on purpose for a future practice-compiler and diagramming feature (docs/FEATURES.md)."),
    ("Modified", "Offline-first / local storage", "Offline practice with local (IndexedDB) storage and later sync.",
     "Online-only. The PWA remains installable but the server's response log is the only store.",
     "Online-only scope change dated 2026-11-03 (docs/FEATURES.md, CLAUDE.md)."),
    ("Modified", "Mock Exam rules", "Limited attempts per week.",
     "Unlimited attempts with one open at a time; every attempt follows the official 75 items / 150 min / 1000 pts structure; AI report after submission.",
     "Weekly limit removed 2026-10-31 (CLOSED_DECISIONS.md, docs/FEATURES.md)."),
    ("Modified", "Database design", "PracticeItem, ItemDraft, ItemResponse, ItemType and a Technology/Business-Strategy competency axis.",
     "Question, QuestionDraft, QuestionResponse, QuestionType; class-table inheritance (QuestionItem / QuestionDraft markers); 4-level syllabus Domain > Section > Subsection > Topic; CompetencyLevel and ExamDate tables; goalLevel renamed goalCompetencyLevel. 27 models in the final schema.",
     "Rebrand and restructuring migrations 20261031060000 and 20261102201738 (docs/CODE-MAP.md, docs/SCHEMA-CHANGES.md); commits 35ba1b2, 2641ddc, ac3e854."),
    ("Not implemented", "AI-draft review workflow (review-queue/)", "Separate review-queue/ module with an approve / reject queue for AI-drafted items.",
     "No review-queue/ module exists. Draft state is kept as QuestionDraft.status (PENDING / APPROVED / REJECTED) and AI drafting is not wired.",
     "Documented gap in docs/CODE-MAP.md; the design rule that AI content never auto-publishes still holds because there is no auto-publish path."),
    ("Modified", "External AI integration", "An external AI API, for example the Claude API.",
     "ai-gateway/ calls the Gemini API (GEMINI_API_BASE_URL) over REST; it is the only module that reaches the AI service.",
     "Provider chosen during implementation; read from apps/api/src/ai-gateway/ai-gateway.service.ts."),
    ("Added", "Notifications", "Not in the SDD.", "notifications/ module: Notification and StudentNotificationPreference tables, header bell for students and admins.", "Added during implementation; see docs/CODE-MAP.md."),
    ("Added", "School autocomplete and Benchmark", "Not in the SDD.",
     "school/ module and a Benchmark tab giving aggregate-only percentile and mean by All users, region and school group; groups below a minimum size show no numbers.",
     "Sanctioned exception to the no-peer-comparison rule, logged in CLOSED_DECISIONS.md (BACKEND, 2026-10-30, 2026-11-02, 2026-11-05)."),
    ("Added", "Account deletion, Report a Problem, reviewer accounts", "Not in the SDD.",
     "DELETE /auth/account (soft delete with scrubbed fields), POST /student/report-problem, and Admin creation of Student / Admin / Admin reviewer accounts.", "Added during implementation."),
    ("Modified", "Admin Analytics and Reporting (5.3)", "Analytics and reporting views for admins.",
     "A single dashboard overview endpoint (GET /admin/dashboard/overview).", "Scope reduced; no reporting or export routes exist."),
    ("Retained", "Roles and architecture", "Student and Admin roles only; NestJS modular monolith; PostgreSQL + Prisma; Redis for revocation and rate limits.",
     "Unchanged. No Faculty role. Prisma pinned at 7.10.0 with the pg driver adapter.", "Requirement retained."),
    ("Modified", "Product name", "TOPSPREP / NITSPrep.", "Pebble - TOPCIT Reviewer (repository still named topsprep).", "Rebrand (commit 56705a7)."),
]


def d1():
    f = [H2("D.1 Change Log")]
    f.append(P("Changes between the approved SRS/SDD and the final implementation, as verified from the code, schema, migrations and "
               "the team's own docs/CODE-MAP.md and CLOSED_DECISIONS.md. Where a reason was not recorded in the repository it is not guessed."))
    f.append(table_caption("Change log: original design versus final implementation"))
    rows = [[f"<b>{esc(t)}</b>", esc(n), esc(o), esc(fi), esc(r)] for t, n, o, fi, r in CHANGES]
    f.append(make_table(["Type", "Item", "Original design", "Final implementation", "Reason"], rows, [0.7, 1.2, 1.7, 2.3, 1.9], font=7.2))
    return f


# ------------------------------------------------------------------------- D.2
def d2():
    f = [H2("D.2 Updated Diagrams")]
    f.append(P("All diagrams are generated by docs/_build/diagrams.py from the final system: the ERD is parsed from "
               "packages/db/schema.prisma, and the architecture and component diagrams from the module layout and configuration."))
    f.append(H3("D.2.1 Use Case Diagram"))
    f.append(figure(os.path.join(FIG, "usecase.png"), "Use case diagram: Student and Admin actors and the implemented use cases", max_h=7.6 * inch))
    f.append(H3("D.2.2 Entity Relationship Diagram"))
    f.append(P("The schema has 27 models. They are split across two figures for legibility: account and learning activity data, then the syllabus and question content. "
               "Relation fields are drawn as lines; Json and long text columns beyond eight attributes are summarised as '+ n more column(s)'. "
               "QuestionItem and QuestionDraft share their primary key with Question (class-table inheritance), so their id is both PK and FK."))
    f.append(figure(os.path.join(FIG, "erd_accounts.png"), "ERD part 1: users, notifications, practice sessions, responses and mastery", max_h=8.6 * inch))
    f.append(figure(os.path.join(FIG, "erd_content.png"), "ERD part 2: syllabus taxonomy and Question content model", max_h=7.6 * inch))
    f.append(P("DescriptionGradingConfig (2 columns) has no relations and is omitted from the figures."))
    f.append(H3("D.2.3 System Architecture Diagram"))
    f.append(figure(os.path.join(FIG, "architecture.png"), "System architecture: clients, NestJS backend, data stores and external services", max_h=7.4 * inch))
    f.append(H3("D.2.4 Component Diagram"))
    f.append(P("A component diagram is used because the backend is organised as NestJS modules (controller / service / utility files) and the frontend as packages, not as a single class hierarchy."))
    f.append(figure(os.path.join(FIG, "components.png"), "Component diagram of the monorepo packages and backend modules", max_h=7.4 * inch))
    return f


# ------------------------------------------------------------------------- D.3
def _dto_index():
    idx = {}
    for p in glob.glob(os.path.join(SRC, "**", "dto", "*.ts"), recursive=True):
        t = open(p, encoding="utf-8").read()
        for m in re.finditer(r"export class (\w+)[^{]*\{(.*?)\n\}", t, re.S):
            name, body = m.groups()
            props = []
            deco = []
            for ln in body.splitlines():
                ln = ln.strip()
                if ln.startswith("@"):
                    deco.append(re.sub(r"\(.*", "", ln[1:]).strip())
                    continue
                pm = re.match(r"(?:readonly\s+)?(\w+)(\?)?!?:\s*([^;=]+)", ln)
                if pm and not ln.startswith(("//", "*", "/*")):
                    rules = [d for d in deco if d not in ("ApiProperty", "ApiPropertyOptional", "Type", "Transform", "Expose")]
                    req = "optional" if pm.group(2) or "IsOptional" in deco else "required"
                    props.append(f"{pm.group(1)} ({pm.group(3).strip()}, {req}{', ' + ', '.join(rules[:3]) if rules else ''})")
                    deco = []
            idx[name] = props
    return idx


ERRORS = {
    ("POST", "/auth/register"): "409 duplicate email",
    ("POST", "/auth/login"): "401 bad credentials; 403 email not verified or soft-deleted",
    ("POST", "/auth/refresh"): "401 invalid, used or revoked refresh token; 503 revocation check unavailable",
    ("POST", "/auth/reset-password"): "400 invalid, used or expired token",
    ("GET", "/auth/verify-email"): "400 invalid or expired link",
    ("POST", "/auth/resend-verification"): "400 already verified",
    ("PATCH", "/auth/profile"): "409 duplicate email",
}

EXAMPLES = {
    ("GET", "/auth/verify-email"): '{ "message": "Email verified. You can now sign in." }',
    ("GET", "/auth/google"): "302 redirect to Google's consent screen",
    ("GET", "/auth/google/callback"): "302 redirect to FRONTEND_URL/auth/callback?code=... (or /?googleError=... on failure)",
    ("POST", "/auth/register"): '{ "user": SafeUser, "accessToken": "..." }  (no refresh cookie)',
    ("POST", "/auth/login"): '{ "user": SafeUser, "accessToken": "..." } + httpOnly refresh cookie',
}


def _ret_type(text):
    """Return type between the parameter list's closing paren and the body-opening brace."""
    depth = 0
    for k, ch in enumerate(text):
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                rest = text[k + 1:].strip()
                rest = re.sub(r"\}\s*$", "", rest).strip() if rest.endswith("{}") or rest.endswith("{ }") else rest
                if rest.startswith(":") and rest.endswith("{"):
                    return rest[1:-1].strip()
                if rest.startswith(":") and re.search(r"\{\s*$", rest):
                    return re.sub(r"\{\s*$", "", rest[1:]).strip()
                return None
    return None


def _resp(ret, success):
    if success == "204":
        return "No body (204)"
    if not ret:
        return "Not determined from the signature"
    t = ret.strip()
    m = re.match(r"Promise<(.*)>$", t, re.S)
    if m:
        t = m.group(1).strip()
    if t == "void":
        return "No body"
    return t if len(t) <= 90 else "See the handler return type in the source"


def extract_routes():
    dtos = _dto_index()
    routes = []
    for path in sorted(glob.glob(os.path.join(SRC, "**", "*.controller.ts"), recursive=True)):
        t = open(path, encoding="utf-8").read()
        m = re.search(r"@Controller\((?:'([^']*)')?\)", t)
        base = (m.group(1) or "") if m else ""
        head = t[: t.index("export class")] if "export class" in t else ""
        class_guards = re.findall(r"@UseGuards\(([^)]*)\)", t[t.rfind("@Controller") : t.index("export class")]) if "@Controller" in t and "export class" in t else []
        class_roles = re.findall(r"@Roles\(([^)]*)\)", t[t.rfind("@Controller") : t.index("export class")]) if "@Controller" in t and "export class" in t else []
        lines = t.splitlines()
        pending = []
        i = 0
        while i < len(lines):
            ln = lines[i].strip()
            if ln.startswith("@") or ln.startswith("//"):
                pending.append(ln)
                i += 1
                continue
            sig = re.match(r"(?:async\s+)?(\w+)\(", ln)
            if sig and pending and any(re.match(r"@(Get|Post|Put|Patch|Delete)\(", p) for p in pending):
                j = i
                text = ln
                while j + 1 < len(lines) and not (text.count("(") == text.count(")") and re.search(r"\{\s*\}?\s*$", text)):
                    j += 1
                    text += " " + lines[j].strip()
                verb = next(re.match(r"@(Get|Post|Put|Patch|Delete)\((?:'([^']*)')?", p) for p in pending if re.match(r"@(Get|Post|Put|Patch|Delete)\(", p))
                sub = verb.group(2) or ""
                full = "/" + "/".join(x for x in (base, sub) if x)
                joined = " ".join(pending)
                guards = class_guards + re.findall(r"@UseGuards\(([^)]*)\)", joined)
                roles = class_roles + re.findall(r"@Roles\(([^)]*)\)", joined)
                code = re.search(r"@HttpCode\(HttpStatus\.(\w+)\)", joined)
                thr = re.search(r"@Throttle\(\{[^}]*limit:\s*(\d+)[^}]*ttl:\s*([\d_]+)", joined)
                success = {"OK": "200", "CREATED": "201", "NO_CONTENT": "204", "ACCEPTED": "202"}.get(code.group(1) if code else "", "201" if verb.group(1) == "Post" else "200")
                success = {("GET", "/auth/google"): "302", ("GET", "/auth/google/callback"): "302"}.get((verb.group(1).upper(), full), success)
                body = re.findall(r"@Body\(\)\s*\w+:\s*(\w+)", text)
                query = re.findall(r"@Query\(\)\s*\w+:\s*(\w+)", text)
                params = re.findall(r"@Param\('(\w+)'", text)
                ret = _ret_type(text)
                guardtxt = " ".join(guards)
                if "JwtAuthGuard" in guardtxt:
                    auth = "Bearer access token" + (f" + role {', '.join(r.strip(chr(39)) for r in roles)}" if roles else "")
                else:
                    auth = "Public"
                req = []
                for b in body:
                    req.append("<b>Body</b> " + esc(b) + ": " + esc("; ".join(dtos.get(b, [])[:7]) or "see DTO"))
                for q in query:
                    req.append("<b>Query</b> " + esc(q) + ": " + esc("; ".join(dtos.get(q, [])[:7]) or "see DTO"))
                if params:
                    req.append("<b>Path</b> " + esc(", ".join(params)))
                codes = [success]
                if body or query or params:
                    codes.append("400")
                if auth != "Public":
                    codes.append("401")
                if roles:
                    codes.append("403")
                if "POST" == verb.group(1) and not code and success == "201" and not body:
                    pass
                codes.append("429")
                extra = ERRORS.get((verb.group(1).upper(), full))
                routes.append(dict(
                    module=("app" if os.path.basename(os.path.dirname(path)) == "src" else os.path.basename(os.path.dirname(path))), method=verb.group(1).upper(), path=full, handler=sig.group(1), auth=auth,
                    req="<br/>".join(req) or "None", resp=EXAMPLES.get((verb.group(1).upper(), full)) or _resp(ret, success),
                    codes=", ".join(dict.fromkeys(codes)) + (f"; {extra}" if extra else ""),
                    limit=(f"{thr.group(1)} / {int(thr.group(2).replace('_', '')) // 60000} min per IP" if thr else None),
                ))
                pending = []
                i = j + 1
                continue
            if ln and not ln.startswith(("*", "/*")):
                pending = [] if not ln.startswith(("@", "//")) else pending
            i += 1
    return routes


def d3():
    f = [H2("D.3 API Documentation")]
    f.append(P("The system exposes a REST API from apps/api. The route table was generated by reading every *.controller.ts file and the DTO classes "
               "they reference, so it lists the routes that exist and no others. Only auth/, student/ and admin/ (plus the root health route) have controllers. "
               "All request and response bodies are JSON. Routes marked 'Bearer access token' need an Authorization: Bearer header from POST /auth/login; role "
               "checks use RolesGuard. A global per-IP throttler applies to every route, so any route can answer 429; routes with a tighter limit show it. "
               "The response column names the TypeScript type returned (see packages/types); example bodies are given only where the code returns a fixed literal."))
    routes = extract_routes()
    order = [("app", "Application root and health"), ("auth", "Auth API (public surface, /auth/*)"), ("student", "Student API (/student/*)"), ("admin", "Admin API (/admin/*)")]
    num = 0
    for key, title in order:
        rs = [r for r in routes if r["module"] == key]
        if not rs:
            continue
        num += 1
        f.append(H3(f"D.3.{num} {title}"))
        f.append(table_caption(f"{title}: {len(rs)} routes"))
        rows = []
        for r in rs:
            thr = f"<br/><i>Limit {esc(r['limit'])}</i>" if r["limit"] else ""
            rows.append([f"<b>{esc(r['method'])}</b><br/>{esc(r['path'])}", esc(r["auth"]) + thr, r["req"], esc(r["resp"]), esc(r["codes"])])
        f.append(make_table(["Endpoint", "Auth", "Parameters / request body", "Response", "Status codes"], rows, [1.6, 1.0, 2.6, 1.7, 1.2], font=6.8))
    f.append(P(f"<b>Total documented routes:</b> {len(routes)}.", "bodyL"))
    return f, len(routes)


# ------------------------------------------------------------------------- D.4
MANUAL = [
    ("Create an account and verify your email", "Get a Pebble student account.",
     ["Open the Pebble website and choose Register.", "Enter your name, email and a password with an uppercase letter, a lowercase letter and a number (8 to 72 characters).",
      "Submit. You are taken back to Log in with a note to check your inbox.", "Open the email and click the verification link. A page confirms 'Email verified'.", "Choose Log in."],
     "Your account is verified and you can log in. Until you verify, logging in shows 'Please verify your email'.",
     ("Register and verification", "The register form and the Email verified page")),
    ("Log in, or sign in with Google", "Start a session.",
     ["On the Log in tab enter your email and password, or choose the Google button.", "After too many wrong attempts you must wait; the screen tells you how many minutes.",
      "First-time students are guided through exam date, target level and the Pre-Assessment."],
     "You land on your Dashboard.", ("Log in", "The Log in screen")),
    ("Take the Pre-Assessment", "Set your starting point across the four TOPCIT domains.",
     ["Open the Pre-Assessment from onboarding or the Roadmap.", "Answer all 20 multiple-choice questions.", "Submit and read your per-domain scores. You can reopen it later to review answers."],
     "Your domain scores seed the Roadmap and your mastery estimates.", ("Pre-Assessment", "A question and the result screen")),
    ("Follow your Roadmap and Study Plan", "See what to study next.",
     ["Open Roadmap to see focus areas ranked from your results.", "Open Study Plan to set your study days and daily minutes and see today's queue."],
     "An ordered list of topics and a next action that updates as you practise.", ("Roadmap", "The Roadmap and Study Plan pages")),
    ("Practise in Targeted or Zen mode", "Build mastery with instant feedback.",
     ["Open Practice and choose Targeted (pick topics, types and how many questions) or Zen (endless mixed practice).", "Answer each question and read the feedback and explanation.", "Finish the session to see a results page."],
     "Your mastery estimates update and the session appears in your history.", ("Practice session", "A question with feedback")),
    ("Take a Mock Exam", "Simulate the full TOPCIT paper.",
     ["Open Practice > Mock Exam and confirm you want to start.", "Work through the 75 items within 150 minutes; answers autosave and you can flag questions.", "Submit. No answers or scores are shown until you submit."],
     "A result with a projected score out of 1000, a readiness level and an AI report; the attempt joins your history.", ("Mock Exam", "The exam screen and the result")),
    ("Check your progress", "See how you are improving against your own history.",
     ["Open Progress.", "Read the Knowledge Map and the Study Profile Radar.", "Open the Benchmark tab for aggregate comparisons that never show another student's identity or score."],
     "Your own progress view; groups below the minimum size show no numbers.", ("Progress", "The Progress page")),
    ("Manage your account", "Keep your details current.",
     ["Open Account to edit your profile, school and study goal.", "Use Settings for notification preferences and Report a problem.", "Delete account is in your account settings and cannot be undone."],
     "Changes save immediately; a deleted account is signed out and scrubbed.", ("Account", "Account Profile and Settings tabs")),
    ("Admin: manage the Content Bank", "Create and organise practice questions.",
     ["Sign in to the Admin app and open Content Bank.", "Filter by type, difficulty, status or topic; use pagination.", "Create an item, change its status, or delete it."],
     "The list updates; only published items reach students.", ("Content Bank", "The Admin Content Bank list")),
    ("Admin: manage users", "Look after student accounts.",
     ["Open User Management and search by email.", "Open a student to see their profile.", "Use Create user to add a Student, Admin or Admin reviewer; use Revoke sessions to sign a student out everywhere."],
     "The student's old tokens stop working immediately.", ("User Management", "The user list and a student profile")),
]


def d4():
    f = [H2("D.4 User Manual")]
    f.append(P("Written for end users. Screenshots are placeholders until the team captures them from the running app."))
    for i, (title, purpose, steps, out, shot) in enumerate(MANUAL, 1):
        f.append(H3(f"D.4.{i} {title}"))
        f.append(P(f"<b>Purpose:</b> {esc(purpose)}", "bodyL"))
        for n, s in enumerate(steps, 1):
            f.append(P(f"{n}. {esc(s)}", "bullet"))
        f.append(shot_placeholder(shot[0], shot[1], "Populated data, not an empty screen", height=0.95 * inch))
        f.append(P(f"<b>Expected result:</b> {esc(out)}", "bodyL"))
    return f


# ------------------------------------------------------------------------- D.5
ENV_API = "NODE_ENV DATABASE_URL DIRECT_URL REDIS_URL JWT_ACCESS_SECRET JWT_REFRESH_SECRET JWT_EXPIRES_IN REFRESH_TOKEN_EXPIRES_IN COOKIE_SECURE COOKIE_DOMAIN CORS_ALLOWED_ORIGINS GOOGLE_OAUTH_CLIENT_ID GOOGLE_OAUTH_CLIENT_SECRET GOOGLE_OAUTH_CALLBACK_URL FRONTEND_URL ADMIN_FRONTEND_URL AI_API_KEY AI_MODEL RESEND_API_KEY MAIL_FROM_ADDRESS MAIL_FROM_NAME PASSWORD_RESET_TOKEN_TTL_MINUTES EMAIL_VERIFICATION_TOKEN_TTL_MINUTES PORT NEXT_PUBLIC_API_URL".split()


def d5():
    f = [H2("D.5 Installation and Deployment Guide")]
    f.append(P("Commands come from README.md, package.json and docs/DEPLOYMENT.md. Prerequisites: Node.js 20 or newer, pnpm (version pinned in package.json), and Docker."))
    steps = [
        ("Clone the repository", "git clone &lt;repository URL&gt;\ncd topsprep"),
        ("Install dependencies", "pnpm install"),
        ("Configure environment variables", "cp .env.example .env\ncp apps/student/.env.example apps/student/.env.local\ncp apps/admin/.env.example apps/admin/.env.local\n# then fill in real values (never commit them)"),
        ("Start local infrastructure (Postgres, Redis, Judge0)", "docker compose -f infra/docker-compose.yml up -d"),
        ("Apply migrations and generate the Prisma client", "pnpm --filter @topsprep/db migrate:deploy\npnpm --filter @topsprep/db generate"),
        ("Run everything (frontends and API)", "pnpm dev"),
        ("Run one app only", "pnpm --filter student dev\npnpm --filter admin dev\nturbo run dev --filter=api   # API with live @topsprep/types rebuilds"),
        ("Verify the build", "pnpm lint\npnpm typecheck\npnpm test\npnpm build"),
    ]
    for n, (t, cmd) in enumerate(steps, 1):
        f.append(P(f"<b>{n}. {esc(t)}</b>", "bodyL"))
        f += code_block(cmd.replace("&lt;", "<").replace("&gt;", ">"))
    f.append(P("<b>Access locally:</b> the Student app, Admin app and API listen on the ports set in each app's configuration (see apps/*/package.json and the PORT variable); "
               "the sign-in screen of the Student app is the site root. Judge0 will not execute code under Docker Desktop with WSL2 (see docs/instructions/CODE-EXECUTION-JUDGE0.md); point JUDGE0_BASE_URL at a hosted instance there."))
    f.append(table_caption("Environment variable names (values are never listed)"))
    f.append(make_table(["File", "Variable names"], [
        ["Root .env (API)", esc(", ".join(ENV_API))],
        ["apps/student/.env.local", "NEXT_PUBLIC_API_URL, ADMIN_APP_URL, NEXT_PUBLIC_ADMIN_APP_URL"],
        ["apps/admin/.env.local", "see apps/admin/.env.example"],
        ["infra/.env.prod.example (production)", "see the file; production values live in GitHub secrets and the VM"],
    ], [1.6, 5]))
    f.append(H3("Deployment"))
    f += bullets([
        "<b>Environments:</b> dev and prod, each with its own Neon database, Vercel projects and API host (docs/DEPLOYMENT.md).",
        "<b>Backend:</b> .github/workflows/deploy.yml runs infra/scripts/deploy.sh on the AWS EC2 VM (Docker Compose; Caddy terminates TLS and proxies to the api container on port 3333). infra/scripts/setup-vm.sh prepares a new VM; infra/scripts/verify-deployment.sh checks a deployment.",
        "<b>Frontends:</b> built with Turborepo and deployed to Vercel with <i>vercel build --prebuilt --prod</i> from GitHub Actions, not Vercel's Git integration.",
        "<b>Migrations:</b> <i>pnpm --filter @topsprep/db migrate:deploy</i> uses DIRECT_URL (a direct, non-pooled Neon connection).",
        "<b>Secrets:</b> AWS keys, SSH key and Vercel tokens are GitHub repository secrets. Every pull request that changes user-facing behaviour also adds a line to CHANGELOG.md (checked by pnpm changelog:check).",
    ])
    return f


def section_d():
    f = H1("D. Updated Technical Documentation")
    f.append(P("This section describes the final implemented system. It is not a copy of the original SRS or SDD."))
    f += d1()
    f += d2()
    api, n = d3()
    f += api
    f += d4()
    f += d5()
    return f, n
