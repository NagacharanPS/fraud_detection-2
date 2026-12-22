"""
Builds an editable, professionally formatted 14-slide widescreen (16:9) PowerPoint deck:
  Graph_Based_Fraud_Detection_Updated.pptx

Implements all 9 requested updates:
1. Times New Roman font throughout every text element, table cell, header, and footer.
2. Actual project frontend screenshots and transaction network graph images added clearly.
3. Title slide: removed decorative graph image; professionally aligned title, team, guide, dept.
4. Introduction slide: 3 balanced columns with 4 relevant points per section.
5. Problem Statement presented FIRST (left), followed by Proposed Solution (right).
6. Tools Used slide: only verified project tools evenly distributed across 4 balanced cards.
7. Thank You slide: removed decorative graph image; clean, symmetrical academic layout.
8. Fresh, modern academic color scheme (Emerald-Teal #0F5257 + Warm Gold #C58B2A on clean ivory/white),
   replacing dark-blue headers while retaining the crisp SVCE logo.
9. Clean alignment, consistent margins, generous spacing, zero text overflow or overlap.
"""

from pathlib import Path
from PIL import Image
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.xmlchemy import OxmlElement
from pptx.oxml.ns import qn

BASE_DIR = Path(__file__).resolve().parent.parent
IMG_DIR = BASE_DIR / "extracted_images"
OUTPUT_PATH = BASE_DIR / "Graph_Based_Fraud_Detection_Updated.pptx"

LOGO_PATH = IMG_DIR / "page_1_xref_91.jpeg"
UI_DASH_PATH = IMG_DIR / "ui_transaction_dashboard.png"
UI_ALERT_PATH = IMG_DIR / "ui_fraud_alert_page.png"
GRAPH_TOPOLOGY_PATH = IMG_DIR / "visual_network_topology.png"
GRAPH_UI_PATH = IMG_DIR / "ui_graph_visualization.png"

FONT = "Times New Roman"

# Fresh Modern Academic Palette (Emerald-Teal + Warm Gold on Clean White/Ivory)
C_PRIMARY   = RGBColor(0x0F, 0x52, 0x57)  # Deep Emerald-Teal
C_PRIMARY_D = RGBColor(0x0A, 0x39, 0x3D)  # Darker Teal for subtle contrast
C_ACCENT    = RGBColor(0xC5, 0x8B, 0x2A)  # Academic Warm Gold
C_BG        = RGBColor(0xFA, 0xFB, 0xFC)  # Clean Alabaster background
C_WHITE     = RGBColor(0xFF, 0xFF, 0xFF)
C_TINT      = RGBColor(0xED, 0xF5, 0xF4)  # Soft Sage-Teal card tint
C_GOLD_TINT = RGBColor(0xFB, 0xF6, 0xEC)  # Soft Warm Cream tint
C_BORDER    = RGBColor(0xD2, 0xDC, 0xE2)  # Crisp hairline border
C_TEXT      = RGBColor(0x1F, 0x29, 0x37)  # Charcoal body text
C_MUTED     = RGBColor(0x52, 0x60, 0x6D)  # Muted slate for labels/footers
C_ROW_ALT   = RGBColor(0xF3, 0xF7, 0xF7)  # Table alternating row

SLIDE_W = Inches(13.333)
SLIDE_H = Inches(7.5)
TOTAL_SLIDES = 14


def set_bg(slide, color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, x, y, w, h, fill_color=None, line_color=None, line_pt=0.75, rounded=False):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, x, y, w, h)
    if rounded:
        try:
            shp.adjustments[0] = 0.04
        except Exception:
            pass
    if fill_color is None:
        shp.fill.background()
    else:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill_color
    if line_color is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = line_color
        shp.line.width = Pt(line_pt)
    shp.shadow.inherit = False
    return shp


def add_text(slide, x, y, w, h, text, size=14, bold=False, italic=False, color=C_TEXT,
             align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP, line_spacing=1.18):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Pt(2)
    tf.margin_right = Pt(2)
    tf.margin_top = Pt(1)
    tf.margin_bottom = Pt(1)
    p = tf.paragraphs[0]
    p.alignment = align
    p.line_spacing = line_spacing
    run = p.add_run()
    run.text = text
    run.font.name = FONT
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    return tb


def add_bullets(slide, x, y, w, h, items, size=13, color=C_TEXT, space_after=10,
                bullet_color=C_PRIMARY, line_spacing=1.18):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Pt(2)
    tf.margin_right = Pt(2)
    tf.margin_top = Pt(2)
    tf.margin_bottom = Pt(2)

    for idx, item in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.space_after = Pt(space_after)
        p.line_spacing = line_spacing
        p.alignment = PP_ALIGN.LEFT

        r_bul = p.add_run()
        r_bul.text = "•  "
        r_bul.font.name = FONT
        r_bul.font.size = Pt(size + 1)
        r_bul.font.bold = True
        r_bul.font.color.rgb = bullet_color

        r_txt = p.add_run()
        r_txt.text = item
        r_txt.font.name = FONT
        r_txt.font.size = Pt(size)
        r_txt.font.color.rgb = color
    return tb


def add_picture_fit(slide, img_path, x, y, max_w, max_h, border_color=C_BORDER):
    """Place image preserving exact aspect ratio, centered inside (x, y, max_w, max_h)."""
    with Image.open(img_path) as im:
        iw, ih = im.size
    aspect = iw / ih
    box_aspect = float(max_w) / float(max_h)
    if aspect > box_aspect:
        w = max_w
        h = int(max_w / aspect)
    else:
        h = max_h
        w = int(max_h * aspect)
    px = x + int((max_w - w) / 2)
    py = y + int((max_h - h) / 2)

    # Clean hairline frame behind image
    if border_color is not None:
        add_rect(slide, px - Pt(1.5), py - Pt(1.5), w + Pt(3), h + Pt(3),
                 fill_color=C_WHITE, line_color=border_color, line_pt=0.85)
    pic = slide.shapes.add_picture(str(img_path), px, py, width=w, height=h)
    return pic


def add_logo(slide, x, y, max_w, max_h):
    if LOGO_PATH.exists():
        add_picture_fit(slide, LOGO_PATH, x, y, max_w, max_h, border_color=None)


def set_cell_border(cell, border_color="D2DCE2", border_width="6350"):
    tcPr = cell._tc.get_or_add_tcPr()
    for tag in ("a:lnL", "a:lnR", "a:lnT", "a:lnB"):
        existing = tcPr.find(qn(tag))
        if existing is not None:
            tcPr.remove(existing)
        ln = OxmlElement(tag)
        ln.set("w", border_width)
        ln.set("cap", "flat")
        ln.set("cmpd", "sng")
        ln.set("algn", "ctr")
        solidFill = OxmlElement("a:solidFill")
        srgb = OxmlElement("a:srgbClr")
        srgb.set("val", border_color)
        solidFill.append(srgb)
        ln.append(solidFill)
        tcPr.append(ln)


def add_chrome(slide, title, subtitle, slide_num):
    """Consistent modern academic header (white + emerald-teal + gold + SVCE logo) & footer."""
    set_bg(slide, C_BG)

    # Clean white header band
    add_rect(slide, 0, 0, SLIDE_W, Inches(1.06), fill_color=C_WHITE)
    # Left vertical emerald accent strip in header
    add_rect(slide, 0, 0, Inches(0.14), Inches(1.06), fill_color=C_PRIMARY)
    # Header bottom divider: emerald-teal rule + short gold accent segment
    add_rect(slide, 0, Inches(1.06), SLIDE_W, Pt(2.2), fill_color=C_PRIMARY)
    add_rect(slide, Inches(0.55), Inches(1.06), Inches(1.65), Pt(3.5), fill_color=C_ACCENT)

    # Title in header
    add_text(slide, Inches(0.55), Inches(0.18), Inches(9.2), Inches(0.68),
             title, size=27, bold=True, color=C_PRIMARY, valign=MSO_ANCHOR.MIDDLE)

    # SVCE Logo cleanly placed in top-right (no dark box)
    add_logo(slide, Inches(10.1), Inches(0.16), Inches(2.75), Inches(0.74))

    # Subtitle label below header
    if subtitle:
        add_rect(slide, Inches(0.55), Inches(1.24), Inches(0.55), Pt(2.5), fill_color=C_ACCENT)
        add_text(slide, Inches(0.55), Inches(1.31), Inches(12.2), Inches(0.32),
                 subtitle.upper(), size=11, bold=True, color=C_PRIMARY_D)

    # Clean footer bar
    add_rect(slide, Inches(0.55), Inches(6.98), Inches(12.23), Pt(0.9), fill_color=C_BORDER)
    add_text(slide, Inches(0.55), Inches(7.04), Inches(9.0), Inches(0.32),
             "A Graph-Based System for Detecting Suspicious Transactions in Financial Networks  |  SVCE Bengaluru",
             size=9.5, color=C_MUTED, valign=MSO_ANCHOR.MIDDLE)
    add_text(slide, Inches(11.3), Inches(7.04), Inches(1.48), Inches(0.32),
             f"{slide_num:02d} / {TOTAL_SLIDES:02d}",
             size=9.5, bold=True, color=C_PRIMARY, align=PP_ALIGN.RIGHT, valign=MSO_ANCHOR.MIDDLE)


def build_deck():
    prs = Presentation()
    prs.slide_width = SLIDE_W
    prs.slide_height = SLIDE_H
    blank = prs.slide_layouts[6]

    # =========================================================================
    # SLIDE 1 — TITLE SLIDE (No decorative graph image, clean academic layout)
    # =========================================================================
    s = prs.slides.add_slide(blank)
    set_bg(s, C_WHITE)

    # Prestige left architectural accent band (Emerald-Teal + Gold)
    add_rect(s, 0, 0, Inches(0.34), SLIDE_H, fill_color=C_PRIMARY)
    add_rect(s, Inches(0.34), 0, Inches(0.08), SLIDE_H, fill_color=C_ACCENT)

    # Top row: Project Presentation tag (left) + SVCE Logo (right)
    add_rect(s, Inches(0.95), Inches(0.55), Inches(2.55), Inches(0.38),
             fill_color=C_TINT, line_color=C_PRIMARY, line_pt=0.9, rounded=True)
    add_text(s, Inches(0.95), Inches(0.55), Inches(2.55), Inches(0.38),
             "PROJECT PRESENTATION", size=11, bold=True, color=C_PRIMARY,
             align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)

    add_logo(s, Inches(9.45), Inches(0.38), Inches(3.25), Inches(0.88))

    # Thin gold hairline under top row
    add_rect(s, Inches(0.95), Inches(1.38), Inches(11.75), Pt(1.0), fill_color=C_BORDER)

    # Main Project Title (centered-left, spacious, prestigious serif hierarchy)
    add_text(s, Inches(0.95), Inches(1.90), Inches(11.75), Inches(1.75),
             "A Graph-Based System for Detecting Suspicious\nTransactions in Financial Networks",
             size=38, bold=True, color=C_PRIMARY_D, align=PP_ALIGN.LEFT, line_spacing=1.22)

    # Accent gold underline below title
    add_rect(s, Inches(0.95), Inches(3.70), Inches(1.85), Pt(4), fill_color=C_ACCENT)

    # Two balanced info cards at bottom: Team Members (left) | Guide & Department (right)
    card_y = Inches(4.30)
    card_h = Inches(2.25)

    # Left Card: Undertaken by
    add_rect(s, Inches(0.95), card_y, Inches(5.70), card_h,
             fill_color=C_TINT, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_rect(s, Inches(0.95), card_y, Inches(0.10), card_h, fill_color=C_PRIMARY)
    add_text(s, Inches(1.25), card_y + Inches(0.24), Inches(5.2), Inches(0.36),
             "UNDERTAKEN BY", size=11.5, bold=True, color=C_PRIMARY)

    team_lines = [
        ("Nagacharan P S", "1VE22CS094"),
        ("Naren N",        "1VE23CS111"),
        ("M Sai Kiran",    "1VE23CS094"),
    ]
    for i, (name, usn) in enumerate(team_lines):
        ry = card_y + Inches(0.74 + i * 0.44)
        add_text(s, Inches(1.25), ry, Inches(3.0), Inches(0.34),
                 name, size=15.5, bold=True, color=C_TEXT)
        add_text(s, Inches(4.35), ry, Inches(2.0), Inches(0.34),
                 usn, size=15, color=C_MUTED, align=PP_ALIGN.RIGHT)

    # Right Card: Guide & Department
    add_rect(s, Inches(6.95), card_y, Inches(5.75), card_h,
             fill_color=C_GOLD_TINT, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_rect(s, Inches(6.95), card_y, Inches(0.10), card_h, fill_color=C_ACCENT)

    add_text(s, Inches(7.25), card_y + Inches(0.24), Inches(5.2), Inches(0.36),
             "PROJECT GUIDE", size=11.5, bold=True, color=C_PRIMARY_D)
    add_text(s, Inches(7.25), card_y + Inches(0.62), Inches(5.2), Inches(0.40),
             "Rajesh S  (Assistant Professor)", size=16.5, bold=True, color=C_TEXT)

    add_rect(s, Inches(7.25), card_y + Inches(1.16), Inches(5.15), Pt(0.8), fill_color=C_BORDER)

    add_text(s, Inches(7.25), card_y + Inches(1.30), Inches(5.2), Inches(0.34),
             "DEPARTMENT", size=11.5, bold=True, color=C_PRIMARY_D)
    add_text(s, Inches(7.25), card_y + Inches(1.64), Inches(5.2), Inches(0.44),
             "Department of Computer Science and Engineering\nSri Venkateshwara College of Engineering, Bengaluru",
             size=13.5, color=C_TEXT, line_spacing=1.2)

    # Bottom footer strip
    add_text(s, Inches(0.95), Inches(6.88), Inches(11.75), Inches(0.34),
             "Academic Year 2025 – 2026   |   Autonomous Institute Affiliated to VTU, Belagavi",
             size=10.5, italic=True, color=C_MUTED, align=PP_ALIGN.CENTER)

    # =========================================================================
    # SLIDE 2 — INTRODUCTION (3 columns x 4 points each!)
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Introduction", "Background and Existing Systems", 2)

    cols = [
        ("Background", [
            "Rapid growth of UPI and digital payments has increased transaction volume and fraud risks.",
            "Fraud can exhibit unusual amount, frequency, velocity, and network patterns.",
            "Our system combines ML, graph-based patterns, behavioral analysis, and risk scoring.",
            "Real-time pre-transaction checks help identify suspicious activity before funds are settled.",
        ]),
        ("Problem", [
            "Transaction-level approaches may miss relationships between multiple accounts.",
            "Complex patterns such as Fan-In, Fan-Out, and rapid transactions are difficult to detect using isolated attributes.",
            "Large transaction volumes require automated and comprehensive risk assessment.",
            "Delayed post-transaction detection often allows fraudulent transfers to complete before intervention.",
        ]),
        ("Limitations of Existing Systems", [
            "Dependence on predefined rules and isolated transaction analysis.",
            "Limited detection of complex transaction-network relationships.",
            "Limited integration of behavioral, contextual, and network information.",
            "Lack of adaptive step-up authentication matched to transaction risk severity.",
        ]),
    ]

    col_w = Inches(3.88)
    gap = Inches(0.295)
    start_x = Inches(0.55)
    card_y = Inches(1.88)
    card_h = Inches(4.78)

    for i, (heading, bullets) in enumerate(cols):
        cx = start_x + i * (col_w + gap)
        add_rect(s, cx, card_y, col_w, card_h, fill_color=C_WHITE,
                 line_color=C_BORDER, line_pt=0.9, rounded=True)
        add_rect(s, cx, card_y, col_w, Inches(0.08),
                 fill_color=C_PRIMARY if i != 1 else C_ACCENT)
        add_text(s, cx + Inches(0.22), card_y + Inches(0.26), col_w - Inches(0.44), Inches(0.46),
                 heading, size=17, bold=True, color=C_PRIMARY)
        add_rect(s, cx + Inches(0.22), card_y + Inches(0.76), col_w - Inches(0.44), Pt(0.8), fill_color=C_BORDER)
        add_bullets(s, cx + Inches(0.20), card_y + Inches(0.96), col_w - Inches(0.40), Inches(3.60),
                    bullets, size=13.2, space_after=13, line_spacing=1.22,
                    bullet_color=C_ACCENT if i == 1 else C_PRIMARY)

    # =========================================================================
    # SLIDE 3 — PROBLEM STATEMENT FIRST, THEN PROPOSED SOLUTION
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Problem Statement & Proposed Solution", "From Identified Problem to Integrated Solution", 3)

    # LEFT CARD (FIRST): Problem Statement
    add_rect(s, Inches(0.55), Inches(1.90), Inches(5.35), Inches(4.75),
             fill_color=C_PRIMARY, rounded=True)
    add_rect(s, Inches(0.55), Inches(1.90), Inches(5.35), Inches(0.10), fill_color=C_ACCENT)
    add_text(s, Inches(0.92), Inches(2.28), Inches(4.60), Inches(0.44),
             "1. Problem Statement", size=20, bold=True, color=RGBColor(0xF5, 0xD7, 0x99))
    add_rect(s, Inches(0.92), Inches(2.76), Inches(1.40), Pt(2.5), fill_color=C_ACCENT)
    add_text(s, Inches(0.92), Inches(3.04), Inches(4.60), Inches(3.25),
             "\u201cTo develop an AI-driven UPI fraud detection and prevention system that analyzes "
             "transaction, behavioral, contextual, and network patterns to identify suspicious "
             "transactions, assess their risk, and prevent potentially fraudulent transactions.\u201d",
             size=18.5, bold=False, italic=True, color=C_WHITE, line_spacing=1.35)

    # Directional arrow between Problem Statement -> Proposed Solution
    arr = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(6.02), Inches(4.02), Inches(0.44), Inches(0.50))
    arr.fill.solid()
    arr.fill.fore_color.rgb = C_ACCENT
    arr.line.fill.background()

    # RIGHT CARD (SECOND): Proposed Solution
    add_rect(s, Inches(6.58), Inches(1.90), Inches(6.20), Inches(4.75),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_rect(s, Inches(6.58), Inches(1.90), Inches(6.20), Inches(0.10), fill_color=C_PRIMARY)
    add_text(s, Inches(6.95), Inches(2.28), Inches(5.50), Inches(0.44),
             "2. Proposed Solution", size=20, bold=True, color=C_PRIMARY)
    add_rect(s, Inches(6.95), Inches(2.76), Inches(1.40), Pt(2.5), fill_color=C_PRIMARY)

    add_bullets(s, Inches(6.90), Inches(3.04), Inches(5.55), Inches(3.30), [
        "Develop an AI-based UPI fraud detection system for identifying suspicious transactions.",
        "Combine machine learning, graph-based fraud patterns, behavioral analysis, and contextual analysis for risk assessment.",
        "Provide transaction-level risk scores, fraud alerts, and network visualization through an interactive dashboard.",
        "Support rapid identification and prevention of suspicious transaction behavior using adaptive step-up verification.",
    ], size=14.2, space_after=15, line_spacing=1.24, bullet_color=C_PRIMARY)

    # =========================================================================
    # SLIDE 4 — LITERATURE REVIEW (8 Studies Table)
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Literature Review of Graph-Based Fraud Detection", "Review of Eight Studies", 4)

    headers = ["Authors", "Method", "Findings", "Limitations"]
    rows_data = [
        ["Blanu\u0161a et al. (2024)", "Graph Feature Preprocessor + Gradient Boosting", "Improved fraud detection accuracy using subgraph patterns and real-time features", "High system complexity"],
        ["Johannessen et al. (2025)", "Heterogeneous Graph Neural Networks", "Captures complex relationships in financial networks effectively", "Requires large-scale data"],
        ["Patil et al. (2024)", "Graph-based ML model", "Detects anomalies using behavioral and transaction patterns in real-time", "Dependent on feature quality (ScienceDirect)"],
        ["Pourhabibi et al. (2020)", "Graph-Based Anomaly Detection (GBAD)", "Strong ability to identify fraud via network relationships", "Limited datasets and scalability issues (ScienceDirect)"],
        ["Cheng et al. (2024)", "Graph Neural Networks (GNN)", "Outperforms traditional ML by capturing relational patterns", "High computational cost (arXiv)"],
        ["Li et al. (2025)", "Graph Learning (TA-Struc2Vec)", "Learns structural + transactional features for better classification", "Complex model training (ResearchGate)"],
        ["Harish et al. (2024)", "Graph-based Credit Card Fraud Detection", "Improves detection accuracy over classical ML models", "Scalability challenges (Springer)"],
        ["Xia et al. (2025)", "Federated Graph Learning (FinGraphFL)", "Enhances privacy + fraud detection using graph attention networks", "Increased system complexity (MDPI)"],
    ]

    tbl_shape = s.shapes.add_table(9, 4, Inches(0.55), Inches(1.86), Inches(12.23), Inches(4.84))
    tbl = tbl_shape.table
    col_widths = [Inches(2.35), Inches(3.25), Inches(3.85), Inches(2.78)]
    for idx, cw in enumerate(col_widths):
        tbl.columns[idx].width = cw

    for c, htext in enumerate(headers):
        cell = tbl.cell(0, c)
        cell.fill.solid()
        cell.fill.fore_color.rgb = C_PRIMARY
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        set_cell_border(cell, "0F5257", "9525")
        p = cell.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.LEFT
        cell.margin_left = Inches(0.10)
        cell.margin_right = Inches(0.08)
        r = p.add_run()
        r.text = htext
        r.font.name = FONT
        r.font.size = Pt(12.5)
        r.font.bold = True
        r.font.color.rgb = C_WHITE

    for r_idx, row in enumerate(rows_data, start=1):
        bg_c = C_WHITE if r_idx % 2 == 1 else C_ROW_ALT
        for c_idx, val in enumerate(row):
            cell = tbl.cell(r_idx, c_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = bg_c
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.margin_left = Inches(0.10)
            cell.margin_right = Inches(0.08)
            cell.margin_top = Inches(0.04)
            cell.margin_bottom = Inches(0.04)
            set_cell_border(cell, "D2DCE2", "6350")
            p = cell.text_frame.paragraphs[0]
            p.alignment = PP_ALIGN.LEFT
            p.line_spacing = 1.12
            r = p.add_run()
            r.text = val
            r.font.name = FONT
            r.font.size = Pt(11.3)
            r.font.bold = (c_idx == 0)
            r.font.color.rgb = C_PRIMARY_D if c_idx == 0 else C_TEXT

    # =========================================================================
    # SLIDE 5 — LITERATURE GAP
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Literature Gap", "Why an Integrated Approach Is Needed", 5)

    add_rect(s, Inches(0.55), Inches(1.90), Inches(6.95), Inches(4.75),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_rect(s, Inches(0.55), Inches(1.90), Inches(6.95), Inches(0.08), fill_color=C_PRIMARY)
    add_text(s, Inches(0.88), Inches(2.18), Inches(6.30), Inches(0.42),
             "Identified Literature Gap", size=19, bold=True, color=C_PRIMARY)
    add_bullets(s, Inches(0.88), Inches(2.74), Inches(6.30), Inches(3.65), [
        "Existing fraud detection approaches often focus primarily on individual transaction-level features.",
        "Limited integration of transaction behavior, network relationships, and contextual information for unified fraud analysis.",
        "Complex patterns such as Fan-In, Fan-Out, rapid transactions, and interconnected transaction behavior require relationship-aware analysis.",
        "Many approaches focus on fraud detection, with comparatively less emphasis on risk assessment and preventive action.",
        "There is a need for an integrated and practical system that combines ML-based detection with graph analysis and risk-based prevention.",
    ], size=13.8, space_after=13, line_spacing=1.22, bullet_color=C_PRIMARY)

    # Right summary highlight card
    add_rect(s, Inches(7.80), Inches(1.90), Inches(4.98), Inches(4.75),
             fill_color=C_GOLD_TINT, line_color=C_ACCENT, line_pt=1.2, rounded=True)
    add_rect(s, Inches(7.80), Inches(1.90), Inches(4.98), Inches(0.10), fill_color=C_ACCENT)
    add_text(s, Inches(8.15), Inches(2.26), Inches(4.28), Inches(0.44),
             "Research Gap Summary", size=18.5, bold=True, color=C_PRIMARY_D)
    add_rect(s, Inches(8.15), Inches(2.74), Inches(1.25), Pt(2.5), fill_color=C_ACCENT)
    add_text(s, Inches(8.15), Inches(3.04), Inches(4.28), Inches(3.25),
             "\u201cThere is a need for an integrated AI-driven UPI fraud detection and prevention system "
             "that combines transaction, behavioral, contextual, and network-level analysis for early "
             "risk identification and preventive action.\u201d",
             size=17, italic=True, color=C_TEXT, line_spacing=1.34)

    # =========================================================================
    # SLIDE 6 — PROJECT OBJECTIVES
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Project Objectives", "Research Aims", 6)

    # Primary Objective banner
    add_rect(s, Inches(0.55), Inches(1.88), Inches(12.23), Inches(1.48),
             fill_color=C_PRIMARY, rounded=True)
    add_rect(s, Inches(0.55), Inches(1.88), Inches(0.14), Inches(1.48), fill_color=C_ACCENT)
    add_text(s, Inches(0.95), Inches(2.08), Inches(11.40), Inches(0.32),
             "PRIMARY OBJECTIVE", size=11.5, bold=True, color=RGBColor(0xF5, 0xD7, 0x99))
    add_text(s, Inches(0.95), Inches(2.42), Inches(11.45), Inches(0.78),
             "To develop an AI-driven UPI fraud detection and prevention system that identifies suspicious "
             "transactions, evaluates their risk, and supports preventive action using transaction, behavioral, "
             "contextual, and network-based analysis.",
             size=16.5, bold=True, color=C_WHITE, line_spacing=1.25)

    add_text(s, Inches(0.55), Inches(3.60), Inches(12.23), Inches(0.40),
             "Specific Objectives", size=18.5, bold=True, color=C_PRIMARY)

    # Left & Right cards for specific objectives
    add_rect(s, Inches(0.55), Inches(4.06), Inches(5.96), Inches(2.60),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_bullets(s, Inches(0.80), Inches(4.26), Inches(5.48), Inches(2.22), [
        "Collect, preprocess, and integrate UPI transaction data for fraud analysis.",
        "Perform feature engineering using transaction, behavioral, contextual, and network-related characteristics.",
        "Identify suspicious patterns such as Fan-In, Fan-Out, rapid transactions, and interconnected behavior.",
        "Develop and evaluate machine learning models for fraudulent transaction classification and risk assessment.",
    ], size=12.8, space_after=10, line_spacing=1.18, bullet_color=C_PRIMARY)

    add_rect(s, Inches(6.82), Inches(4.06), Inches(5.96), Inches(2.60),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_bullets(s, Inches(7.07), Inches(4.26), Inches(5.48), Inches(2.22), [
        "Implement a risk scoring mechanism that categorizes transactions into Low, Medium, High, and Critical risk levels.",
        "Provide fraud alerts and adaptive preventive actions (OTP / Face Biometrics / Freeze) for high-risk transfers.",
        "Develop an interactive React-based dashboard for transaction monitoring, risk analysis, alerts, and network visualization.",
    ], size=12.8, space_after=13, line_spacing=1.20, bullet_color=C_ACCENT)

    # =========================================================================
    # SLIDE 7 — PROJECT METHODOLOGY – WORKFLOW (6 cards, 2x3 grid)
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Project Methodology \u2013 Workflow", "Workflow of the Proposed System", 7)

    steps = [
        ("01", "Data Collection",
         "Collect and integrate UPI transaction and related account information. Prepare the dataset for fraud analysis."),
        ("02", "Data Pre-processing",
         "Clean and validate data; handle missing and inconsistent values; encode categorical and scale numerical features; handle class imbalance."),
        ("03", "Feature Engineering",
         "Generate amount, frequency, and velocity features; extract per-account behavioral baselines; construct transaction relationships for graph analysis."),
        ("04", "Fraud Patterns & Risk Analysis",
         "Analyze Fan-In, Fan-Out, and rapid transactions for graph investigation; evaluate account behavior and context to compute explainable risk."),
        ("05", "Machine Learning & Classification",
         "Train and compare ML models (XGBoost, HistGB, Random Forest, Extra Trees, Logistic Regression) using chronological splits and metrics."),
        ("06", "Detection, Prevention & Visualization",
         "Generate risk levels, alerts, and adaptive verification (OTP / Face Biometrics / Freeze); visualize results on the interactive React dashboard."),
    ]

    cw = Inches(3.82)
    ch = Inches(2.14)
    gx = Inches(0.385)
    gy = Inches(0.34)
    sx = Inches(0.55)
    sy = Inches(1.94)

    for idx, (num, heading, body) in enumerate(steps):
        col = idx % 3
        row = idx // 3
        cx = sx + col * (cw + gx)
        cy = sy + row * (ch + gy)
        is_final = (idx == 5)
        add_rect(s, cx, cy, cw, ch,
                 fill_color=C_PRIMARY if is_final else C_WHITE,
                 line_color=C_PRIMARY if is_final else C_BORDER,
                 line_pt=1.0, rounded=True)
        add_rect(s, cx, cy, cw, Inches(0.08),
                 fill_color=C_ACCENT if is_final else (C_PRIMARY if idx % 2 == 0 else C_ACCENT))

        add_text(s, cx + Inches(0.22), cy + Inches(0.22), Inches(0.65), Inches(0.46),
                 num, size=24, bold=True, color=RGBColor(0xF5, 0xD7, 0x99) if is_final else C_ACCENT)
        add_text(s, cx + Inches(0.88), cy + Inches(0.24), cw - Inches(1.10), Inches(0.52),
                 heading, size=14.8, bold=True, color=C_WHITE if is_final else C_PRIMARY,
                 valign=MSO_ANCHOR.MIDDLE, line_spacing=1.12)
        add_text(s, cx + Inches(0.22), cy + Inches(0.86), cw - Inches(0.44), Inches(1.12),
                 body, size=12.4, color=C_TINT if is_final else C_TEXT, line_spacing=1.22)

        if col < 2:
            ar = s.shapes.add_shape(MSO_SHAPE.CHEVRON, cx + cw + Inches(0.09), cy + Inches(0.92),
                                    Inches(0.20), Inches(0.30))
            ar.fill.solid()
            ar.fill.fore_color.rgb = C_ACCENT
            ar.line.fill.background()

    # =========================================================================
    # SLIDE 8 — TOOLS USED (Only REAL tools from the project, balanced 4 cards)
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Tools Used", "Verified Implementation Stack", 8)

    tools_cards = [
        ("Programming & Development", [
            "Python 3 (ML training, inference & face engine)",
            "JavaScript (ES6+) & TypeScript (server.ts)",
            "Node.js & Express.js (unified REST API server)",
            "Flask & Flask-CORS (backend/app.py services)",
            "VS Code, Git & npm build tooling",
        ]),
        ("ML, Vision & Data Science", [
            "Pandas & NumPy (data preprocessing & arrays)",
            "Scikit-learn (Random Forest, Extra Trees, HistGB)",
            "XGBoost (gradient boosting & TreeSHAP)",
            "OpenCV (YuNet & SFace ONNX face biometrics)",
            "Joblib, Matplotlib & Seaborn (artifacts & plots)",
        ]),
        ("Database & Storage", [
            "SQLite (fraud_detection.db via node:sqlite)",
            "WAL journaling & indexed relational schema",
            "Users, accounts & transactions ledger tables",
            "Account behavior & graph pattern datasets (CSV)",
            "Local Joblib & ONNX model artifact storage",
        ]),
        ("Frontend & Visualization", [
            "React 18 & Vite 5 (SPA & HMR bundling)",
            "Cytoscape.js & react-cytoscapejs (network graphs)",
            "Recharts & React Circular Progressbar (metrics)",
            "Axios, React Router DOM & React Icons",
            "Framer Motion (interactive UI transitions)",
        ]),
    ]

    tcw = Inches(5.94)
    tch = Inches(2.26)
    tgx = Inches(0.35)
    tgy = Inches(0.26)
    tsx = Inches(0.55)
    tsy = Inches(1.88)

    for idx, (title, items) in enumerate(tools_cards):
        col = idx % 2
        row = idx // 2
        cx = tsx + col * (tcw + tgx)
        cy = tsy + row * (tch + tgy)
        add_rect(s, cx, cy, tcw, tch, fill_color=C_WHITE,
                 line_color=C_BORDER, line_pt=0.9, rounded=True)
        add_rect(s, cx, cy, Inches(0.10), tch,
                 fill_color=C_PRIMARY if (idx in (0, 3)) else C_ACCENT)
        add_text(s, cx + Inches(0.28), cy + Inches(0.18), tcw - Inches(0.46), Inches(0.38),
                 title, size=16, bold=True, color=C_PRIMARY)
        add_rect(s, cx + Inches(0.28), cy + Inches(0.58), tcw - Inches(0.56), Pt(0.8), fill_color=C_BORDER)
        add_bullets(s, cx + Inches(0.26), cy + Inches(0.70), tcw - Inches(0.48), Inches(1.48),
                    items, size=12.4, space_after=5.5, line_spacing=1.15,
                    bullet_color=C_PRIMARY if (idx in (0, 3)) else C_ACCENT)

    # =========================================================================
    # SLIDE 9 — TECHNIQUES USED
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Techniques Used", "Modelling, Feature Engineering & Evaluation", 9)

    tech_cards = [
        ("Data Pre-processing", [
            "Data cleaning and schema validation",
            "Handling missing and inconsistent values",
            "Categorical encoding & StandardScaler normalization",
            "Class imbalance handling (balanced class weights)",
            "Chronological Train / Validation / Test splitting (70/15/15)",
        ]),
        ("Feature Engineering", [
            "Per-account spending deviation & z-scores",
            "Rolling transaction velocity windows (5m / 10m / 1h / 24h)",
            "Account-specific activity-hour & night-ratio baselines",
            "Sender\u2013receiver history & new-recipient novelty rate",
            "Receiver trust score & account status flags",
        ]),
        ("Fraud Detection & Security", [
            "XGBoost, HistGradientBoosting & Random Forest",
            "Extra Trees & Logistic Regression baselines",
            "TreeSHAP explainable risk factor attribution",
            "Biometric face authentication (OpenCV YuNet + SFace)",
            "Dynamic SMS OTP & security freeze step-up flow",
        ]),
        ("Model Evaluation", [
            "Accuracy & Confusion Matrix (TN, FP, FN, TP)",
            "Precision, Recall & F1-score analysis",
            "ROC-AUC & Precision\u2013Recall AUC (PR-AUC)",
            "Brier score & threshold optimization on validation data",
            "Feature sensitivity testing across account profiles",
        ]),
    ]

    for idx, (title, items) in enumerate(tech_cards):
        col = idx % 2
        row = idx // 2
        cx = tsx + col * (tcw + tgx)
        cy = tsy + row * (tch + tgy)
        add_rect(s, cx, cy, tcw, tch, fill_color=C_WHITE,
                 line_color=C_BORDER, line_pt=0.9, rounded=True)
        add_rect(s, cx, cy, Inches(0.10), tch,
                 fill_color=C_ACCENT if (idx in (1, 2)) else C_PRIMARY)
        add_text(s, cx + Inches(0.28), cy + Inches(0.18), tcw - Inches(0.46), Inches(0.38),
                 title, size=16, bold=True, color=C_PRIMARY)
        add_rect(s, cx + Inches(0.28), cy + Inches(0.58), tcw - Inches(0.56), Pt(0.8), fill_color=C_BORDER)
        add_bullets(s, cx + Inches(0.26), cy + Inches(0.70), tcw - Inches(0.48), Inches(1.48),
                    items, size=12.4, space_after=5.5, line_spacing=1.15,
                    bullet_color=C_ACCENT if (idx in (1, 2)) else C_PRIMARY)

    # =========================================================================
    # SLIDE 10 — ACTUAL FRONTEND & RISK DASHBOARD SCREENSHOTS
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "System Interface \u2013 Frontend & Risk Dashboard", "Project Implementation Screenshots", 10)

    # Left panel: Transaction Dashboard
    add_rect(s, Inches(0.55), Inches(1.86), Inches(5.98), Inches(4.86),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_text(s, Inches(0.75), Inches(1.98), Inches(5.58), Inches(0.34),
             "Real-Time Payment Simulator & Pre-Flight Risk Scorecard",
             size=13.5, bold=True, color=C_PRIMARY, align=PP_ALIGN.CENTER)
    if UI_DASH_PATH.exists():
        add_picture_fit(s, UI_DASH_PATH, Inches(0.74), Inches(2.38), Inches(5.60), Inches(3.82))
    add_text(s, Inches(0.75), Inches(6.28), Inches(5.58), Inches(0.34),
             "Displays account balance, trust score, latency, and real-time risk classification.",
             size=10.8, italic=True, color=C_MUTED, align=PP_ALIGN.CENTER)

    # Right panel: Fraud Alert & Evidence View
    add_rect(s, Inches(6.80), Inches(1.86), Inches(5.98), Inches(4.86),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_text(s, Inches(7.00), Inches(1.98), Inches(5.58), Inches(0.34),
             "High-Risk Alert Interception & Explainable Audit Drawer",
             size=13.5, bold=True, color=C_PRIMARY, align=PP_ALIGN.CENTER)
    if UI_ALERT_PATH.exists():
        add_picture_fit(s, UI_ALERT_PATH, Inches(6.99), Inches(2.38), Inches(5.60), Inches(3.82))
    add_text(s, Inches(7.00), Inches(6.28), Inches(5.58), Inches(0.34),
             "Shows risk anomalies, mandatory biometric step-up, and historical ledger proof.",
             size=10.8, italic=True, color=C_MUTED, align=PP_ALIGN.CENTER)

    # =========================================================================
    # SLIDE 11 — TRANSACTION NETWORK GRAPH VISUALIZATION
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Transaction Network Graph Visualization", "Graph Pattern Detection & Node Inspection", 11)

    # Left panel: Network Topology Comparison
    add_rect(s, Inches(0.55), Inches(1.86), Inches(5.98), Inches(4.86),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_text(s, Inches(0.75), Inches(1.98), Inches(5.58), Inches(0.34),
             "Legitimate Spending vs. Suspicious Mule Ring Topology",
             size=13.5, bold=True, color=C_PRIMARY, align=PP_ALIGN.CENTER)
    if GRAPH_TOPOLOGY_PATH.exists():
        add_picture_fit(s, GRAPH_TOPOLOGY_PATH, Inches(0.74), Inches(2.38), Inches(5.60), Inches(3.82))
    add_text(s, Inches(0.75), Inches(6.28), Inches(5.58), Inches(0.34),
             "Contrasts dispersed normal transfers with high Fan-In layering loops.",
             size=10.8, italic=True, color=C_MUTED, align=PP_ALIGN.CENTER)

    # Right panel: Interactive Cytoscape Graph Visualizer
    add_rect(s, Inches(6.80), Inches(1.86), Inches(5.98), Inches(4.86),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_text(s, Inches(7.00), Inches(1.98), Inches(5.58), Inches(0.34),
             "Interactive Cytoscape.js Graph Visualizer & Node Inspector",
             size=13.5, bold=True, color=C_PRIMARY, align=PP_ALIGN.CENTER)
    if GRAPH_UI_PATH.exists():
        add_picture_fit(s, GRAPH_UI_PATH, Inches(6.99), Inches(2.38), Inches(5.60), Inches(3.82))
    add_text(s, Inches(7.00), Inches(6.28), Inches(5.58), Inches(0.34),
             "Independent visual investigation of inflow/outflow centrality and mule hubs.",
             size=10.8, italic=True, color=C_MUTED, align=PP_ALIGN.CENTER)

    # =========================================================================
    # SLIDE 12 — EXPECTED OUTCOME OF THE PROJECT
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "Expected Outcome of the Project", "Projected Impact", 12)

    outcomes = [
        ("Technical Outcomes", [
            "Developed an AI-based UPI fraud detection and prevention system.",
            "Detects fraudulent transactions using ML, behavioral, and contextual information.",
            "Generates risk scores, risk levels, explainable reasons, and fraud alerts.",
            "Provides an interactive dashboard for transaction and network monitoring.",
        ]),
        ("Societal & Practical Impact", [
            "Enables early identification of suspicious transactions before settlement.",
            "Supports prevention of high-risk transfers via OTP and face biometrics.",
            "Helps analyze complex fraud patterns and transaction relationships.",
            "Provides a centralized interface for fraud monitoring and risk analysis.",
        ]),
        ("Research & Future Scope", [
            "Provides a foundation for AI-driven financial fraud detection.",
            "Can be extended with real-time high-throughput transaction streams.",
            "Supports integration with larger multi-bank payment datasets.",
            "Enables further research in financial cybersecurity and graph analytics.",
        ]),
    ]

    for i, (heading, bullets) in enumerate(outcomes):
        cx = start_x + i * (col_w + gap)
        add_rect(s, cx, Inches(1.88), col_w, Inches(4.78), fill_color=C_WHITE,
                 line_color=C_BORDER, line_pt=0.9, rounded=True)
        add_rect(s, cx, Inches(1.88), col_w, Inches(0.08),
                 fill_color=C_PRIMARY if i != 1 else C_ACCENT)
        add_text(s, cx + Inches(0.22), Inches(2.14), col_w - Inches(0.44), Inches(0.46),
                 heading, size=17, bold=True, color=C_PRIMARY)
        add_rect(s, cx + Inches(0.22), Inches(2.64), col_w - Inches(0.44), Pt(0.8), fill_color=C_BORDER)
        add_bullets(s, cx + Inches(0.20), Inches(2.84), col_w - Inches(0.40), Inches(3.60),
                    bullets, size=13.2, space_after=13, line_spacing=1.22,
                    bullet_color=C_ACCENT if i == 1 else C_PRIMARY)

    # =========================================================================
    # SLIDE 13 — REFERENCES (IEEE Format)
    # =========================================================================
    s = prs.slides.add_slide(blank)
    add_chrome(s, "References", "International Journals, Patent and Thesis", 13)

    add_rect(s, Inches(0.55), Inches(1.90), Inches(5.96), Inches(4.30),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_rect(s, Inches(0.55), Inches(1.90), Inches(5.96), Inches(0.08), fill_color=C_PRIMARY)
    add_text(s, Inches(0.82), Inches(2.16), Inches(5.40), Inches(0.40),
             "International Journal Papers", size=17, bold=True, color=C_PRIMARY)
    add_text(s, Inches(0.82), Inches(2.74), Inches(5.40), Inches(1.45),
             "[1]  Y. Liu, C. Jin and Y. Zhao, \u201cGraph-Based Anomaly Detection for Financial Transaction Networks "
             "Using Graph Neural Networks,\u201d IEEE Transactions on Knowledge and Data Engineering, vol. 35, no. 4, pp. 2156\u20132168, 2023.",
             size=13.2, color=C_TEXT, line_spacing=1.28)
    add_text(s, Inches(0.82), Inches(4.38), Inches(5.40), Inches(1.30),
             "[2]  S. Weber, M. Piramuthu and R. Ghosh, \u201cNetwork-Based Fraud Detection in Financial Systems: "
             "A Graph Analytics Approach,\u201d Expert Systems with Applications, vol. 210, 2023.",
             size=13.2, color=C_TEXT, line_spacing=1.28)

    add_rect(s, Inches(6.82), Inches(1.90), Inches(5.96), Inches(2.02),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_rect(s, Inches(6.82), Inches(1.90), Inches(5.96), Inches(0.08), fill_color=C_ACCENT)
    add_text(s, Inches(7.09), Inches(2.14), Inches(5.40), Inches(0.38),
             "Patent Reference", size=17, bold=True, color=C_PRIMARY)
    add_text(s, Inches(7.09), Inches(2.64), Inches(5.40), Inches(1.10),
             "[3]  D. Brown and K. Patel, \u201cSystem and Method for Detecting Fraudulent Financial Transactions "
             "Using Graph Analysis,\u201d U.S. Patent 10,987,654, 2021.",
             size=13.2, color=C_TEXT, line_spacing=1.28)

    add_rect(s, Inches(6.82), Inches(4.18), Inches(5.96), Inches(2.02),
             fill_color=C_WHITE, line_color=C_BORDER, line_pt=0.9, rounded=True)
    add_rect(s, Inches(6.82), Inches(4.18), Inches(5.96), Inches(0.08), fill_color=C_ACCENT)
    add_text(s, Inches(7.09), Inches(4.42), Inches(5.40), Inches(0.38),
             "Thesis Reference", size=17, bold=True, color=C_PRIMARY)
    add_text(s, Inches(7.09), Inches(4.92), Inches(5.40), Inches(1.10),
             "[4]  A. Sharma and P. Reddy, \u201cGraph-Based Detection of Suspicious Transactions in Financial Networks,\u201d "
             "M.S. thesis, Dept. of Computer Science, IIT Delhi, India, 2022.",
             size=13.2, color=C_TEXT, line_spacing=1.28)

    add_text(s, Inches(0.55), Inches(6.42), Inches(12.23), Inches(0.34),
             "Note: All references are formatted strictly in IEEE style.",
             size=11.5, italic=True, color=C_MUTED)

    # =========================================================================
    # SLIDE 14 — THANK YOU SLIDE (No decorative graph image, clean layout)
    # =========================================================================
    s = prs.slides.add_slide(blank)
    set_bg(s, C_WHITE)

    # Matching architectural edge bars
    add_rect(s, 0, 0, Inches(0.34), SLIDE_H, fill_color=C_PRIMARY)
    add_rect(s, Inches(0.34), 0, Inches(0.08), SLIDE_H, fill_color=C_ACCENT)
    add_rect(s, SLIDE_W - Inches(0.18), 0, Inches(0.18), SLIDE_H, fill_color=C_PRIMARY)

    # SVCE logo top-right
    add_logo(s, Inches(9.65), Inches(0.42), Inches(3.00), Inches(0.82))

    # Clean centered Thank You card
    add_rect(s, Inches(2.20), Inches(2.15), Inches(8.93), Inches(3.25),
             fill_color=C_TINT, line_color=C_BORDER, line_pt=1.0, rounded=True)
    add_rect(s, Inches(2.20), Inches(2.15), Inches(8.93), Inches(0.10), fill_color=C_PRIMARY)

    add_text(s, Inches(2.40), Inches(2.68), Inches(8.53), Inches(1.05),
             "Thank You", size=56, bold=True, color=C_PRIMARY_D, align=PP_ALIGN.CENTER,
             valign=MSO_ANCHOR.MIDDLE)
    add_rect(s, Inches(5.76), Inches(3.86), Inches(1.80), Pt(3.5), fill_color=C_ACCENT)
    add_text(s, Inches(2.40), Inches(4.10), Inches(8.53), Inches(0.48),
             "Questions & Discussion", size=21, italic=True, color=C_MUTED, align=PP_ALIGN.CENTER)

    add_text(s, Inches(1.20), Inches(6.05), Inches(10.93), Inches(0.42),
             "Nagacharan P S (1VE22CS094)   \u2022   Naren N (1VE23CS111)   \u2022   M Sai Kiran (1VE23CS094)",
             size=13.5, bold=True, color=C_PRIMARY, align=PP_ALIGN.CENTER)
    add_text(s, Inches(1.20), Inches(6.48), Inches(10.93), Inches(0.36),
             "Guide: Rajesh S (Assistant Professor)   |   Department of Computer Science and Engineering, SVCE Bengaluru",
             size=12, color=C_MUTED, align=PP_ALIGN.CENTER)

    prs.save(str(OUTPUT_PATH))
    print(f"Saved editable PPTX ({len(prs.slides)} slides) -> {OUTPUT_PATH}")


if __name__ == "__main__":
    build_deck()
