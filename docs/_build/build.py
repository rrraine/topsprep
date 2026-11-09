"""Builds docs/Final_Project_Documentation.pdf.   python -I docs/_build/build.py"""
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ.setdefault("API_UNIT_LOG", os.path.join(HERE, "api-unit.log"))

from reportlab.lib.units import inch
from reportlab.platypus import BaseDocTemplate, Frame, PageBreak, PageTemplate, Spacer

import common
from common import (BODY_W, H1, H2, H3, MARGIN, PAGE_H, PAGE_W, PLACEHOLDERS, P, bullets, esc, make_canvas_class, make_table, table_caption)
import parts_ab
import parts_c
import parts_d
import parts_e

OUT = os.path.abspath(os.path.join(HERE, "..", "Final_Project_Documentation.pdf"))


class Doc(BaseDocTemplate):
    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        frame = Frame(MARGIN, 0.8 * inch, BODY_W, PAGE_H - 0.8 * inch - 0.95 * inch, id="f", leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
        self.addPageTemplates([PageTemplate(id="main", frames=[frame])])

    def afterFlowable(self, fl):
        lvl = getattr(fl, "toc_level", None)
        if lvl is not None:
            key = fl.toc_key
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(fl.toc_text, key, lvl, 0)
            self.notify("TOCEntry", (lvl, fl.toc_text, self.page, key))


def section_f(n_routes):
    f = H1("F. Completeness and Organization of Evidence")
    f.append(P("This section maps every required item to where it appears and lists what the team must still supply."))
    f.append(table_caption("Requirement map"))
    f.append(make_table(["Required item", "Where", "State"], [
        ["Cover page with title, group, members, course, date", "Cover page", "Complete except group name, course confirmation and date (placeholders)"],
        ["Table of contents with page numbers", "Page 2", "Complete, clickable"],
        ["A.1 Feature completion table", "Section A.1", "Complete (14 SDD features plus 7 extras)"],
        ["A.2 Screenshots of completed features", "Section A.2", "Placeholders: no verified screenshots were available"],
        ["A.3 Demonstration video", "Section A.3", "Placeholder for the link, plus recommended contents"],
        ["B.1 to B.4 Deployment, credentials, repository", "Section B.1 to B.4", "Configuration documented; URLs, credentials and repository link are placeholders"],
        ["B.5 GitHub contribution evidence", "Section B.5", "Commit statistics from local Git; three screenshot placeholders"],
        ["B.6 README, B.7 .gitignore and secrets", "Sections B.6, B.7", "Complete; README gaps reported and README.updated.md prepared"],
        ["C.1 At least three refactorings", "Section C.1", "Three verified from Git history, with code and commit links"],
        ["C.2 Code organization", "Section C.2", "Complete"],
        ["D.1 Change log", "Section D.1", "Complete"],
        ["D.2 Diagrams (use case, ERD, architecture, component)", "Section D.2", "Complete, generated from the schema and code"],
        ["D.3 API documentation", "Section D.3", f"Complete: {n_routes} routes extracted from the controllers"],
        ["D.4 User manual", "Section D.4", "Steps complete; screenshots are placeholders"],
        ["D.5 Installation and deployment guide", "Section D.5", "Complete, environment variable names only"],
        ["E.1 Updated test document (template structure)", "Section E.1", "Complete; 23 Pass, 0 Fail, 108 Not Executed"],
        ["E.2 Execution evidence", "Section E.2", "Runner output included; screenshots are placeholders"],
        ["E.3 Defect log, E.4 summary, E.5 coverage", "Sections E.3 to E.5", "Complete, measured values only"],
    ], [2.6, 1.2, 3.0], font=7.6))
    f.append(Spacer(1, 6))
    counts = {}
    for t in PLACEHOLDERS:
        counts[t] = counts.get(t, 0) + 1
    f.append(table_caption("Placeholders the team must replace before submission (search the PDF for 'TEAM TO PROVIDE')"))
    rows = [[esc(t.split(' (')[0][:110]), str(c)] for t, c in counts.items()]
    f.append(make_table(["Placeholder", "Occurrences"], rows, [5.5, 1], font=7.2))
    return f


def build():
    shutil.copyfile(os.environ["API_UNIT_LOG"], os.environ["API_UNIT_LOG"]) if False else None
    story = []
    story += parts_ab.cover()
    story += parts_ab.toc()
    story += parts_ab.section_a()
    story += parts_ab.section_b()
    story += parts_c.section_c()
    d, n_routes = parts_d.section_d()
    story += d
    story += parts_e.section_e()
    story += section_f(n_routes)
    doc = Doc(OUT, pagesize=(PAGE_W, PAGE_H), title="Final Software Project Documentation - Pebble", author="Pebble team",
              subject="Final Project Documentation", leftMargin=MARGIN, rightMargin=MARGIN)
    doc.multiBuild(story, canvasmaker=make_canvas_class())
    print("wrote", OUT, os.path.getsize(OUT), "bytes")


if __name__ == "__main__":
    build()
