"""Generates the Section D.2 diagrams for the Final Project Documentation.\n\nEverything here is drawn from verified sources: the ERD is parsed from\npackages/db/schema.prisma (via schema.json), the architecture and component\ndiagrams from docs/DEPLOYMENT.md, apps/api/src module layout and the env/config\nfiles. Run:  python -I docs/_build/diagrams.py\n"""
import json
import os

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, FancyBboxPatch, Rectangle

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "fig")
os.makedirs(OUT, exist_ok=True)
SCHEMA = json.load(open(os.path.join(HERE, "schema.json"), encoding="utf-8"))
MODELS = SCHEMA["models"]

INK = "#111111"
GREY = "#6b6b6b"
BAND = "#e9e9e9"


def _save(fig, name):
    fig.savefig(os.path.join(OUT, name), dpi=200, bbox_inches="tight", facecolor="white")
    plt.close(fig)


# --------------------------------------------------------------------------- ERD
def _fk_fields(fields):
    out = set()
    for f in fields:
        if "@relation(" in f["attrs"] and "fields:" in f["attrs"]:
            seg = f["attrs"].split("fields:")[1].split("]")[0].strip(" [")
            out.update(x.strip() for x in seg.split(","))
    return out


def _attrs(model, limit):
    fields = MODELS[model]
    fks = _fk_fields(fields)
    rows = []
    for f in fields:
        base = f["type"].rstrip("?[]")
        if base in MODELS or f["type"].endswith("[]"):
            continue  # relation fields are drawn as lines, not attributes
        tag = ""
        if "@id" in f["attrs"]:
            tag = "PK"
        elif f["name"] in fks:
            tag = "FK"
        elif "@unique" in f["attrs"]:
            tag = "UK"
        rows.append((tag, f["name"], f["type"]))
    rows.sort(key=lambda r: {"PK": 0, "FK": 1, "UK": 2, "": 3}[r[0]])
    keep = rows[:limit]
    hidden = len(rows) - len(keep)
    return keep, hidden


def _edges(models):
    """(child, parent, child_many, parent_optional) for every FK relation among `models`."""
    out = []
    for name in models:
        for f in MODELS[name]:
            if "@relation(" in f["attrs"] and "fields:" in f["attrs"]:
                parent = f["type"].rstrip("?[]")
                if parent not in models:
                    continue
                fk = _fk_fields([f])
                is_pk = any(
                    g["name"] in fk and "@id" in g["attrs"] for g in MODELS[name]
                )
                is_unique = any(
                    g["name"] in fk and "@unique" in g["attrs"] for g in MODELS[name]
                )
                out.append((name, parent, not (is_pk or is_unique), f["type"].endswith("?")))
    return out


def _draw_erd(layout, title_note, fname, size, limit=9):
    fig, ax = plt.subplots(figsize=size)
    ax.set_xlim(0, size[0])
    ax.set_ylim(0, size[1])
    ax.axis("off")
    W, LH, HEAD = layout["w"], 0.135, 0.24
    boxes = {}
    for name, (x, ytop) in layout["pos"].items():
        rows, hidden = _attrs(name, limit)
        h = HEAD + LH * (len(rows) + (1 if hidden else 0)) + 0.06
        boxes[name] = (x, ytop - h, W, h)
    names = list(layout["pos"])
    for child, parent, many, opt in _edges(names):
        cx, cy, cw, ch = boxes[child]
        px, py, pw, ph = boxes[parent]
        a = (cx + cw / 2, cy + ch / 2)
        b = (px + pw / 2, py + ph / 2)

        def edge_pt(box, toward):
            x, y, w, h = box
            cxm, cym = x + w / 2, y + h / 2
            dx, dy = toward[0] - cxm, toward[1] - cym
            if dx == 0 and dy == 0:
                return cxm, cym
            sx = (w / 2) / abs(dx) if dx else 1e9
            sy = (h / 2) / abs(dy) if dy else 1e9
            s = min(sx, sy)
            return cxm + dx * s, cym + dy * s

        p1 = edge_pt(boxes[child], b)
        p2 = edge_pt(boxes[parent], a)
        ax.plot([p1[0], p2[0]], [p1[1], p2[1]], color=GREY, lw=0.9, zorder=1)
        for pt, other, lab in ((p1, p2, "N" if many else "1"), (p2, p1, "0..1" if opt else "1")):
            t = 0.16
            dx, dy = other[0] - pt[0], other[1] - pt[1]
            n = max((dx * dx + dy * dy) ** 0.5, 1e-6)
            ax.text(pt[0] + dx / n * t, pt[1] + dy / n * t + 0.05, lab, fontsize=6.5, color=INK,
                    ha="center", va="center", zorder=5,
                    bbox=dict(fc="white", ec="none", pad=0.4))
    for name, (x, y, w, h) in boxes.items():
        ax.add_patch(Rectangle((x, y), w, h, fc="white", ec=INK, lw=1.0, zorder=3))
        ax.add_patch(Rectangle((x, y + h - HEAD), w, HEAD, fc=INK, ec=INK, lw=1.0, zorder=4))
        ax.text(x + w / 2, y + h - HEAD / 2, name, color="white", fontsize=7.5 if len(name) < 24 else 6.2,
                fontweight="bold", ha="center", va="center", zorder=5)
        rows, hidden = _attrs(name, limit)
        yy = y + h - HEAD - 0.05
        for tag, fname_, ftype in rows:
            yy -= LH
            ax.text(x + 0.05, yy + LH / 2, tag, fontsize=5.8, fontweight="bold", color=INK,
                    va="center", zorder=5)
            ax.text(x + 0.27, yy + LH / 2, fname_, fontsize=6.2, color=INK, va="center", zorder=5)
            ax.text(x + w - 0.05, yy + LH / 2, ftype, fontsize=5.6, color=GREY, va="center",
                    ha="right", zorder=5)
        if hidden:
            yy -= LH
            ax.text(x + 0.05, yy + LH / 2, f"+ {hidden} more column(s)", fontsize=5.6,
                    style="italic", color=GREY, va="center", zorder=5)
    ax.text(0.02, 0.02, title_note, fontsize=6.2, color=GREY, style="italic")
    _save(fig, fname)


def erd():
    w = 2.1
    c = [0.05, 2.65, 5.25]
    a = {
        "w": w,
        "pos": {
            "School": (c[0], 10.45),
            "CompetencyLevel": (c[1], 10.45),
            "ExamDate": (c[2], 10.45),
            "UserSessionCounter": (c[0], 8.85),
            "User": (c[1], 8.85),
            "ReportedProblem": (c[2], 8.85),
            "Notification": (c[0], 5.7),
            "DiagnosticResult": (c[1], 5.7),
            "StudentNotificationPreference": (c[2], 5.7),
            "MasteryEstimate": (c[0], 3.55),
            "PracticeSession": (c[1], 3.55),
            "MasterySnapshot": (c[2], 3.55),
            "QuestionResponse": (c[0], 1.75),
            "MockExamReport": (c[2], 1.75),
        },
    }
    _draw_erd(a, "PK = primary key, FK = foreign key, UK = unique. Cardinality: child side N or 1, "
              "parent side 1 or 0..1 (optional).", "erd_accounts.png", (7.5, 10.8), limit=8)
    b = {
        "w": w,
        "pos": {
            "Domain": (c[0], 8.9),
            "Section": (c[1], 8.9),
            "Subsection": (c[2], 8.9),
            "Topic": (c[2], 6.9),
            "Question": (c[1], 6.9),
            "MockExamItem": (c[0], 6.9),
            "QuestionItem": (c[0], 4.35),
            "QuestionDraft": (c[0], 3.2),
            "MCQOption": (c[1], 3.9),
            "ModelAnswer": (c[1], 2.55),
            "ContextBlock": (c[2], 4.35),
            "ContextBlockImage": (c[2], 2.9),
        },
    }
    _draw_erd(b, "Syllabus taxonomy (Domain > Section > Subsection > Topic) and the Question "
              "class-table-inheritance model.", "erd_content.png", (7.5, 9.4), limit=8)


# ---------------------------------------------------------------- generic boxes
def _box(ax, x, y, w, h, text, fc="white", ec=INK, fs=8, bold=False, lw=1.0, ls="-", style="round"):
    patch = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.06" if style == "round" else "square,pad=0",
                           fc=fc, ec=ec, lw=lw, ls=ls, zorder=3)
    ax.add_patch(patch)
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=fs,
            fontweight="bold" if bold else "normal", color=INK if fc != INK else "white", zorder=4,
            linespacing=1.25)


def _arrow(ax, p, q, text=None, both=False, ls="-", fs=6.5, off=(0, 0.07)):
    ax.annotate("", xy=q, xytext=p, zorder=2,
                arrowprops=dict(arrowstyle="<|-|>" if both else "-|>", color=INK, lw=0.9, ls=ls,
                                shrinkA=0, shrinkB=0))
    if text:
        ax.text((p[0] + q[0]) / 2 + off[0], (p[1] + q[1]) / 2 + off[1], text, fontsize=fs,
                ha="center", va="center", color=INK, zorder=5,
                bbox=dict(fc="white", ec="none", pad=0.6))


# ------------------------------------------------------------------ architecture
def architecture():
    fig, ax = plt.subplots(figsize=(7.4, 7.4))
    ax.set_xlim(0, 7.4)
    ax.set_ylim(0, 7.4)
    ax.axis("off")
    ax.add_patch(Rectangle((0.05, 6.0), 7.3, 1.35, fc=BAND, ec=GREY, lw=0.8, zorder=0))
    ax.text(0.15, 7.22, "Clients - Vercel Hobby (student / admin x prod / dev)", fontsize=7, style="italic", color=GREY)
    _box(ax, 0.3, 6.15, 3.1, 0.8, "Student app (Next.js, PWA)\nlog in, practice, Mock Exam,\nprogress, account", fs=7.2)
    _box(ax, 3.95, 6.15, 3.1, 0.8, "Admin app (Next.js)\ncontent bank, user management,\ndashboard, profile", fs=7.2)

    ax.add_patch(Rectangle((0.05, 2.55), 7.3, 3.1, fc="white", ec=INK, lw=1.0, zorder=0))
    ax.text(0.15, 5.52, "Backend - AWS EC2, Docker Compose, Caddy TLS reverse proxy; NestJS modular monolith (apps/api)",
            fontsize=6.8, style="italic", color=GREY)
    _box(ax, 0.3, 4.7, 2.1, 0.55, "auth/\n/auth/* (public)", fs=7, bold=True)
    _box(ax, 2.65, 4.7, 2.1, 0.55, "student/\n/student/* (STUDENT)", fs=7, bold=True)
    _box(ax, 5.0, 4.7, 2.1, 0.55, "admin/\n/admin/* (ADMIN)", fs=7, bold=True)
    ax.text(0.3, 4.5, "Internal modules (called module-to-module only)", fontsize=6.5, style="italic", color=GREY)
    row1 = ["content-bank/", "progress-sync/", "roadmap/", "mock-exam/", "notifications/"]
    row2 = ["school/", "support/", "ai-gateway/", "execution/", "mail/"]
    for i, t in enumerate(row1):
        _box(ax, 0.3 + 1.4 * i, 3.85, 1.28, 0.45, t, fs=6.6, fc="#f6f6f6")
    for i, t in enumerate(row2):
        _box(ax, 0.3 + 1.4 * i, 3.25, 1.28, 0.45, t, fs=6.6, fc="#f6f6f6")
    ax.text(0.3, 2.75, "Guards: JwtAuthGuard + RolesGuard; rate limiting per IP / per user / per account (Throttler + Redis)",
            fontsize=6.3, color=GREY)

    ax.add_patch(Rectangle((0.05, 0.15), 3.55, 2.0, fc=BAND, ec=GREY, lw=0.8, zorder=0))
    ax.text(0.15, 2.0, "Data stores", fontsize=7, style="italic", color=GREY)
    _box(ax, 0.3, 1.1, 3.05, 0.7, "PostgreSQL (Neon)\nPrisma 7 + @prisma/adapter-pg", fs=7)
    _box(ax, 0.3, 0.3, 3.05, 0.7, "Redis\nJWT revocation, rate limits, tokens", fs=7)
    ax.add_patch(Rectangle((3.85, 0.15), 3.5, 2.0, fc="white", ec=GREY, lw=0.8, ls="--", zorder=0))
    ax.text(3.95, 2.0, "External services (server-side calls only)", fontsize=7, style="italic", color=GREY)
    _box(ax, 4.0, 1.1, 1.55, 0.7, "Google OAuth 2.0\n(auth/)", fs=6.6)
    _box(ax, 5.65, 1.1, 1.55, 0.7, "Gemini API\n(ai-gateway/)", fs=6.6)
    _box(ax, 4.0, 0.3, 1.55, 0.7, "Judge0, self-hosted\n(execution/)", fs=6.6)
    _box(ax, 5.65, 0.3, 1.55, 0.7, "Resend email\n(mail/)", fs=6.6)

    _arrow(ax, (1.85, 6.15), (1.35, 5.25), both=True)
    _arrow(ax, (2.2, 6.15), (3.7, 5.25), both=True)
    _arrow(ax, (5.5, 6.15), (6.05, 5.25), "HTTPS + JSON", both=True, off=(0.85, 0.15))
    _arrow(ax, (3.7, 4.7), (3.7, 4.3))
    _arrow(ax, (1.8, 2.55), (1.8, 1.8), "Prisma / ioredis", both=True, off=(0.0, 0.0))
    _arrow(ax, (5.6, 2.55), (5.6, 1.8), "HTTPS (outbound)", ls="--", off=(0.0, 0.0))
    _save(fig, "architecture.png")


# --------------------------------------------------------------------- use case
def usecase():
    fig, ax = plt.subplots(figsize=(7.4, 8.1))
    ax.set_xlim(0, 7.4)
    ax.set_ylim(1.0, 9.2)
    ax.axis("off")
    ax.add_patch(Rectangle((1.25, 1.3), 4.9, 7.85, fc="white", ec=INK, lw=1.2, zorder=0))
    ax.text(3.7, 8.92, "Pebble - TOPCIT Reviewer", ha="center", fontsize=9, fontweight="bold")

    def actor(x, y, label):
        ax.add_patch(plt.Circle((x, y + 0.42), 0.12, fc="white", ec=INK, lw=1.1, zorder=3))
        ax.plot([x, x], [y + 0.3, y - 0.1], color=INK, lw=1.1, zorder=3)
        ax.plot([x - 0.2, x + 0.2], [y + 0.18, y + 0.18], color=INK, lw=1.1, zorder=3)
        ax.plot([x, x - 0.17], [y - 0.1, y - 0.4], color=INK, lw=1.1, zorder=3)
        ax.plot([x, x + 0.17], [y - 0.1, y - 0.4], color=INK, lw=1.1, zorder=3)
        ax.text(x, y - 0.58, label, ha="center", fontsize=8, fontweight="bold")

    def uc(x, y, label, w=2.05, h=0.34):
        ax.add_patch(Ellipse((x, y), w, h, fc="white", ec=INK, lw=0.9, zorder=3))
        ax.text(x, y, label, ha="center", va="center", fontsize=6.4, zorder=4)
        return (x, y)

    stu = [
        ("Register (email or Google)", 8.5), ("Verify email via link", 8.1),
        ("Log in / refresh / log out", 7.7), ("Reset forgotten password", 7.3),
        ("Take Pre-Assessment (20 MCQ)", 6.9), ("Set exam date and goal level", 6.5),
        ("View Roadmap and Study Plan", 6.1), ("Targeted practice session", 5.7),
        ("Zen practice session", 5.3), ("Take timed Mock Exam", 4.9),
        ("View results and session history", 4.5), ("View Knowledge Map and Radar", 4.1),
        ("View Benchmark (aggregate)", 3.7), ("Request AI item explanation", 3.3),
        ("Manage notifications", 2.9), ("Update profile / school / password", 2.5),
        ("Report a problem", 2.1), ("Delete own account", 1.7),
    ]
    adm = [
        ("Admin sign-in (Admin app)", 8.5), ("View admin dashboard", 7.3),
        ("Browse / create / delete items", 6.5), ("Import items, change status", 5.7),
        ("List users, view student profile", 4.5), ("Create user account", 3.7),
        ("Revoke a student's sessions", 2.9), ("View admin notifications", 2.1),
    ]
    stu_pts = []
    for label, y in stu:
        stu_pts.append(uc(2.5, y, label, w=2.2))
    adm_pts = []
    for label, y in adm:
        adm_pts.append(uc(4.85, y, label, w=2.15, h=0.4))
    actor(0.65, 4.7, "Student")
    actor(6.85, 4.7, "Admin")
    for p in stu_pts:
        ax.plot([0.85, p[0] - 1.1], [4.7, p[1]], color=GREY, lw=0.5, zorder=1)
    for p in adm_pts:
        ax.plot([6.65, p[0] + 1.07], [4.7, p[1]], color=GREY, lw=0.5, zorder=1)
    ax.text(0.05, 1.08, "Relationships: <<include>> Log in is required before every use case except Register, "
            "Verify email and Reset password.", fontsize=6, style="italic", color=GREY)
    _save(fig, "usecase.png")


# ---------------------------------------------------------------- component
def components():
    fig, ax = plt.subplots(figsize=(7.4, 7.4))
    ax.set_xlim(0, 7.4)
    ax.set_ylim(0, 7.4)
    ax.axis("off")

    def pkg(x, y, w, h, title):
        ax.add_patch(Rectangle((x, y), w, h, fc="#fafafa", ec=INK, lw=1.0, zorder=0))
        ax.add_patch(Rectangle((x, y + h - 0.26), w, 0.26, fc=INK, ec=INK, zorder=1))
        ax.text(x + w / 2, y + h - 0.13, title, color="white", fontsize=7.2, fontweight="bold",
                ha="center", va="center", zorder=2)

    pkg(0.05, 5.1, 7.3, 2.25, "Frontend (monorepo: apps/student, apps/admin, packages/ui, packages/types)")
    for x, y, w, t in (
        (0.25, 6.45, 1.65, "apps/student\nNext.js App Router\n(+ PWA manifest)"),
        (2.05, 6.45, 1.65, "apps/admin\nNext.js App Router"),
        (3.85, 6.45, 1.65, "packages/ui\nshared components,\nsession + auth-token libs"),
        (5.65, 6.45, 1.55, "packages/types\n*.interface.ts\nAPI payload shapes"),
        (0.25, 5.3, 3.4, "lib/*-api.ts  (authorizedFetch, refresh-on-401)\nlib/hooks/*  (data hooks)"),
        (3.85, 5.3, 3.35, "proxy.ts route guard (cookie role check)\napp/constants/*  (routes, copy)"),
    ):
        _box(ax, x, y, w, 0.62 if y > 6 else 0.62, t, fs=6.4, fc="white")
    pkg(0.05, 1.2, 7.3, 3.7, "Backend (apps/api/src) - NestJS modular monolith")
    _box(ax, 0.25, 3.95, 2.1, 0.55, "auth/\nAuthController + AuthService\nStrategies, Guards", fs=6.4)
    _box(ax, 2.55, 3.95, 2.1, 0.55, "student/\nStudentController + Service\nresult / countdown utils", fs=6.4)
    _box(ax, 4.85, 3.95, 2.35, 0.55, "admin/\nAdminController + Service\nuser-profile service", fs=6.4)
    for x, y, w, t in (
        (0.25, 3.15, 1.55, "content-bank/\ngrading/, pre-assessment/"),
        (1.95, 3.15, 1.55, "progress-sync/\nBKT, item routing"),
        (3.65, 3.15, 1.55, "roadmap/\nranking, insights"),
        (5.35, 3.15, 1.85, "mock-exam/\nblueprint, benchmark"),
        (0.25, 2.35, 1.55, "ai-gateway/\n(Gemini client)"),
        (1.95, 2.35, 1.55, "execution/\n(Judge0 client)"),
        (3.65, 2.35, 1.55, "notifications/\nrules + preferences"),
        (5.35, 2.35, 1.85, "mail/ (Resend)\nschool/  support/"),
    ):
        _box(ax, x, y, w, 0.55, t, fs=6.3, fc="#f6f6f6")
    _box(ax, 0.25, 1.4, 3.4, 0.6, "PrismaService (apps/api/src/prisma)\n@topsprep/db client (packages/db)", fs=6.4)
    _box(ax, 3.85, 1.4, 3.35, 0.6, "RedisService / RedisRateLimiterService\nTokenRevocationService", fs=6.4)
    pkg(0.05, 0.05, 7.3, 0.95, "Persistence and external services")
    _box(ax, 0.25, 0.12, 1.6, 0.5, "PostgreSQL\n(Neon)", fs=6.4)
    _box(ax, 2.0, 0.12, 1.4, 0.5, "Redis", fs=6.4)
    _box(ax, 3.55, 0.12, 1.2, 0.5, "Gemini API", fs=6.4)
    _box(ax, 4.9, 0.12, 1.1, 0.5, "Judge0", fs=6.4)
    _box(ax, 6.15, 0.12, 1.05, 0.5, "Resend", fs=6.4)
    _arrow(ax, (3.7, 5.1), (3.7, 4.5), "REST + JSON", both=True, off=(0.9, 0.55))
    _arrow(ax, (1.3, 3.95), (1.0, 3.7), both=False)
    _arrow(ax, (3.6, 3.95), (2.7, 3.7), both=False)
    _arrow(ax, (6.0, 3.95), (6.2, 3.7), both=False)
    _arrow(ax, (1.0, 1.4), (1.0, 1.0), both=False)
    _arrow(ax, (5.2, 1.4), (5.2, 1.0), both=False)
    _save(fig, "components.png")


if __name__ == "__main__":
    erd()
    architecture()
    usecase()
    components()
    print("diagrams written to", OUT)
