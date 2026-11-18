"""Shared layout engine for the Final Project Documentation PDF.

Visual identity follows the team's SRS/SDD/Software Test Document: Arial, US Letter,
~0.79 in margins, black H1 band with white text, bold-italic H2/H3, a two-line running
header and "Page X of Y" footer, black-header tables.
"""
import os
import re
import subprocess

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Flowable,
    Image,
    KeepTogether,
    PageBreak,
    Paragraph,
    Preformatted,
    Spacer,
    Table,
    TableStyle,
)
from reportlab.platypus.tableofcontents import TableOfContents

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
FIG = os.path.join(HERE, "fig")

FONTS = "C:/Windows/Fonts/"
pdfmetrics.registerFont(TTFont("Arial", FONTS + "arial.ttf"))
pdfmetrics.registerFont(TTFont("Arial-Bold", FONTS + "arialbd.ttf"))
pdfmetrics.registerFont(TTFont("Arial-Italic", FONTS + "ariali.ttf"))
pdfmetrics.registerFont(TTFont("Arial-BoldItalic", FONTS + "arialbi.ttf"))
pdfmetrics.registerFont(TTFont("Cour", FONTS + "cour.ttf"))
pdfmetrics.registerFont(TTFont("Cour-Bold", FONTS + "courbd.ttf"))
pdfmetrics.registerFontFamily("Arial", normal="Arial", bold="Arial-Bold", italic="Arial-Italic", boldItalic="Arial-BoldItalic")
pdfmetrics.registerFontFamily("Cour", normal="Cour", bold="Cour-Bold", italic="Cour", boldItalic="Cour-Bold")

PAGE_W, PAGE_H = letter
MARGIN = 0.79 * inch
BODY_W = PAGE_W - 2 * MARGIN
INK = colors.black
GREY = colors.HexColor("#666666")
LIGHT = colors.HexColor("#f0f0f0")
RULE = colors.HexColor("#999999")
PLACE_BG = colors.HexColor("#fff6d6")
PLACE_EDGE = colors.HexColor("#b58900")

DOC_TITLE = "Final Software Project Documentation"
DOC_SUB = "Pebble - TOPCIT AI-Adaptive Reviewer"
VERSION = "1.0"

S = {}
S["body"] = ParagraphStyle("body", fontName="Arial", fontSize=10, leading=13.5, alignment=TA_JUSTIFY, spaceAfter=6)
S["bodyL"] = ParagraphStyle("bodyL", parent=S["body"], alignment=TA_LEFT)
S["small"] = ParagraphStyle("small", parent=S["bodyL"], fontSize=8.2, leading=10.4, spaceAfter=0)
S["tiny"] = ParagraphStyle("tiny", parent=S["bodyL"], fontSize=7.2, leading=9, spaceAfter=0)
S["cell"] = ParagraphStyle("cell", parent=S["bodyL"], fontSize=8, leading=10, spaceAfter=0)
S["cellb"] = ParagraphStyle("cellb", parent=S["cell"], fontName="Arial-Bold")
S["cellh"] = ParagraphStyle("cellh", parent=S["cell"], fontName="Arial-Bold", textColor=colors.white)
S["h1"] = ParagraphStyle("h1", fontName="Arial-Bold", fontSize=16, leading=20, textColor=colors.white, spaceBefore=0, spaceAfter=10, leftIndent=6)
S["h2"] = ParagraphStyle("h2", fontName="Arial-BoldItalic", fontSize=13, leading=16, spaceBefore=12, spaceAfter=6, keepWithNext=1)
S["h3"] = ParagraphStyle("h3", fontName="Arial-BoldItalic", fontSize=11, leading=14, spaceBefore=9, spaceAfter=4, keepWithNext=1)
S["h4"] = ParagraphStyle("h4", fontName="Arial-Bold", fontSize=10, leading=13, spaceBefore=6, spaceAfter=3, keepWithNext=1)
S["cap"] = ParagraphStyle("cap", parent=S["bodyL"], fontName="Arial-Italic", fontSize=8.6, leading=11, alignment=TA_CENTER, spaceBefore=3, spaceAfter=10)
S["tcap"] = ParagraphStyle("tcap", parent=S["bodyL"], fontName="Arial-Bold", fontSize=8.8, leading=11, spaceBefore=8, spaceAfter=3, keepWithNext=1)
S["bullet"] = ParagraphStyle("bullet", parent=S["bodyL"], leftIndent=16, bulletIndent=4, spaceAfter=3)
S["code"] = ParagraphStyle("code", fontName="Cour", fontSize=7, leading=8.4)
S["title"] = ParagraphStyle("title", fontName="Arial-Bold", fontSize=24, leading=30, alignment=TA_CENTER, spaceAfter=6)
S["ctr"] = ParagraphStyle("ctr", fontName="Arial", fontSize=12, leading=16, alignment=TA_CENTER, spaceAfter=3)
S["ctrb"] = ParagraphStyle("ctrb", parent=S["ctr"], fontName="Arial-Bold")
S["toc0"] = ParagraphStyle("toc0", fontName="Arial-Bold", fontSize=10, leading=14, spaceBefore=5)
S["toc1"] = ParagraphStyle("toc1", fontName="Arial", fontSize=9.2, leading=12, leftIndent=14)
S["toc2"] = ParagraphStyle("toc2", fontName="Arial", fontSize=8.4, leading=11, leftIndent=30)


def esc(t):
    return str(t).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


PLACEHOLDERS = []


class Counter:
    fig = 0
    tab = 0
    key = 0


def P(text, style="body"):
    return Paragraph(text, S[style])


def bullets(items, style="bullet"):
    return [Paragraph(t, S[style], bulletText="\u2022") for t in items]


class H1Band(Flowable):
    """Black full-width band with white title (matches the SRS Heading 1)."""

    def __init__(self, text, key):
        super().__init__()
        self.text, self.key = text, key
        self.para = Paragraph(esc(text), S["h1"])

    def wrap(self, aw, ah):
        w, h = self.para.wrap(aw - 12, ah)
        self.w, self.h = aw, h + 10
        return aw, self.h + 8

    def draw(self):
        c = self.canv
        c.setFillColor(INK)
        c.rect(0, 8, self.w, self.h, fill=1, stroke=0)
        self.para.drawOn(c, 0, 13)


class Heading(Paragraph):
    """Heading paragraph carrying TOC level + bookmark key."""

    def __init__(self, text, style, level, key):
        super().__init__(esc(text), S[style])
        self.toc_level, self.toc_text, self.toc_key = level, text, key


def new_key():
    Counter.key += 1
    return f"h{Counter.key}"


def H1(text):
    key = new_key()
    band = H1Band(text, key)
    band.toc_level, band.toc_text, band.toc_key = 0, text, key
    return [PageBreak(), band]


def H2(text):
    return Heading(text, "h2", 1, new_key())


def H3(text):
    return Heading(text, "h3", 2, new_key())


def H4(text):
    return Paragraph(esc(text), S["h4"])


def table_caption(text):
    Counter.tab += 1
    return Paragraph(f"Table {Counter.tab}. {esc(text)}", S["tcap"])


def make_table(header, rows, widths, font=8, repeat=1, zebra=True, valign="TOP"):
    """rows: list of lists of str (inline markup allowed) or Flowables."""
    cs = ParagraphStyle("c", parent=S["cell"], fontSize=font, leading=font + 2)
    hs = ParagraphStyle("hc", parent=S["cellh"], fontSize=font, leading=font + 2)
    data = [[Paragraph(esc(h), hs) for h in header]]
    for r in rows:
        data.append([c if isinstance(c, Flowable) else Paragraph(str(c), cs) for c in r])
    tw = sum(widths)
    cw = [w * BODY_W / tw for w in widths]
    t = Table(data, colWidths=cw, repeatRows=repeat)
    st = [
        ("BACKGROUND", (0, 0), (-1, 0), INK),
        ("GRID", (0, 0), (-1, -1), 0.4, RULE),
        ("VALIGN", (0, 0), (-1, -1), valign),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]
    if zebra:
        for i in range(2, len(data), 2):
            st.append(("BACKGROUND", (0, i), (-1, i), LIGHT))
    t.setStyle(TableStyle(st))
    return t


def kv_table(rows, widths=(1, 3), font=8.6):
    cs = ParagraphStyle("k", parent=S["cell"], fontSize=font, leading=font + 2.2)
    kb = ParagraphStyle("kb", parent=cs, fontName="Arial-Bold")
    data = [[Paragraph(esc(k), kb), v if isinstance(v, Flowable) else Paragraph(str(v), cs)] for k, v in rows]
    tw = sum(widths)
    t = Table(data, colWidths=[w * BODY_W / tw for w in widths])
    t.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.4, RULE),
        ("BACKGROUND", (0, 0), (0, -1), LIGHT),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5), ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    return t


class PlaceholderBox(Flowable):
    """Visually distinct (yellow, dashed) box for team-provided evidence."""

    def __init__(self, tag, lines, width=None, height=None):
        super().__init__()
        self.tag, self.lines = tag, lines
        PLACEHOLDERS.append(tag)
        self.req_w, self.req_h = width, height

    def wrap(self, aw, ah):
        self.w = self.req_w or aw
        body = [Paragraph(f"<b>[TEAM TO PROVIDE: {esc(self.tag)}]</b>", ParagraphStyle("pt", fontName="Arial-Bold", fontSize=9.5, leading=12, alignment=TA_CENTER, textColor=colors.HexColor("#7a5c00")))]
        for ln in self.lines:
            body.append(Paragraph(ln, ParagraphStyle("pl", fontName="Arial", fontSize=8, leading=10.2, alignment=TA_CENTER, textColor=colors.HexColor("#5a4600"), spaceBefore=2)))
        self.body = body
        h = 14
        for b in body:
            _, bh = b.wrap(self.w - 24, ah)
            h += bh + 2
        self.h = max(h, self.req_h or 0)
        return self.w, self.h

    def draw(self):
        c = self.canv
        c.setFillColor(PLACE_BG)
        c.setStrokeColor(PLACE_EDGE)
        c.setDash(4, 3)
        c.setLineWidth(1)
        c.rect(0, 0, self.w, self.h, fill=1, stroke=1)
        c.setDash()
        y = self.h - 8
        for b in self.body:
            _, bh = b.wrap(self.w - 24, 1000)
            y -= bh
            b.drawOn(c, 12, y)
            y -= 2


def figure(img_path, caption, width=None, max_h=None):
    Counter.fig += 1
    from PIL import Image as PILImage

    with PILImage.open(img_path) as im:
        w, h = im.size
    tw = width or BODY_W
    th = tw * h / w
    cap_h = 40
    limit = max_h or (PAGE_H - 2 * MARGIN - cap_h - 30)
    if th > limit:
        tw, th = tw * limit / th, limit
    return KeepTogether([Image(img_path, width=tw, height=th), Paragraph(f"Figure {Counter.fig}. {esc(caption)}", S["cap"])])


def shot_placeholder(feature, capture, data_hint, height=1.55 * inch):
    """Numbered placeholder for a screenshot the team still has to capture."""
    Counter.fig += 1
    box = PlaceholderBox(f"Screenshot - {feature}", [f"<b>Capture:</b> {esc(capture)}", f"<b>Show:</b> {esc(data_hint)}"], height=height)
    return KeepTogether([box, Paragraph(f"Figure {Counter.fig}. {esc(feature)} (placeholder: screenshot not yet captured)", S["cap"])])


def code_block(text, caption=None, max_lines=60):
    """Row-per-line table so long listings can split across pages."""
    lines = text.rstrip("\n").split("\n")
    if len(lines) > max_lines:
        lines = lines[:max_lines] + ["... (truncated)"]
    rows = [[Preformatted(l.replace("	", "  ") or " ", S["code"])] for l in lines]
    t = Table(rows, colWidths=[BODY_W], splitByRow=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f7f7f7")),
        ("LINEBEFORE", (0, 0), (0, -1), 0.5, RULE), ("LINEAFTER", (0, 0), (0, -1), 0.5, RULE),
        ("LINEABOVE", (0, 0), (-1, 0), 0.5, RULE), ("LINEBELOW", (0, -1), (-1, -1), 0.5, RULE),
        ("LEFTPADDING", (0, 0), (-1, -1), 5), ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    out = [t]
    if caption:
        out.append(Paragraph(esc(caption), S["cap"]))
    return out


def git(*args):
    r = subprocess.run(["git", *args], cwd=REPO, capture_output=True, text=True, encoding="utf-8", errors="replace")
    return r.stdout


# --------------------------------------------------------------- page decorations
class NumberedCanvasMixin:
    pass


def make_canvas_class():
    from reportlab.pdfgen import canvas as rl_canvas

    class NumberedCanvas(rl_canvas.Canvas):
        def __init__(self, *a, **k):
            super().__init__(*a, **k)
            self._saved = []

        def showPage(self):
            self._saved.append(dict(self.__dict__))
            self._startPage()

        def save(self):
            total = len(self._saved)
            for state in self._saved:
                self.__dict__.update(state)
                self._decorate(total)
                super().showPage()
            super().save()

        def _decorate(self, total):
            n = self._pageNumber
            if n == 1:
                return  # cover page: no header/footer
            self.saveState()
            self.setFont("Arial", 8.5)
            self.setFillColor(INK)
            self.drawString(MARGIN, PAGE_H - 0.5 * inch, f"{DOC_TITLE}   Document Version: {VERSION}")
            self.drawString(MARGIN, PAGE_H - 0.5 * inch - 11, DOC_SUB)
            self.setStrokeColor(RULE)
            self.setLineWidth(0.5)
            self.line(MARGIN, PAGE_H - 0.5 * inch - 16, PAGE_W - MARGIN, PAGE_H - 0.5 * inch - 16)
            self.line(MARGIN, 0.6 * inch, PAGE_W - MARGIN, 0.6 * inch)
            self.drawRightString(PAGE_W - MARGIN, 0.45 * inch, f"Page {n} of {total}")
            self.restoreState()

    return NumberedCanvas


def toc_flowable():
    toc = TableOfContents()
    toc.levelStyles = [S["toc0"], S["toc1"], S["toc2"]]
    toc.dotsMinLevel = 0
    return toc
