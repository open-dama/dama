#!/usr/bin/env python3
"""Generate investor response pack (DOCX + PPTX + PDF) for Dire Lej / Nyle intro.

Evidence-backed from Dama Complete App Guide + product architecture.
Confidential commercial numbers are explicit [TO FILL] fields - never invented.
Output: apps/web/public/investor/
"""
from __future__ import annotations

from datetime import date
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt, RGBColor
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Inches as PInches
from pptx.util import Pt as PPt
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "apps" / "web" / "public" / "investor"
TODAY = date.today().isoformat()

PRODUCT = "Open Dama (Dama)"
FOUNDER = "Bereket Gezha Tila"
ENTITY = "IHATE"
SITE = "https://www.opendama.com"
API = "https://api.opendama.com"
ADMIN = "https://admin.opendama.com"
PACKAGE = "com.opendama.mobile"


def ensure_out() -> None:
    OUT.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# Shared content
# ---------------------------------------------------------------------------

EXEC_SUMMARY = (
    f"{PRODUCT} is a full-stack, skill-based competitive International Draughts "
    f"(10×10 FMJD / classic 8×8 capable) platform with web, Flutter mobile, Go API, "
    f"and a separate Admin Console. The product is built for commercial rollout: "
    f"rated play, tournaments (Official + Community hosting), wallet/KYC/payouts, "
    f"and a B2B brand-engagement layer (in-match + lobby ads with Auction / Reservation marketplace)."
)

BUSINESS_MODEL = [
    (
        "B2B brand sponsorship & ads (primary thesis)",
        "Companies fund an ads wallet, pay a campaign create fee, set a daily media budget, "
        "and buy attention via Standard (flat per-view) or Marketplace Auction (max bid) / "
        "Reservation (fixed rate or exclusive packages, including lobby takeover). "
        "Creatives show in eligible lobbies and live matches under server rules, frequency caps, "
        "and optional soft interstitial / rotate policies.",
    ),
    (
        "Competition hosting (Community + Official)",
        "Player organizers create Community cups (host fee by Ethiopia vs global pricing). "
        "Formats include knockout, Swiss, groups→knockout, round robin, and Arena "
        "(including unlimited / high-ceiling seats). Official cups are platform-operated. "
        "Paid cups support place-percent, share-score, and dual-purse prize modes with "
        "dispute window + settle. When the admin Free cup cash prizes flag is on, a free "
        "cup may also lock a real cash prize while players still join free. "
        "Paid game creation is an admin flag, default off: when off, newly created "
        "Official and Community cups are forced to free entry. Each cup stores its own "
        "board size, 8x8 or 10x10, without changing the global FMJD default. "
        "A cup Stop ends the live game and does not award cup standings or arena points. "
        "An optional cup campaign can sit on an Official or Community cup. The Cup campaign flag starts on. "
        "Players join and play as today, then claim a unique sponsor offer pass. The host or admin marks that pass used. "
        "Host or admin can upload the sponsor logo, prepare offers while the campaign is still off, and set offer expiry as length plus hours, days, weeks, or months. "
        "Sponsor points stay non-cash and never enter the wallet. Official and Community prize commission flags start off.",
    ),
    (
        "Player engagement & skill play (consumer loop)",
        "Guest VS-AI practice → Google sign-in → rated matchmaking / invites → spectate, "
        "friends/DMs, leaderboards. Match clocks, pause policy, XP/rating rewards are "
        "admin-configured. Pure strategy - no gambling RNG.",
    ),
    (
        "Payments & compliance rails",
        "Wallet top-up (provider checkout + manual bank receipt review), KYC (phone / ID), "
        "payouts, dual-actuator Admin + Telegram ops review. Host trust gates for paid / "
        "guaranteed-prize cups, including funded free Community cups that lock a guarantee. "
        "Cash features fail closed when policy incomplete.",
    ),
]

HOW_SPONSORSHIP_WORKS = [
    "Publisher opens Ads dashboard (/ads), funds ads wallet.",
    "Places required map pin (geo pricing / targeting).",
    "Creates campaign: pays create fee; sets title, creative type, required daily spend cap.",
    "Buying type: Auction (max bid ≥ floor) or Reservation (rate ≥ floor or package) when marketplace on; Standard when off.",
    "Uploads device creatives; sets schedule; activates for serve.",
    "Server serves creatives into lobby tile and/or in-match timed breaks under eligibility + viewer/session frequency caps.",
    "Optional Phase B soft interstitial (admin opt-in) and Phase C lobby_takeover packages for premium certainty.",
    "Publisher reviews analytics / invoices; buying fields lock after create.",
    "Optional cup campaign (flag starts on): host or admin prepares offers on a cup, players claim a unique pass, and redeem is marked used in Dama. Sponsor logo uploads by drag and drop. Official commission applies only when a brand funds an Official prize. Community commission applies when a host funds a Community prize.",
]

STACK_EVIDENCE = [
    f"Web player: Next.js - {SITE}",
    f"API: Go (engine, GraphQL, REST, WebSockets) - {API}",
    f"Admin Console: Next.js - {ADMIN}",
    f"Mobile: Flutter - package {PACKAGE}",
    "Live play: server-authoritative draughts engine + dual clocks over WebSockets",
    "Data: Postgres migrations (platform settings / chrome fail-closed), Redis, Supabase Auth (Google)",
    "Product bible: docs/guides/Dama_Complete_App_Guide.md (+ Ads / Marketplace / Competition / Wallet / Host Trust / Cup Campaign guides)",
]

TRACTION_FILL = [
    "[TO FILL] Current monthly revenue (ETB / USD) and mix (ads vs host fees vs other)",
    "[TO FILL] Paying advertisers / brand pilots to date (names if disclosable)",
    "[TO FILL] Registered players, MAU, matches played, cups hosted (last 30/90 days)",
    "[TO FILL] Conversion: guest → signed-in → wallet funded → enrolled cup / ads create",
    "[TO FILL] Waitlist / LOIs / enterprise conversations in Addis Ababa",
]

FUNDING_FILL = [
    "[TO FILL] Round type (pre-seed / seed) and amount sought",
    "[TO FILL] Use of funds (GTM Ethiopia enterprises, ops/compliance, mobile store polish, runway months)",
    "[TO FILL] Proposed instrument (SAFE / equity %) and key terms",
    "[TO FILL] Existing capital / sweat equity / prior commitments",
    "[TO FILL] 12-18 month milestones tied to capital",
]

WHY_NOW = [
    "Product is already built across web, mobile, API, admin - not a slide-ware MVP.",
    "B2B capture path does not depend solely on risky consumer ad spend; brands pay for placements and hosted competitions.",
    "Skill-based draughts reduces gambling / brand-safety risk vs chance-based gaming.",
    "Ethiopia mid-to-large enterprise density (email thesis: 42,049+ firms; 19,100+ HQ Addis) is an immediate sponsorship TAM narrative - validate with your source appendix.",
]


# ---------------------------------------------------------------------------
# DOCX
# ---------------------------------------------------------------------------

def build_docx(path: Path) -> None:
    doc = Document()
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)

    def h(text: str, level: int = 1) -> None:
        doc.add_heading(text, level=level)

    def p(text: str, bold: bool = False) -> None:
        para = doc.add_paragraph()
        run = para.add_run(text)
        run.bold = bold

    def bullets(items: list[str]) -> None:
        for item in items:
            doc.add_paragraph(item, style="List Bullet")

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = title.add_run(f"{PRODUCT} - Investor Briefing Pack")
    r.bold = True
    r.font.size = Pt(20)

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub.add_run(
        f"Prepared for Dire Lej Studios / Nyle Investment Group\n"
        f"From {FOUNDER}, Founder & System Architect, {ENTITY}\n"
        f"Date: {TODAY}\nConfidential - for evaluation only"
    )

    h("1. Cover letter response (what you asked for)")
    p(
        "Thank you for the interest in learning more. This pack answers your four diligence "
        "areas with product evidence from the shipped Open Dama system, plus clear placeholders "
        "for confidential commercial figures that should be completed before or during a call."
    )
    bullets(
        [
            "Business model (and revenue status placeholders)",
            "Users, commercial traction, brand partnerships (evidence + [TO FILL])",
            "Funding requirements and proposed investment terms ([TO FILL])",
            "How competitive gaming + sponsorship / ads marketplace works (end-to-end)",
            "Product surfaces / demo walkthrough checklist",
        ]
    )

    h("2. Executive summary")
    p(EXEC_SUMMARY)
    p(
        f"Live surfaces: Player web {SITE} · API {API} · Admin {ADMIN} · Mobile package {PACKAGE}."
    )

    h("3. Business model")
    for title_bm, body in BUSINESS_MODEL:
        h(title_bm, 2)
        p(body)
    h("Revenue status", 2)
    p(
        "Platform code and ops rails for create fees, host fees, impression pricing, "
        "wallets, receipts, and payouts are implemented. Reported revenue should come from "
        "your finance exports - not invented for this pack:",
        bold=False,
    )
    bullets(TRACTION_FILL[:1])

    h("4. Competitive gaming model (how it works)")
    bullets(
        [
            "Core game: International draughts - server-authoritative engine, dual clocks, rated/unrated modes.",
            "Discovery: VS-AI (guest practice), Find match queue, invites/challenges, spectate.",
            "Official tournaments: admin-created cups; enroll/check-in/Ready; brackets or arena.",
            "Community hosting: player organizers create cups, pay host fee, share link/QR, start, manage formats.",
            "Formats: knockout, Swiss, groups→knockout (auto knockout after groups), round robin, Arena.",
            "Prize settlement: place %, share-score, dual purse; dispute window; host trust for paid/guaranteed prizes. Free join can still pay a locked cash prize when the admin Free cup cash prizes flag is on. Paid game creation off forces new cups to free entry. Cup board size is 8x8 or 10x10 per cup. A cup Stop does not award cup points.",
            "Fairness: clients display; server owns rules, clocks, money transitions; cash fail-closed.",
        ]
    )

    h("5. Sponsorship & brand engagement model (how it works)")
    p("End-to-end publisher path:", bold=True)
    bullets(HOW_SPONSORSHIP_WORKS)
    p(
        "This is the B2B capture engine referenced in outreach: enterprises become paying sponsors "
        "via campaigns and/or hosted branded competitions - not only consumer advertising spend."
    )

    h("6. Existing users, commercial traction, brand partnerships")
    p("Product evidence (shipped capability):", bold=True)
    bullets(STACK_EVIDENCE)
    p("Commercial metrics to attach from your dashboards / CRM:", bold=True)
    bullets(TRACTION_FILL)

    h("7. Funding requirements and proposed investment terms")
    p(
        "These fields are intentionally blank in the repo-derived pack so we do not invent "
        "valuation or ask amounts:"
    )
    bullets(FUNDING_FILL)

    h("8. Why this aligns with African IP / Dire Lej Studios")
    bullets(
        [
            "African cultural game (dama / draughts) as IP substrate - skill, heritage, exportable competition format.",
            "Creator / organizer economy: Community hosts brand cups; publishers run creatives; platform takes transparent fees.",
            "Brand-safe positioning: pure strategy competition; KYC/host-trust rails for cash features.",
            "Built in Addis Ababa with Ethiopia-first payment geo (Ethiopia vs global fee catalogs) and global diaspora expansion path.",
        ]
    )
    bullets(WHY_NOW)

    h("9. 60-second / 10-minute demo script")
    h("60-second private walkthrough", 2)
    bullets(
        [
            "0-15s: Play home board (2D/3D) + guest AI or live clocked match.",
            "15-30s: Tournaments hub Official | Community; open a cup lobby Ready flow.",
            "30-45s: Ads dashboard - create fee, marketplace Auction vs Reservation, geo pin.",
            "45-60s: Admin Progression / payments glance - clocks, marketplace floors, receipt ops.",
        ]
    )
    h("10-minute intro agenda", 2)
    bullets(
        [
            "2 min: Founder + problem (brand CAC + African competitive entertainment).",
            "3 min: Live product demo (play → cup → ads).",
            "3 min: Business model & Ethiopia enterprise sponsorship wedge.",
            "2 min: Traction numbers + raise ask (filled [TO FILL] sheet) + next step.",
        ]
    )

    h("10. Materials checklist for follow-up email")
    bullets(
        [
            "This briefing DOCX",
            "Pitch deck PPTX + PDF (same folder)",
            "[TO FILL] One-pager financial snapshot (revenue, burn, runway)",
            "[TO FILL] Cap table / prior notes if any",
            "Optional: staging credentials or recorded Loom demo",
        ]
    )

    h("11. Source of truth (internal)")
    bullets(
        [
            "docs/guides/Dama_Complete_App_Guide.md",
            "docs/guides/Dama_Ad_Marketplace_Auction_And_Reservation_Guide.md",
            "docs/guides/Dama_Competition_Formats_Guide.md",
            "docs/guides/Dama_Wallet_Payments_And_Compliance_Guide.md",
            "docs/guides/Dama_Host_Trust_And_Scammer_Protection_Guide.md",
            "docs/ops-deploy.md (opendama.com production topology)",
        ]
    )

    p(
        f"\n - {FOUNDER}\nFounder & System Architect, {ENTITY}\n{SITE}"
    )
    doc.save(path)


# ---------------------------------------------------------------------------
# PPTX
# ---------------------------------------------------------------------------

def _set_run(run, size=18, bold=False, color=(20, 20, 20)) -> None:
    run.font.size = PPt(size)
    run.font.bold = bold
    run.font.color.rgb = RGBColor(*color)
    run.font.name = "Calibri"


def _add_bullets(tf, lines: list[str], size: int = 16) -> None:
    for i, line in enumerate(lines):
        if i == 0 and tf.text == "":
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()
        p.text = line
        p.level = 0
        for run in p.runs:
            _set_run(run, size=size)


def build_pptx(path: Path) -> None:
    prs = Presentation()
    prs.slide_width = PInches(13.333)
    prs.slide_height = PInches(7.5)

    def blank():
        return prs.slides.add_slide(prs.slide_layouts[6])

    def title_box(slide, text: str, top=0.4, size=32):
        box = slide.shapes.add_textbox(PInches(0.6), PInches(top), PInches(12.1), PInches(1.0))
        tf = box.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = text
        _set_run(p.runs[0], size=size, bold=True)

    def body_box(slide, lines: list[str], top=1.5, size=17):
        box = slide.shapes.add_textbox(PInches(0.7), PInches(top), PInches(12.0), PInches(5.5))
        tf = box.text_frame
        tf.word_wrap = True
        _add_bullets(tf, lines, size=size)

    # 1 title
    s = blank()
    title_box(s, f"{PRODUCT}", top=2.2, size=40)
    box = s.shapes.add_textbox(PInches(0.7), PInches(3.3), PInches(12), PInches(2))
    tf = box.text_frame
    tf.paragraphs[0].text = (
        "Skill-based African competitive gaming + B2B brand engagement SaaS\n"
        f"Investor intro pack for Dire Lej / Nyle · {TODAY}\n"
        f"{FOUNDER} · {ENTITY} · {SITE}"
    )
    for run in tf.paragraphs[0].runs:
        _set_run(run, size=18)

    # 2 problem
    s = blank()
    title_box(s, "The opportunity")
    body_box(
        s,
        [
            "Brands in Ethiopia need safer, measurable digital engagement than risky consumer-ad only models.",
            "African cultural competition (dama/draughts) is under-digitized as a modern esport + sponsor substrate.",
            "Enterprises want hosted competitions + in-product placements with compliance rails.",
            "Immediate narrative TAM: mid-to-large formal firms competing for digital acquisition (cite your 42k / 19.1k Addis figures in appendix).",
        ],
    )

    # 3 solution
    s = blank()
    title_box(s, "Solution: Open Dama")
    body_box(
        s,
        [
            "Full product: Web + Flutter + Go API + Admin - already built for commercial rollout.",
            "Skill-only International Draughts with rated play, invites, spectate, dual clocks.",
            "Official + Community tournament hosting (formats, prizes, host trust / KYC).",
            "B2B ads marketplace: Auction & Reservation + lobby/in-match placements.",
            "Wallet, receipts, payouts, Telegram ops - money ops fail-closed.",
        ],
    )

    # 4 product map
    s = blank()
    title_box(s, "Product map (shipped)")
    body_box(
        s,
        [
            f"Player web: {SITE}",
            f"Mobile: Flutter ({PACKAGE})",
            f"API realtime: {API}",
            f"Admin console: {ADMIN}",
            "Play · Tournaments · Hosting (/events) · Ads (/ads) · Wallet/KYC · Admin ops",
        ],
    )

    # 5 business model
    s = blank()
    title_box(s, "Business model")
    body_box(
        s,
        [
            "1) Brand ads & sponsorship packages (create fees + media budgets; Auction/Reservation).",
            "2) Community host fees + Official competition operations.",
            "3) Engagement loop: practice → rated play → cups → brand moments.",
            "4) Compliance-ready cash rails support paid competitions without gambling RNG.",
            "Revenue figures: [TO FILL] from finance - do not invent.",
        ],
    )

    # 6 how sponsorship works
    s = blank()
    title_box(s, "How sponsorship / ads work")
    body_box(s, [f"• {x}" for x in HOW_SPONSORSHIP_WORKS], size=14)

    # 7 how gaming works
    s = blank()
    title_box(s, "How competitive gaming works")
    body_box(
        s,
        [
            "Server-authoritative draughts engine + dual clocks (flag-fall).",
            "Matchmaking queue & invites; spectate live games.",
            "Cups: knockout / Swiss / groups→knockout / round robin / Arena.",
            "Prizes: place %, share-score, dual purse; dispute window then settle.",
            "Host trust badges & KYC gates for paid / guaranteed prize cups.",
        ],
    )

    # 8 traction
    s = blank()
    title_box(s, "Traction & partnerships")
    body_box(s, ["Product evidence:"] + [f"• {x}" for x in STACK_EVIDENCE[:6]] + ["", "Commercial [TO FILL]:"] + [f"• {x}" for x in TRACTION_FILL], size=14)

    # 9 ask
    s = blank()
    title_box(s, "The ask")
    body_box(s, [f"• {x}" for x in FUNDING_FILL] + ["", "Goal: strategic partner who values craft + African market scale."], size=16)

    # 10 demo + close
    s = blank()
    title_box(s, "Next step")
    body_box(
        s,
        [
            "10-minute intro or 60-second private demo this week.",
            "Walkthrough: Play board → cup lobby → ads marketplace → admin ops.",
            f"Contact: {FOUNDER} · {ENTITY}",
            f"{SITE}",
        ],
    )

    prs.save(path)


# ---------------------------------------------------------------------------
# PDF (landscape pitch + portrait briefing appendix pages)
# ---------------------------------------------------------------------------

def build_pdf(path: Path) -> None:
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "T",
        parent=styles["Heading1"],
        fontSize=22,
        alignment=TA_CENTER,
        spaceAfter=12,
        textColor=colors.HexColor("#1a1a1a"),
    )
    h2 = ParagraphStyle(
        "H2",
        parent=styles["Heading2"],
        fontSize=14,
        spaceBefore=10,
        spaceAfter=6,
        textColor=colors.HexColor("#222222"),
    )
    body = ParagraphStyle(
        "B",
        parent=styles["BodyText"],
        fontSize=10,
        leading=14,
        alignment=TA_JUSTIFY,
        spaceAfter=6,
    )
    bullet = ParagraphStyle(
        "Bu",
        parent=styles["BodyText"],
        fontSize=10,
        leading=13,
        leftIndent=12,
        spaceAfter=3,
    )

    doc = SimpleDocTemplate(
        str(path),
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"{PRODUCT} Investor Pack",
        author=FOUNDER,
    )
    story = []

    def add_bullets(items: list[str]) -> None:
        for it in items:
            story.append(Paragraph(f"• {it}", bullet))

    story.append(Paragraph(f"{PRODUCT} - Investor Briefing Pack", title_style))
    story.append(
        Paragraph(
            f"For Dire Lej Studios / Nyle Investment Group<br/>"
            f"{FOUNDER}, Founder & System Architect, {ENTITY}<br/>"
            f"{TODAY} · Confidential",
            ParagraphStyle("C", parent=body, alignment=TA_CENTER),
        )
    )
    story.append(Spacer(1, 8))
    story.append(Paragraph("Executive summary", h2))
    story.append(Paragraph(EXEC_SUMMARY, body))
    story.append(Paragraph(f"Surfaces: {SITE} · {API} · {ADMIN} · {PACKAGE}", body))

    story.append(Paragraph("Business model", h2))
    for t, b in BUSINESS_MODEL:
        story.append(Paragraph(f"<b>{t}</b>", body))
        story.append(Paragraph(b, body))

    story.append(Paragraph("How competitive gaming works", h2))
    add_bullets(
        [
            "Server-authoritative draughts + dual clocks; rated matchmaking & invites.",
            "Official + Community cups; multiple formats including Arena.",
            "Prize modes with dispute window; host trust / KYC for cash features.",
            "Pure skill - no gambling RNG.",
        ]
    )

    story.append(Paragraph("How sponsorship / ads marketplace works", h2))
    add_bullets(HOW_SPONSORSHIP_WORKS)

    story.append(Paragraph("Traction & partnerships", h2))
    story.append(Paragraph("<b>Shipped product evidence</b>", body))
    add_bullets(STACK_EVIDENCE)
    story.append(Paragraph("<b>Commercial figures to attach</b>", body))
    add_bullets(TRACTION_FILL)

    story.append(Paragraph("Funding ask ([TO FILL])", h2))
    add_bullets(FUNDING_FILL)

    story.append(Paragraph("Why now / alignment", h2))
    add_bullets(WHY_NOW)

    story.append(Paragraph("Demo agenda", h2))
    add_bullets(
        [
            "60s: board → cup → ads → admin glance",
            "10 min: problem, live demo, model, ask, next step",
        ]
    )

    story.append(Spacer(1, 12))
    story.append(
        Paragraph(
            f" - {FOUNDER}<br/>Founder & System Architect, {ENTITY}<br/>{SITE}",
            body,
        )
    )

    doc.build(story)


def scrub_dashes_in_pptx(path: Path) -> None:
    """python-pptx slide masters ship en-dash bullets; replace with ASCII hyphen."""
    import io
    from zipfile import ZIP_DEFLATED, ZipFile

    buf = io.BytesIO()
    with ZipFile(path, "r") as zin, ZipFile(buf, "w", ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename.endswith(".xml"):
                text = data.decode("utf-8")
                text = text.replace("\u2014", "-").replace("\u2013", "-")
                data = text.encode("utf-8")
            zout.writestr(item, data)
    path.write_bytes(buf.getvalue())


def main() -> None:
    ensure_out()
    docx_path = OUT / "OpenDama_Investor_Briefing_DireLej.docx"
    pptx_path = OUT / "OpenDama_Pitch_Deck_DireLej.pptx"
    pdf_path = OUT / "OpenDama_Investor_Briefing_DireLej.pdf"
    build_docx(docx_path)
    build_pptx(pptx_path)
    scrub_dashes_in_pptx(pptx_path)
    build_pdf(pdf_path)
    readme = OUT / "README.txt"
    readme.write_text(
        "\n".join(
            [
                "Open Dama - investor materials for Dire Lej / Nyle follow-up",
                f"Generated: {TODAY}",
                "",
                "Files:",
                f"- {docx_path.name}  Full written response covering all diligence questions",
                f"- {pptx_path.name} Pitch deck slides",
                f"- {pdf_path.name}  PDF briefing (same substance as DOCX)",
                "",
                "IMPORTANT: Fill every [TO FILL] field (revenue, users, partnerships, raise terms)",
                "before sending. Those numbers are intentionally not invented from the codebase.",
                "",
                f"Public URL path after deploy: /investor/{docx_path.name}",
                f"Local folder: {OUT}",
            ]
        ),
        encoding="utf-8",
    )
    print("Wrote:")
    for p in (docx_path, pptx_path, pdf_path, readme):
        print(f"  {p} ({p.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
