#!/usr/bin/env python3
"""
scripts/build-slides-template.py

Generates the canonical Judarn Presentation Template (.pptx) from scratch
with fully compliant OpenXML presentation markup, 16:9 widescreen dimensions,
and comprehensive examples of every slide archetype in the Judarn system:
- Title / Cover (Dark)
- Section Divider / Chapter Break (Dark)
- Executive Narrative & Textual Information (Light Paper)
- Three-Pillar Architecture Grid (Light Paper)
- Editorial Pullquote (Light Paper)
- Impact Pullquote (Dark)
- Dense Tabular Data Matrix (Light Paper)
- Key Performance Metrics / KPI Grid (Dark)
- Technical Architecture & Code Block (Light Paper)
- Two-Way Trade-off Comparison (Light Paper)

The theme's colors are Judarn's neutrals, so a shape, table or chart inserted into a deck takes no hue,
and its fonts are IBM Plex, so an inserted text box or table is set in it.

Takes an optional output path (scripts/check-templates.py builds into a temporary folder).

Needs Node 22.18 or later on Node 22, or 24.2 or later (it reads the tokens through scripts/lib/design-tokens.ts) and the Python
libraries pinned in scripts/requirements.txt: pip install -r scripts/requirements.txt
"""
import datetime
import os
import json
import subprocess
import sys
from lxml import etree
from pptx import Presentation
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN

# -------------------------------------------------------------
# Color Palette: Load dynamically from tokens/judarn-tokens.json
# -------------------------------------------------------------
# Resolved flat view of tokens/judarn.resolver.json (Design Tokens Format Module 2025.10); the Node
# loader validates conformance and fails loudly, so this never reads a half-valid token set.
_loader_path = os.path.join(os.path.dirname(__file__), "lib/design-tokens.ts")
_tokens_data = json.loads(subprocess.run(
    ["node", _loader_path, "--flat"], check=True, capture_output=True, text=True
).stdout)


def _token_hex(path):
    """Gamut-mapped hex of a token color; path is e.g. 'color.ink60.light'."""
    node = _tokens_data
    for key in path.split("."):
        if not isinstance(node, dict) or key not in node:
            raise SystemExit(f"Token not found: {path} (missing '{key}'). Fix tokens/ or this script.")
        node = node[key]
    if not isinstance(node, dict) or "hex" not in node:
        raise SystemExit(f"Token has no hex: {path}")
    return node["hex"].lstrip("#").upper()

def _token_rgb(path):
    h = _token_hex(path)
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))

# The one place to set an accent. The deck is neutral (primary ink): choose a color for each deck
# from the Judarn Color Dictionary and set it here, as RGBColor(0x.., 0x.., 0x..).
ACCENT = _token_rgb("color.ink100.light")          # on light slides
ACCENT_ON_DARK = _token_rgb("color.ink100.dark")   # on dark slides

COLOR_CANVAS_DARK = _token_rgb("color.substrate.dark")
COLOR_WHITE = _token_rgb("color.surfaceElevated.light")
COLOR_BLACK = _token_rgb("color.ink100.light")
COLOR_SLATE_GREY = _token_rgb("color.ink60.light")
COLOR_MUTED_GREY = COLOR_SLATE_GREY

COLOR_LIGHT_MUTED  = _token_rgb("color.ink60.dark")
COLOR_CARD_LIGHT   = RGBColor(0xF8, 0xF9, 0xFA) # #f8f9fa
COLOR_CARD_ALT     = _token_rgb("color.surfaceRecessed.light")       # Judarn surfaceRecessed
COLOR_CALLOUT_TINT = _token_rgb("color.surfaceRecessed.light")
COLOR_BORDER_LIGHT = RGBColor(0xE5, 0xE7, 0xEB) # #e5e7eb
COLOR_GREEN_STATUS = RGBColor(0x13, 0x73, 0x33) # #137333
COLOR_DARK_CARD    = _token_rgb("color.surfaceElevated.dark")

FONT_SERIF = "IBM Plex Serif"
FONT_SANS  = "IBM Plex Sans"
FONT_MONO  = "IBM Plex Mono"

# What PowerPoint draws an inserted shape, table or chart with. Neutrals only, except that accent1
# and links follow ACCENT above, so a deck's own accent reaches what is inserted into it.
THEME_COLORS = {
    "dk1": _token_hex("color.ink100.light"),
    "lt1": _token_hex("color.substrate.light"),
    "dk2": _token_hex("color.ink100.light"),
    "lt2": _token_hex("color.surfaceRecessed.light"),
    "accent1": str(ACCENT),
    "accent2": _token_hex("color.ink60.light"),
    "accent3": _token_hex("color.ink30.light"),
    "accent4": _token_hex("color.ink30.dark"),
    "accent5": _token_hex("color.ink60.dark"),
    "accent6": _token_hex("color.ink60.light"),
    "hlink": str(ACCENT),
    "folHlink": _token_hex("color.ink60.light"),
}


def set_theme(prs):
    """Rewrites the color and font schemes in the master's theme part (python-pptx's default is Office's).

    Headings take the serif and text boxes and tables the sans, as in the .docx theme. The per-script
    fallback faces stay, since IBM Plex Sans and Serif have no East Asian glyphs.
    """
    part = prs.slide_master.part.part_related_by(RT.THEME)
    theme = etree.fromstring(part.blob)
    theme.set("name", "Judarn")
    scheme = theme.find(f"{qn('a:themeElements')}/{qn('a:clrScheme')}")
    scheme.set("name", "Judarn")
    names = [etree.QName(slot).localname for slot in scheme]
    if names != list(THEME_COLORS):
        raise SystemExit(f"Unexpected theme color slots: {names}")
    for slot, hex_value in zip(scheme, THEME_COLORS.values()):
        for child in list(slot):
            slot.remove(child)
        etree.SubElement(slot, qn("a:srgbClr"), val=hex_value)
    fonts = theme.find(f"{qn('a:themeElements')}/{qn('a:fontScheme')}")
    fonts.set("name", "Judarn")
    for tag, typeface in (("a:majorFont", FONT_SERIF), ("a:minorFont", FONT_SANS)):
        fonts.find(f"{qn(tag)}/{qn('a:latin')}").set("typeface", typeface)
    part._blob = etree.tostring(theme, xml_declaration=True, encoding="UTF-8", standalone=True)


def add_solid_background(slide, prs, color):
    bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height)
    bg.fill.solid()
    bg.fill.fore_color.rgb = color
    bg.line.fill.background()
    return bg

def add_card(slide, left, top, width, height, fill_color):
    card = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
    card.fill.solid()
    card.fill.fore_color.rgb = fill_color
    card.line.fill.background()
    return card

def add_header_group(slide, eyebrow, title, subtitle, is_dark=False):
    # Eyebrow
    tx_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.6), Inches(11.733), Inches(0.4))
    tf = tx_box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_top = tf.margin_right = tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.text = eyebrow.upper()
    p.font.name = FONT_SANS
    p.font.size = Pt(10)
    p.font.bold = True
    p.font.color.rgb = ACCENT_ON_DARK if is_dark else ACCENT

    # Title
    p_title = tf.add_paragraph()
    p_title.text = title
    p_title.font.name = FONT_SANS
    p_title.font.size = Pt(28)
    p_title.font.bold = True
    p_title.font.color.rgb = COLOR_WHITE if is_dark else COLOR_BLACK
    p_title.space_before = Pt(4)

    # Subtitle
    if subtitle:
        p_sub = tf.add_paragraph()
        p_sub.text = subtitle
        p_sub.font.name = FONT_SANS
        p_sub.font.size = Pt(14)
        p_sub.font.color.rgb = COLOR_LIGHT_MUTED if is_dark else COLOR_SLATE_GREY
        p_sub.space_before = Pt(4)

def build_presentation(output_path):
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    set_theme(prs)
    blank_layout = prs.slide_layouts[6]

    # =========================================================
    # SLIDE 1: Cover / Focus Headline (Dark)
    # =========================================================
    s1 = prs.slides.add_slide(blank_layout)
    add_solid_background(s1, prs, COLOR_CANVAS_DARK)

    # Slide Focus Message (Centered Vertical Rhythm)
    tx1 = s1.shapes.add_textbox(Inches(1.0), Inches(1.2), Inches(11.333), Inches(3.6))
    tf1 = tx1.text_frame
    tf1.word_wrap = True
    tf1.margin_left = tf1.margin_top = tf1.margin_right = tf1.margin_bottom = 0

    p_eye = tf1.paragraphs[0]
    p_eye.text = "DESIGN SPECIFICATION"
    p_eye.font.name = FONT_SANS
    p_eye.font.size = Pt(11)
    p_eye.font.bold = True
    p_eye.font.color.rgb = ACCENT_ON_DARK

    p_title = tf1.add_paragraph()
    p_title.font.name = FONT_SERIF
    p_title.font.size = Pt(40)
    p_title.font.bold = True
    p_title.space_before = Pt(12)

    r1 = p_title.add_run()
    r1.text = "Host geometry with "
    r1.font.color.rgb = COLOR_WHITE

    r2 = p_title.add_run()
    r2.text = "OKLCh color"
    r2.font.color.rgb = ACCENT_ON_DARK

    r3 = p_title.add_run()
    r3.text = " from one token set."
    r3.font.color.rgb = COLOR_WHITE

    p_sub = tf1.add_paragraph()
    p_sub.text = "Judarn sets color, spatial rhythm, and typography. The host platform shapes geometry, depth, and touch behavior."
    p_sub.font.name = FONT_SANS
    p_sub.font.size = Pt(16)
    p_sub.font.color.rgb = COLOR_LIGHT_MUTED
    p_sub.space_before = Pt(16)

    # Metric Anchors (Balanced 3-column baseline)
    line1 = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1.0), Inches(5.1), Inches(11.333), Inches(0.015))
    line1.fill.solid()
    line1.fill.fore_color.rgb = _token_rgb("color.ink30.dark")
    line1.line.fill.background()

    metrics_s1 = [
        ("348", "Combinations", "Judarn Color Dictionary"),
        ("159", "Colors", "Named in the dictionary"),
        ("2", "Compiled hosts", "Apple and web, from one token set")
    ]
    col_w_s1 = Inches(3.7)
    gap_s1 = Inches(0.116)
    for idx, (val, lbl, sub) in enumerate(metrics_s1):
        left_pos = Inches(1.0) + idx * (col_w_s1 + gap_s1)
        tx_m = s1.shapes.add_textbox(left_pos, Inches(5.3), col_w_s1, Inches(1.6))
        tf_m = tx_m.text_frame
        tf_m.word_wrap = True
        tf_m.margin_left = tf_m.margin_top = tf_m.margin_right = tf_m.margin_bottom = 0

        p_v = tf_m.paragraphs[0]
        p_v.text = val
        p_v.font.name = FONT_MONO
        p_v.font.size = Pt(34)
        p_v.font.bold = True
        p_v.font.color.rgb = ACCENT_ON_DARK

        p_l = tf_m.add_paragraph()
        p_l.text = lbl
        p_l.font.name = FONT_SANS
        p_l.font.size = Pt(12)
        p_l.font.bold = True
        p_l.font.color.rgb = COLOR_WHITE
        p_l.space_before = Pt(4)

        p_s = tf_m.add_paragraph()
        p_s.text = sub
        p_s.font.name = FONT_SANS
        p_s.font.size = Pt(10.5)
        p_s.font.color.rgb = COLOR_LIGHT_MUTED
        p_s.space_before = Pt(2)

    # =========================================================
    # SLIDE 2: Section Divider / Chapter Break (Dark)
    # =========================================================
    s2 = prs.slides.add_slide(blank_layout)
    add_solid_background(s2, prs, COLOR_CANVAS_DARK)

    tx2 = s2.shapes.add_textbox(Inches(1.0), Inches(2.0), Inches(11.333), Inches(4.0))
    tf2 = tx2.text_frame
    tf2.word_wrap = True
    tf2.margin_left = tf2.margin_top = tf2.margin_right = tf2.margin_bottom = 0

    p2_num = tf2.paragraphs[0]
    p2_num.text = "01"
    p2_num.font.name = FONT_MONO
    p2_num.font.size = Pt(64)
    p2_num.font.bold = True
    p2_num.font.color.rgb = ACCENT_ON_DARK

    p2_title = tf2.add_paragraph()
    p2_title.text = "Scope and Typographic Rhythm"
    p2_title.font.name = FONT_SERIF
    p2_title.font.size = Pt(38)
    p2_title.font.bold = True
    p2_title.font.color.rgb = COLOR_WHITE
    p2_title.space_before = Pt(8)

    p2_desc = tf2.add_paragraph()
    p2_desc.text = "Scope, type scale, spacing grid, and optional Judarn Color Dictionary combinations."
    p2_desc.font.name = FONT_SANS
    p2_desc.font.size = Pt(16)
    p2_desc.font.color.rgb = COLOR_LIGHT_MUTED
    p2_desc.space_before = Pt(14)

    # =========================================================
    # SLIDE 3: Executive Narrative & Textual Information (Light Paper)
    # =========================================================
    s3 = prs.slides.add_slide(blank_layout)
    add_solid_background(s3, prs, COLOR_WHITE)
    add_header_group(s3, "EXECUTIVE BRIEFING", "Cross-Platform Spatial Rhythm & Surface Contrasts", "Surfaces are grouped by fill, not by outline")

    # Column 1: Context
    tx3_col1 = s3.shapes.add_textbox(Inches(0.8), Inches(2.2), Inches(5.6), Inches(3.2))
    tf3_1 = tx3_col1.text_frame
    tf3_1.word_wrap = True
    tf3_1.margin_left = tf3_1.margin_top = tf3_1.margin_right = tf3_1.margin_bottom = 0

    p_h2_1 = tf3_1.paragraphs[0]
    p_h2_1.text = "Why not borders"
    p_h2_1.font.name = FONT_SERIF
    p_h2_1.font.size = Pt(18)
    p_h2_1.font.bold = True
    p_h2_1.font.color.rgb = COLOR_BLACK

    p_body_1 = tf3_1.add_paragraph()
    p_body_1.text = (
        "Borders drawn around every card compete with the content inside them. "
        "Grouping by fill keeps the eye on the data instead of the container."
    )
    p_body_1.font.name = FONT_SANS
    p_body_1.font.size = Pt(13)
    p_body_1.font.color.rgb = COLOR_BLACK
    p_body_1.space_before = Pt(8)

    # Column 2: Architecture Decision
    tx3_col2 = s3.shapes.add_textbox(Inches(6.9), Inches(2.2), Inches(5.6), Inches(3.2))
    tf3_2 = tx3_col2.text_frame
    tf3_2.word_wrap = True
    tf3_2.margin_left = tf3_2.margin_top = tf3_2.margin_right = tf3_2.margin_bottom = 0

    p_h2_2 = tf3_2.paragraphs[0]
    p_h2_2.text = "Fill instead of outline"
    p_h2_2.font.name = FONT_SERIF
    p_h2_2.font.size = Pt(18)
    p_h2_2.font.bold = True
    p_h2_2.font.color.rgb = COLOR_BLACK

    p_body_2 = tf3_2.add_paragraph()
    p_body_2.text = (
        "Judarn groups surfaces by background fill. Elevated cards (#F8F8F8) sit on a "
        "white (#FFFFFF) substrate with no perimeter border; the step in fill separates them."
    )
    p_body_2.font.name = FONT_SANS
    p_body_2.font.size = Pt(13)
    p_body_2.font.color.rgb = COLOR_BLACK
    p_body_2.space_before = Pt(8)

    # Dictionary Callout Box at bottom
    add_card(s3, Inches(0.8), Inches(5.6), Inches(11.733), Inches(1.2), COLOR_CALLOUT_TINT)
    # Left indicator rule
    rule_s3 = s3.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.8), Inches(5.6), Inches(0.06), Inches(1.2))
    rule_s3.fill.solid()
    rule_s3.fill.fore_color.rgb = ACCENT
    rule_s3.line.fill.background()

    tx3_callout = s3.shapes.add_textbox(Inches(1.1), Inches(5.75), Inches(11.2), Inches(0.9))
    tf3_callout = tx3_callout.text_frame
    tf3_callout.word_wrap = True
    tf3_callout.margin_left = tf3_callout.margin_top = tf3_callout.margin_right = tf3_callout.margin_bottom = 0
    p_callout = tf3_callout.paragraphs[0]
    p_callout.text = "Core Invariant: "
    p_callout.font.name = FONT_SANS
    p_callout.font.size = Pt(12)
    p_callout.font.bold = True
    p_callout.font.color.rgb = COLOR_BLACK

    run_c_text = p_callout.add_run()
    run_c_text.text = "Distinguish surfaces by background fill contrast (surfaceElevated on substrate). Never apply .border() or .overlay(strokeBorder()) around card perimeters. Hairlines belong only inside tabular matrices."
    run_c_text.font.name = FONT_SANS
    run_c_text.font.size = Pt(12)
    run_c_text.font.bold = False
    run_c_text.font.color.rgb = COLOR_BLACK

    # =========================================================
    # SLIDE 4: Three-Pillar Architecture Grid (Light Paper)
    # =========================================================
    s4 = prs.slides.add_slide(blank_layout)
    add_solid_background(s4, prs, COLOR_WHITE)
    add_header_group(s4, "FOUNDATIONAL ARCHITECTURE", "The Three Judarn Platform Invariants", "A clean authority split between design tokens and native operating system mechanics")

    pillars = [
        ("01", "OKLCh Color & Grid", 
         "Colors are authored in OKLCh for light and dark appearances. Spacing snaps to an 8 pt grid with a 4 pt subgrid."),
        ("02", "Native Curve Authority", 
         "Judarn never overrides host platform physics, hardware curves, or native interaction states. Squircle geometry and corner radii belong to the operating system."),
        ("03", "Dictionary Accents", 
         "The starter is neutral. Each piece of work takes its own accent from the Judarn Color Dictionary for indicators, data tables, and badges.")
    ]

    card_w = Inches(3.75)
    gap = Inches(0.24)
    start_left = Inches(0.8)

    for idx, (num, p_title, p_desc) in enumerate(pillars):
        left_pos = start_left + idx * (card_w + gap)
        add_card(s4, left_pos, Inches(2.2), card_w, Inches(4.5), COLOR_CARD_LIGHT)

        tx_p = s4.shapes.add_textbox(left_pos + Inches(0.35), Inches(2.5), card_w - Inches(0.7), Inches(3.9))
        tf_p = tx_p.text_frame
        tf_p.word_wrap = True
        tf_p.margin_left = tf_p.margin_top = tf_p.margin_right = tf_p.margin_bottom = 0

        p_idx = tf_p.paragraphs[0]
        p_idx.text = num
        p_idx.font.name = FONT_MONO
        p_idx.font.size = Pt(24)
        p_idx.font.bold = True
        p_idx.font.color.rgb = ACCENT

        p_h = tf_p.add_paragraph()
        p_h.text = p_title
        p_h.font.name = FONT_SANS
        p_h.font.size = Pt(18)
        p_h.font.bold = True
        p_h.font.color.rgb = COLOR_BLACK
        p_h.space_before = Pt(14)

        p_b = tf_p.add_paragraph()
        p_b.text = p_desc
        p_b.font.name = FONT_SANS
        p_b.font.size = Pt(13)
        p_b.font.color.rgb = COLOR_BLACK
        p_b.space_before = Pt(12)

    # =========================================================
    # SLIDE 5: Editorial Pullquote (Light Paper)
    # =========================================================
    s5 = prs.slides.add_slide(blank_layout)
    add_solid_background(s5, prs, COLOR_WHITE)
    add_header_group(s5, "EDITORIAL PERSPECTIVE", "Platform Authority Invariant", None)

    # Vertical Olympic Blue bar
    bar5 = s5.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1.2), Inches(2.3), Inches(0.08), Inches(3.8))
    bar5.fill.solid()
    bar5.fill.fore_color.rgb = ACCENT
    bar5.line.fill.background()

    tx5 = s5.shapes.add_textbox(Inches(1.6), Inches(2.3), Inches(10.5), Inches(3.8))
    tf5 = tx5.text_frame
    tf5.word_wrap = True
    tf5.margin_left = tf5.margin_top = tf5.margin_right = tf5.margin_bottom = 0

    p5_quote = tf5.paragraphs[0]
    p5_quote.text = "“Design systems that override host platform physics inevitably feel foreign. Judarn sets color, spatial rhythm, and typography  –  the operating system owns geometry, depth, and touch mechanics.”"
    p5_quote.font.name = FONT_SERIF
    p5_quote.font.size = Pt(28)
    p5_quote.font.bold = False
    p5_quote.font.color.rgb = COLOR_BLACK

    p5_attr = tf5.add_paragraph()
    p5_attr.text = "Judarn Design Principles"
    p5_attr.font.name = FONT_SANS
    p5_attr.font.size = Pt(16)
    p5_attr.font.bold = True
    p5_attr.font.color.rgb = COLOR_BLACK
    p5_attr.space_before = Pt(24)

    p5_role = tf5.add_paragraph()
    p5_role.text = "Section 1.1 · Platform Invariants Contract"
    p5_role.font.name = FONT_SANS
    p5_role.font.size = Pt(13)
    p5_role.font.color.rgb = COLOR_SLATE_GREY
    p5_role.space_before = Pt(4)

    # =========================================================
    # SLIDE 6: Impact Pullquote (Dark)
    # =========================================================
    s6 = prs.slides.add_slide(blank_layout)
    add_solid_background(s6, prs, COLOR_CANVAS_DARK)
    add_header_group(s6, "TYPOGRAPHY", "Body Text", None, is_dark=True)

    # Vertical Olympic Blue bar
    bar6 = s6.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1.2), Inches(2.3), Inches(0.08), Inches(3.8))
    bar6.fill.solid()
    bar6.fill.fore_color.rgb = ACCENT_ON_DARK
    bar6.line.fill.background()

    tx6 = s6.shapes.add_textbox(Inches(1.6), Inches(2.3), Inches(10.5), Inches(3.8))
    tf6 = tx6.text_frame
    tf6.word_wrap = True
    tf6.margin_left = tf6.margin_top = tf6.margin_right = tf6.margin_bottom = 0

    p6_quote = tf6.paragraphs[0]
    p6_quote.text = "“Body text is set in black on white, with lines close together so a paragraph reads as one block.”"
    p6_quote.font.name = FONT_SERIF
    p6_quote.font.size = Pt(28)
    p6_quote.font.bold = False
    p6_quote.font.color.rgb = COLOR_WHITE

    p6_attr = tf6.add_paragraph()
    p6_attr.text = "Judarn Typography Specification"
    p6_attr.font.name = FONT_SANS
    p6_attr.font.size = Pt(16)
    p6_attr.font.bold = True
    p6_attr.font.color.rgb = ACCENT_ON_DARK
    p6_attr.space_before = Pt(24)

    p6_role = tf6.add_paragraph()
    p6_role.text = "Typography contract"
    p6_role.font.name = FONT_MONO
    p6_role.font.size = Pt(13)
    p6_role.font.color.rgb = COLOR_LIGHT_MUTED
    p6_role.space_before = Pt(4)

    # =========================================================
    # SLIDE 7: Dense Tabular Data Matrix (Light Paper)
    # =========================================================
    s7 = prs.slides.add_slide(blank_layout)
    add_solid_background(s7, prs, COLOR_WHITE)
    add_header_group(s7, "HOSTS", "Package Matrix", "Hosts, distribution, and status")

    table_shape = s7.shapes.add_table(6, 5, Inches(0.8), Inches(2.2), Inches(11.733), Inches(4.4))
    table = table_shape.table

    table.columns[0].width = Inches(3.2)
    table.columns[1].width = Inches(2.6)
    table.columns[2].width = Inches(1.6)
    table.columns[3].width = Inches(2.0)
    table.columns[4].width = Inches(2.333)

    headers = ["Package Target", "Runtime", "Distribution", "Tokens", "Status"]
    for idx, title in enumerate(headers):
        cell = table.cell(0, idx)
        cell.text = title
        cell.fill.solid()
        cell.fill.fore_color.rgb = COLOR_CARD_LIGHT
        p = cell.text_frame.paragraphs[0]
        p.font.name = FONT_SANS
        p.font.size = Pt(11)
        p.font.bold = True
        p.font.color.rgb = COLOR_BLACK
        if idx == 4:
            p.alignment = PP_ALIGN.RIGHT

    data = [
        ("Apple Native (SwiftUI)", "macOS 14+ / iOS 17+", "Swift package", "Compiled", "Available", COLOR_GREEN_STATUS),
        ("Web (@judarn/ui)", "React / Tailwind v4", "npm package", "Compiled", "Available", COLOR_GREEN_STATUS),
        ("Android Compose", "Jetpack Compose", "Not published", "Not compiled", "Parked", COLOR_SLATE_GREY),
        ("Design Tokens", "Design Tokens Format 2025.10", "JSON in repository", "Source", "Available", COLOR_GREEN_STATUS),
        ("Document & Slide Starters", "Word, PowerPoint, Google", "Files in repository", "Local variant", "Available", COLOR_GREEN_STATUS),
    ]

    for row_idx, (track, env, ver, latency, status_txt, status_col) in enumerate(data, start=1):
        for col_idx in range(5):
            cell = table.cell(row_idx, col_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = _token_rgb("color.substrate.light")

        # Target
        c0 = table.cell(row_idx, 0)
        c0.text = track
        p0 = c0.text_frame.paragraphs[0]
        p0.font.name = FONT_SANS
        p0.font.size = Pt(12)
        p0.font.bold = True
        p0.font.color.rgb = COLOR_BLACK

        # Env
        c1 = table.cell(row_idx, 1)
        c1.text = env
        p1 = c1.text_frame.paragraphs[0]
        p1.font.name = FONT_SANS
        p1.font.size = Pt(12)
        p1.font.color.rgb = COLOR_SLATE_GREY

        # Ver
        c2 = table.cell(row_idx, 2)
        c2.text = ver
        p2 = c2.text_frame.paragraphs[0]
        p2.font.name = FONT_MONO
        p2.font.size = Pt(12)
        p2.font.color.rgb = COLOR_BLACK

        # Latency
        c3 = table.cell(row_idx, 3)
        c3.text = latency
        p3 = c3.text_frame.paragraphs[0]
        p3.font.name = FONT_MONO
        p3.font.size = Pt(12)
        p3.font.color.rgb = COLOR_BLACK

        # Status
        c4 = table.cell(row_idx, 4)
        c4.text = status_txt
        p4 = c4.text_frame.paragraphs[0]
        p4.font.name = FONT_SANS
        p4.font.size = Pt(11)
        p4.font.bold = True
        p4.font.color.rgb = status_col
        p4.alignment = PP_ALIGN.RIGHT

    # =========================================================
    # SLIDE 8: Key Performance Metrics / KPI Grid (Dark)
    # =========================================================
    s8 = prs.slides.add_slide(blank_layout)
    add_solid_background(s8, prs, COLOR_CANVAS_DARK)
    add_header_group(s8, "VERIFICATION", "What the Checks Cover", "Figures come from the token set and the web test suite", is_dark=True)

    metrics = [
        ("348", "COMBINATIONS", "From the dictionary, calibrated in OKLCh"),
        ("159", "COLORS", "Named in the dictionary"),
        ("15:1", "MINIMUM INK CONTRAST", "ink100 on surfaceElevated; WCAG AAA asks for 7:1"),
        ("2", "COMPILED HOSTS", "Apple and web, from one token set")
    ]

    card_m_w = Inches(2.78)
    gap_m = Inches(0.2)
    start_m = Inches(0.8)

    for idx, (val, lbl, sub) in enumerate(metrics):
        left_m = start_m + idx * (card_m_w + gap_m)
        add_card(s8, left_m, Inches(2.4), card_m_w, Inches(4.2), COLOR_DARK_CARD)

        tx_m = s8.shapes.add_textbox(left_m + Inches(0.25), Inches(2.7), card_m_w - Inches(0.5), Inches(3.6))
        tf_m = tx_m.text_frame
        tf_m.word_wrap = True
        tf_m.margin_left = tf_m.margin_top = tf_m.margin_right = tf_m.margin_bottom = 0

        p_v = tf_m.paragraphs[0]
        p_v.text = val
        p_v.font.name = FONT_MONO
        p_v.font.size = Pt(44)
        p_v.font.bold = True
        p_v.font.color.rgb = ACCENT_ON_DARK

        p_l = tf_m.add_paragraph()
        p_l.text = lbl
        p_l.font.name = FONT_SANS
        p_l.font.size = Pt(11)
        p_l.font.bold = True
        p_l.font.color.rgb = COLOR_LIGHT_MUTED
        p_l.space_before = Pt(14)

        p_s = tf_m.add_paragraph()
        p_s.text = sub
        p_s.font.name = FONT_SANS
        p_s.font.size = Pt(12)
        p_s.font.color.rgb = COLOR_WHITE
        p_s.space_before = Pt(8)

    # =========================================================
    # SLIDE 9: Technical Architecture & Code Block (Light Paper)
    # =========================================================
    s9 = prs.slides.add_slide(blank_layout)
    add_solid_background(s9, prs, COLOR_WHITE)
    add_header_group(s9, "SPECIFICATION", "Token Interface", "One token source, compiled for each host")

    # Left Narrative
    tx9_left = s9.shapes.add_textbox(Inches(0.8), Inches(2.2), Inches(5.4), Inches(4.5))
    tf9_l = tx9_left.text_frame
    tf9_l.word_wrap = True
    tf9_l.margin_left = tf9_l.margin_top = tf9_l.margin_right = tf9_l.margin_bottom = 0

    p9_h = tf9_l.paragraphs[0]
    p9_h.text = "Token Pipeline"
    p9_h.font.name = FONT_SERIF
    p9_h.font.size = Pt(20)
    p9_h.font.bold = True
    p9_h.font.color.rgb = COLOR_BLACK

    p9_desc = tf9_l.add_paragraph()
    p9_desc.text = (
        "Design tokens originate in tokens/judarn-tokens.json, which follows the Design Tokens Format Module 2025.10. "
        "A build script compiles them into Swift constants and CSS custom properties, and a check fails when the output drifts from the source."
    )
    p9_desc.font.name = FONT_SANS
    p9_desc.font.size = Pt(13)
    p9_desc.font.color.rgb = COLOR_BLACK
    p9_desc.space_before = Pt(10)

    # Right Code Block
    add_card(s9, Inches(6.6), Inches(2.2), Inches(5.933), Inches(4.5), COLOR_CARD_LIGHT)
    # Dark indicator rule
    rule_s9 = s9.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(6.6), Inches(2.2), Inches(0.06), Inches(4.5))
    rule_s9.fill.solid()
    rule_s9.fill.fore_color.rgb = ACCENT
    rule_s9.line.fill.background()

    tx9_code = s9.shapes.add_textbox(Inches(6.9), Inches(2.5), Inches(5.4), Inches(4.0))
    tf9_c = tx9_code.text_frame
    tf9_c.word_wrap = True
    tf9_c.margin_left = tf9_c.margin_top = tf9_c.margin_right = tf9_c.margin_bottom = 0

    code_text = (
        "// Judarn token excerpt\n"
        "const judarnContract = {\n"
        "  grid: { macro: 8, micro: 4 },\n"
        "  colors: {\n"
        "    substrate: \"oklch(1.000 0.000 0)\",\n"
        "    elevated:  \"oklch(0.980 0.000 0)\",\n"
        "    ink:       \"oklch(0.080 0.000 0)\",\n"
        "    accent:    \"chosen per use\"\n"
        "  },\n"
        "  authority: {\n"
        "    judarn: [\"color\", \"type\", \"grid\"],\n"
        "    native: [\"curves\", \"motion\", \"touch\"]\n"
        "  }\n"
        "};"
    )
    p_code = tf9_c.paragraphs[0]
    p_code.text = code_text
    p_code.font.name = FONT_MONO
    p_code.font.size = Pt(11.5)
    p_code.font.color.rgb = COLOR_BLACK

    # =========================================================
    # SLIDE 10: Two-Way Trade-off Comparison (Light Paper)
    # =========================================================
    s10 = prs.slides.add_slide(blank_layout)
    add_solid_background(s10, prs, COLOR_WHITE)
    add_header_group(s10, "TRADE-OFFS", "Conventional Libraries and Judarn", "What changes when the host owns geometry and touch")

    card_comp_w = Inches(5.666)
    
    # Left Card: Conventional
    add_card(s10, Inches(0.8), Inches(2.2), card_comp_w, Inches(4.5), COLOR_CARD_LIGHT)
    tx10_l = s10.shapes.add_textbox(Inches(1.15), Inches(2.5), card_comp_w - Inches(0.7), Inches(4.0))
    tf10_l = tx10_l.text_frame
    tf10_l.word_wrap = True
    tf10_l.margin_left = tf10_l.margin_top = tf10_l.margin_right = tf10_l.margin_bottom = 0

    p10_lh = tf10_l.paragraphs[0]
    p10_lh.text = "Conventional UI Libraries"
    p10_lh.font.name = FONT_SERIF
    p10_lh.font.size = Pt(18)
    p10_lh.font.bold = True
    p10_lh.font.color.rgb = COLOR_BLACK

    conv_points = [
        "Overrides native controls, so touch behavior differs from the host",
        "Applies decorative stroke borders around every card perimeter",
        "Uses one-off spacing values that break the rhythm",
        "Ties styling to large components that change often"
    ]
    for pt in conv_points:
        p_pt = tf10_l.add_paragraph()
        p_pt.text = f"–  {pt}"
        p_pt.font.name = FONT_SANS
        p_pt.font.size = Pt(12.5)
        p_pt.font.color.rgb = COLOR_SLATE_GREY
        p_pt.space_before = Pt(10)

    # Right Card: Judarn
    add_card(s10, Inches(6.866), Inches(2.2), card_comp_w, Inches(4.5), COLOR_CARD_ALT)
    tx10_r = s10.shapes.add_textbox(Inches(7.216), Inches(2.5), card_comp_w - Inches(0.7), Inches(4.0))
    tf10_r = tx10_r.text_frame
    tf10_r.word_wrap = True
    tf10_r.margin_left = tf10_r.margin_top = tf10_r.margin_right = tf10_r.margin_bottom = 0

    p10_rh = tf10_r.paragraphs[0]
    p10_rh.text = "Judarn Design System"
    p10_rh.font.name = FONT_SERIF
    p10_rh.font.size = Pt(18)
    p10_rh.font.bold = True
    p10_rh.font.color.rgb = COLOR_BLACK

    judarn_points = [
        "Leaves platform physics, curves, and haptics to the host",
        "Groups surfaces by background fill",
        "Follows an 8 pt grid with a 4 pt subgrid",
        "Compiles every host from one token source"
    ]
    for pt in judarn_points:
        p_pt = tf10_r.add_paragraph()
        p_pt.text = f"✓  {pt}"
        p_pt.font.name = FONT_SANS
        p_pt.font.size = Pt(12.5)
        p_pt.font.bold = True
        p_pt.font.color.rgb = COLOR_BLACK
        p_pt.space_before = Pt(10)

    # Save output
    os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
    props = prs.core_properties
    props.title = "Judarn Presentation Template"
    props.author = "Ruben Luthman"
    props.last_modified_by = "Ruben Luthman"
    props.subject = "16:9 starter deck set in IBM Plex with Judarn colors"
    props.comments = ""
    props.keywords = "Judarn, template"
    props.created = props.modified = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None, microsecond=0)
    prs.save(output_path)
    print(f"Successfully generated Judarn Presentation Template: {output_path}")

if __name__ == '__main__':
    repo_path = 'templates/slides/Judarn-Presentation-Template.pptx'
    build_presentation(sys.argv[1] if len(sys.argv) > 1 else repo_path)
