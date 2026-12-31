#!/usr/bin/env python3
"""Generate TV show partnership proposal + internal bible DOCX files.

- No em/en dashes anywhere.
- Proposal never names Open Dama (uses "the software" / "the platform").
- Internal bible is realistic about shipped vs missing capabilities.
"""
from __future__ import annotations

from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUT_DIR = Path(
    r"C:\Users\berek\Downloads\C-Projects\addismender-project\dama\apps\web\public\investor"
)

# Brand-like palette (not purple-default AI look): deep teal + warm gold + ink
TEAL = RGBColor(0x0B, 0x3D, 0x4A)
GOLD = RGBColor(0xC4, 0x7E, 0x2A)
INK = RGBColor(0x1A, 0x1A, 0x1A)
MUTED = RGBColor(0x4A, 0x55, 0x5A)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
ROW_ALT = "F3F7F8"
HEADER_BG = "0B3D4A"
ACCENT_BG = "C47E2A"


def scrub(s: str) -> str:
    return (
        s.replace("\u2014", "-")
        .replace("\u2013", "-")
        .replace("\u2018", "'")
        .replace("\u2019", "'")
        .replace("\u201c", '"')
        .replace("\u201d", '"')
    )


def set_run(run, *, size=11, bold=False, color=INK, font="Calibri"):
    run.bold = bold
    run.font.size = Pt(size)
    run.font.color.rgb = color
    run.font.name = font
    r = run._element
    rPr = r.get_or_add_rPr()
    rFonts = rPr.get_or_add_rFonts()
    rFonts.set(qn("w:ascii"), font)
    rFonts.set(qn("w:hAnsi"), font)
    rFonts.set(qn("w:eastAsia"), font)
    rFonts.set(qn("w:cs"), font)


def add_para(
    doc,
    text,
    *,
    size=11,
    bold=False,
    color=INK,
    align=WD_ALIGN_PARAGRAPH.LEFT,
    space_after=8,
    space_before=0,
):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.space_before = Pt(space_before)
    run = p.add_run(scrub(text))
    set_run(run, size=size, bold=bold, color=color)
    return p


def add_heading_bar(doc, text, *, level=1):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(16 if level == 1 else 12)
    p.paragraph_format.space_after = Pt(8)
    run = p.add_run(scrub(text))
    set_run(
        run,
        size=18 if level == 1 else 14,
        bold=True,
        color=TEAL if level == 1 else GOLD,
    )
    # bottom border
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "12")
    bottom.set(qn("w:space"), "4")
    bottom.set(qn("w:color"), "C47E2A" if level == 1 else "0B3D4A")
    pBdr.append(bottom)
    pPr.append(pBdr)
    return p


def shade_cell(cell, hex_color: str):
    tc = cell._tePr if False else cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), hex_color)
    shd.set(qn("w:val"), "clear")
    tcPr.append(shd)


def set_cell_text(cell, text, *, bold=False, color=INK, size=10, center=False):
    cell.text = ""
    p = cell.paragraphs[0]
    if center:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(scrub(text))
    set_run(run, size=size, bold=bold, color=color)


def add_table(doc, headers, rows):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    for i, h in enumerate(headers):
        set_cell_text(table.rows[0].cells[i], h, bold=True, color=WHITE, size=10, center=True)
        shade_cell(table.rows[0].cells[i], HEADER_BG)
    for r_i, row in enumerate(rows):
        for c_i, val in enumerate(row):
            set_cell_text(table.rows[r_i + 1].cells[c_i], val, size=10)
            if r_i % 2 == 1:
                shade_cell(table.rows[r_i + 1].cells[c_i], ROW_ALT)
    doc.add_paragraph()
    return table


def add_bullets(doc, items, *, size=11):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        p.paragraph_format.space_after = Pt(4)
        run = p.add_run(scrub(item))
        set_run(run, size=size, color=INK)


def add_callout(doc, title, body):
    table = doc.add_table(rows=1, cols=1)
    cell = table.rows[0].cells[0]
    shade_cell(cell, "FFF6E8")
    cell.text = ""
    p0 = cell.paragraphs[0]
    r0 = p0.add_run(scrub(title))
    set_run(r0, size=11, bold=True, color=GOLD)
    p1 = cell.add_paragraph()
    r1 = p1.add_run(scrub(body))
    set_run(r1, size=10, color=INK)
    doc.add_paragraph()


def setup_doc(title: str, subtitle: str) -> Document:
    doc = Document()
    for section in doc.sections:
        section.top_margin = Cm(1.8)
        section.bottom_margin = Cm(1.8)
        section.left_margin = Cm(1.8)
        section.right_margin = Cm(1.8)
    # Cover banner table
    banner = doc.add_table(rows=2, cols=1)
    c0 = banner.rows[0].cells[0]
    shade_cell(c0, HEADER_BG)
    c0.text = ""
    p = c0.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(scrub(title))
    set_run(r, size=22, bold=True, color=WHITE)
    c1 = banner.rows[1].cells[0]
    shade_cell(c1, ACCENT_BG)
    c1.text = ""
    p2 = c1.paragraphs[0]
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r2 = p2.add_run(scrub(subtitle))
    set_run(r2, size=11, bold=True, color=WHITE)
    doc.add_paragraph()
    return doc


def build_proposal_doc() -> Document:
    doc = setup_doc(
        "LIVE COMPETITION SOFTWARE  |  TV PARTNERSHIP PROPOSAL",
        "Confidential  |  Host + software license for satellite television",
    )

    add_para(
        doc,
        "Prepared for satellite television partners in Ethiopia. "
        "This proposal offers a ready entertainment format, an on-air host, "
        "and competition software the channel can put on air quickly. "
        "Internal product names and implementation details are withheld to protect intellectual property.",
        size=11,
        color=MUTED,
        space_after=12,
    )

    add_heading_bar(doc, "1. Executive summary")
    add_para(
        doc,
        "This is a weekly studio and outdoor entertainment program powered by competition software. "
        "The television channel owns and delivers full production end to end "
        "(studio, outdoor, edit, broadcast). "
        "We provide the host and a software license that supports fair live matches, "
        "audience participation on phones, and a new path for local businesses to appear "
        "beside the show without only buying expensive traditional ad spots.",
    )
    add_para(
        doc,
        "The channel gains a distinctive program for the dish audience, stronger social "
        "and YouTube afterlife for each episode, and measurable viewer interaction. "
        "Minimum on-air contest seats start at two players and scale to family and youth teams.",
    )

    add_heading_bar(doc, "2. The problem television and local businesses face")
    add_para(
        doc,
        "Today many Ethiopian businesses (cafes, hotels, restaurants, small companies, and young founders) "
        "struggle with the cost of attention. Social influencers and classic media buys ask for large fees "
        "while results are hard to prove. At the same time, channels need programs that feel fresh, "
        "interactive, and clip-friendly for YouTube, not only one-night linear viewing.",
    )
    add_bullets(
        doc,
        [
            "Advertisers want engaged viewers, not only estimated reach.",
            "Youth with business ideas often lack capital and a public stage.",
            "Families want shared screen time that is skill-based and respectful.",
            "Channels need shows that also grow their own YouTube channel.",
        ],
    )

    add_heading_bar(doc, "3. The solution in one line")
    add_callout(
        doc,
        "What we deliver",
        "You produce and broadcast. We host. The software supports fair live matches, "
        "home audience participation, weekly online paths into the studio, and branded "
        "competition segments local businesses can join. Episodes air on your satellite channel "
        "and can be posted on both your YouTube channel and ours.",
    )

    add_heading_bar(doc, "4. Roles (crystal clear)")
    add_table(
        doc,
        ["Party", "Responsibility"],
        [
            [
                "Television channel",
                "Full production: studio, outdoor, crew, edit, graphics, satellite broadcast, channel YouTube upload",
            ],
            [
                "Host (us)",
                "On-camera hosting for studio and outdoor segments; show flow; audience call to action",
            ],
            [
                "Software (us)",
                "Licensed competition software for fair live play, audience participation, and brand competition segments",
            ],
            [
                "Players and families",
                "Studio guests, outdoor challengers, and home participants via phone",
            ],
        ],
    )

    add_heading_bar(doc, "5. How the software helps (high level only)")
    add_para(
        doc,
        "The software is a ready competition system for live contests. "
        "It is designed so television can trust results and production can keep control of the show. "
        "Technical internals, module names, and architecture are not listed in this proposal "
        "and remain confidential intellectual property. A private demo can be arranged under NDA.",
    )
    add_bullets(
        doc,
        [
            "Fair live matches suitable for studio and outdoor television.",
            "Production-friendly control so the show can pause for ads, review, or story beats, then continue.",
            "Multiple competition styles for seasons, weeks, and special episodes.",
            "Home viewers can join the experience on their phones during the broadcast.",
            "Weekly online paths that can feed the next studio guests.",
            "Branded competition segments for cafes, hotels, restaurants, and companies.",
            "Extra sponsor presence inside the software experience, beyond classic TV spot ads.",
            "Optional branded cup campaign with unique offer passes. The Cup campaign flag starts on.",
        ],
    )
    add_para(
        doc,
        "For broadcast, the channel keeps creative control of television look and feel. "
        "The software fits a normal production workflow without requiring experimental systems.",
        color=MUTED,
        size=10,
    )

    add_heading_bar(doc, "6. Show format (attention and traffic)")
    add_para(doc, "Working episode shape (about 45 to 60 minutes, adjustable):", bold=True)
    add_table(
        doc,
        ["Block", "What happens", "Why it yields traffic"],
        [
            [
                "Cold open",
                "Outdoor or last-week clip; on-screen call to join on phones",
                "Immediate reason to engage",
            ],
            [
                "Studio match",
                "Minimum 2 players; family or youth pairs welcome",
                "Clear heroes and rivalry",
            ],
            [
                "Nation participate",
                "Home viewers take part through the software during the episode",
                "Second-screen engagement",
            ],
            [
                "Youth dream seat",
                "Young founders with ideas but low capital compete for visibility and small seed support from sponsors",
                "Social mission that drives talk and shares",
            ],
            [
                "Brand competition of the week",
                "A local business segment (cafe, hotel, company)",
                "New advertiser class for the channel ecosystem",
            ],
            [
                "Close + call to action",
                "Next week path; YouTube reminder; software call to action",
                "Return viewing and ongoing participation",
            ],
        ],
    )
    add_para(
        doc,
        "Family framing: parents and youths can sit together. Skill only (no chance gambling framing). "
        "Youth business framing: each month, selected young people with serious ideas get a stage, "
        "mentor shout-outs, and sponsor-backed starter support tied to fair competition results, "
        "not empty publicity.",
    )

    add_heading_bar(doc, "7. How the channel gains audience (TV + YouTube)")
    add_bullets(
        doc,
        [
            "Satellite: a distinctive live competition show that feels modern and fair.",
            "YouTube (channel + ours): both parties may publish the produced episode. "
            "Short clips of key moments and family reactions become share fuel.",
            "Phone loop: every episode invites viewers into the software, then back to next week's broadcast.",
            "Mid-week software activity keeps interest warm between air dates.",
            "Outdoor shoots in universities, cafes, and markets create local pride and word of mouth.",
        ],
    )
    add_callout(
        doc,
        "Short-period impact",
        "In the first contract window the channel should see: a distinct schedule asset, "
        "repeatable episode machinery, dual YouTube distribution, and a pipeline of local sponsors "
        "who cannot always afford influencer rates but can fund a featured competition moment or title moment.",
    )

    add_heading_bar(doc, "8. How this helps businesses stuck on ad costs")
    add_para(
        doc,
        "Influencer and scatter ads are expensive and fuzzy. This format opens cheaper, clearer paths:",
    )
    add_bullets(
        doc,
        [
            "Title or presenting sponsorship of the show (high visibility, one invoice story).",
            "Featured brand competition of the week inside the software and on air.",
            "Additional sponsor presence inside the software experience around key show moments.",
            "Optional cup campaign: unique offer pass, redeem report, and prize commission toggles. The Cup campaign flag starts on.",
            "Youth founder spotlight underwritten by a brand that wants association with builders.",
        ],
    )
    add_para(
        doc,
        "The channel still sells classic television spots as usual. "
        "The software adds inventory and stories your sales team can pitch beside those spots.",
        size=10,
        color=MUTED,
    )

    add_heading_bar(doc, "9. Commercial options")
    add_para(
        doc,
        "Two clean options. Production cost stays with the channel in both.",
        bold=True,
    )
    add_table(
        doc,
        [
            "Option",
            "Monthly to us",
            "Television spot ads",
            "Show title sponsorship",
            "Software competition segments and in-software brand inventory",
        ],
        [
            [
                "A  Preferred open",
                "300,000 ETB (host + software license)",
                "100% channel",
                "50% / 50% share",
                "100% us",
            ],
            [
                "B  Balanced close",
                "200,000 ETB (host + software license)",
                "100% channel",
                "50% / 50% share",
                "100% us",
            ],
            [
                "C  Simple salary",
                "300,000 ETB (host + software license)",
                "100% channel",
                "100% channel (unless separately agreed)",
                "100% us",
            ],
        ],
    )
    add_para(
        doc,
        "Contract term: 6 months first (recommended), or 12 months. "
        "Renewal based on engagement, appearance quality, YouTube performance, and revenue created. "
        "Software intellectual property, source materials, and user accounts remain ours. "
        "Episode masters may be published on the channel YouTube and on our YouTube as agreed in writing.",
    )

    add_heading_bar(doc, "10. What we need from the channel to succeed")
    add_bullets(
        doc,
        [
            "On-air and spoken call to action every episode so viewers open the software.",
            "Agreed slot and promo support across the schedule.",
            "Permission for dual YouTube posting of produced episodes.",
            "Sales introduction path for title sponsors and featured competitions.",
            "Basic shared metrics each month (reach estimate, YouTube views, participation we report).",
        ],
    )

    add_heading_bar(doc, "11. Why this is hard to copy quickly")
    add_para(
        doc,
        "A simple filmed match is easy to imitate. What is hard to copy quickly is licensed competition "
        "software that already supports fair live play, production-friendly show control, "
        "home audience participation, online paths into the studio, and brand competition segments "
        "beside the broadcast. "
        "That is why this is a software partnership, not only a hosting booking. "
        "Detailed methods stay confidential and can be demonstrated privately under NDA.",
    )

    add_heading_bar(doc, "12. Next step")
    add_para(
        doc,
        "We propose a working session to pick Option A, B, or C, lock episode count per month, "
        "and schedule a pilot block. A short pilot can prove audience response before a long lock-in. "
        "A confidential software demo is available under NDA.",
        bold=True,
    )
    add_para(
        doc,
        "Contact: Bereket Gezha Tila  |  bereketgezha@gmail.com",
        color=TEAL,
        bold=True,
    )
    add_para(
        doc,
        "Confidential. Please do not forward without permission. "
        "Do not reverse engineer or redistribute any demonstration materials.",
        size=9,
        color=MUTED,
        align=WD_ALIGN_PARAGRAPH.CENTER,
    )
    return doc


def build_bible_doc() -> Document:
    doc = setup_doc(
        "DIGITAL DAMA  |  MY PRIVATE BIBLE (MINE ONLY)",
        "DO NOT SEND  |  Owner-only operating bible  |  Not for TV channels or partners",
    )

    add_para(
        doc,
        "MINE ONLY. Private. Do not email, forward, or show this file to any television channel, "
        "sponsor, or outsider. The separate proposal file is what partners may see.",
        size=10,
        bold=True,
        color=GOLD,
    )

    add_heading_bar(doc, "A. Purpose of this bible")
    add_bullets(
        doc,
        [
            "Keep the TV deal honest against what Digital Dama can do today.",
            "Protect upside: salary or GaaS fee, app inventory, cups, sponsor share.",
            "Build country-wide exposure beyond one satellite slot.",
            "Stage decision: shipped software is enough to pilot TV; do not build optional gaps yet.",
            "List work we must do on our side (ops, content, sales), not unnecessary product rebuild.",
        ],
    )

    add_heading_bar(doc, "B. Reality check: what Digital Dama HAS today")
    add_para(doc, "Shipped and usable for a TV partnership (evidence in repo/docs):", bold=True)
    add_table(
        doc,
        ["Capability", "What it means for TV"],
        [
            ["International draughts engine (8x8 and 10x10)", "Real sport rules, not a fake board"],
            ["Server clocks, flag-fall, presets", "Watchable timed matches"],
            ["Official pause, resume, meta, bulk pause, live boards", "Production control room behavior"],
            ["PvP queue, invites, rated play, VS AI (flagged)", "Practice and challenge paths"],
            ["Spectate + QR join URL", "Home viewers can watch the board"],
            ["Live winner votes + correct voters after game", "Second-screen hook"],
            ["Official + Community (hosted) cups", "Studio season + cafe cups"],
            ["Formats: knockout, RR, Swiss, groups then KO, arena", "Episode and season shapes"],
            ["Ready lobby, check-in, forfeit, rematch, arena queue worker", "Ops for live cups"],
            ["Prize escrow / payout modes / host trust", "Trust story for prizes"],
            ["Ads: lobby tile, soft interstitial, in-match, marketplace auction/reservation, lobby takeover", "Sponsor inventory beyond TV spots"],
            ["Optional cup campaign: sponsor logo, offers while off, unique pass, redeem report (flag starts on)", "Cafe or brand cup can convert players through claim and redeem. Prize commission uses two separate toggles."],
            ["Web player, Hosting, Ads shells + Flutter mobile + Admin console", "Multi-surface delivery"],
            ["Game WS, matchmaking WS, spectate WS", "Live state for capture"],
            ["Wallets, geo payments (Chapa / manual / Paddle paths), Telegram money review", "Emerging-market money ops"],
        ],
    )

    add_heading_bar(doc, "C. Stage decision: optional gaps (DO NOT BUILD NOW)")
    add_para(
        doc,
        "Agreed after end-to-end re-check: what already ships (section B) is more than enough "
        "to run studio and outdoor TV with channel production. The items below are optional later. "
        "Do not implement them for the pilot. Do not promise them to the channel.",
        bold=True,
    )
    add_table(
        doc,
        ["Optional later (not required)", "Why we skip now", "Use instead (already enough)"],
        [
            [
                "Dedicated OBS / broadcast graphics API / chromeless show page",
                "Large build; easy to over-scope",
                "Spectate URL + SmartBoard maximize + admin/organizer live boards; channel captures browser and adds graphics",
            ],
            [
                "Mobile OS push (FCM / APNs) for talent",
                "Touches mobile stack; few studio guests",
                "In-app match/cup ready notifications + phone / WhatsApp / SMS ops list",
            ],
            [
                "TV audio fingerprint / watermark auto-sync",
                "Complex and fragile; not needed to start",
                "Host announces vote windows; on-screen timers; existing QR and join/spectate links",
            ],
            [
                "Episode/pilot metrics product + install attribution",
                "Not a launch blocker",
                "Manual pilot sheet: votes on games, cup joins, YouTube views, sponsor cash; use existing ad/host analytics where useful",
            ],
            [
                "Telegram as show / director desk",
                "Must not mix with money-review bot",
                "Admin console + organizer live boards + official pause (already built)",
            ],
            [
                "Youth seed-funding product module",
                "Legal and compliance heavy",
                "Manual dream-seat SOP + existing competition prize escrow if a sponsor funds prizes",
            ],
        ],
    )
    add_callout(
        doc,
        "Owner decision (locked)",
        "Do not build the optional gaps at this stage. Sell and operate with section B. "
        "Never invent user counts. Never promise OBS API, OS push, TV fingerprint sync, "
        "Telegram show control, or in-app youth funding.",
    )

    add_heading_bar(doc, "D. Deal stance (internal)")
    add_para(doc, "Channel produces everything. We host + license software.", bold=True)
    add_bullets(
        doc,
        [
            "Open asking package: 300,000 ETB per month (host + GaaS) + keep 100% app ads and cups + 50/50 title sponsorship.",
            "Fallback 1: keep 300,000 ETB, channel keeps all TV spots and title, we keep app/cups.",
            "Fallback 2: 200,000 to 250,000 ETB + keep app/cups + keep 50/50 title sponsorship.",
            "Never drop salary and share in the same concession.",
            "First term 6 months. Dual YouTube posting rights mandatory.",
            "Mandatory on-air QR + spoken CTA every episode.",
            "IP: Digital Dama code, trademarks, users, and in-app economy stay ours.",
        ],
    )

    add_heading_bar(doc, "E. Money map (who pays us)")
    add_table(
        doc,
        ["Lane", "Payer", "Our target share"],
        [
            ["Host + GaaS fee", "TV channel", "100% of agreed monthly"],
            ["Standard TV spot ads", "Advertisers via channel", "0% unless separately contracted"],
            ["Show title / presenting sponsor", "Brand", "50% if shared deal; more if we sourced alone"],
            ["In-app lobby / in-match / takeover", "Brand via Digital Dama Ads", "100%"],
            ["Community cup host fees and cup sponsors", "Cafes, hotels, companies", "100% (platform rules apply)"],
            ["Youth dream-seat underwriting", "CSR / brand sponsor", "Fee + on-air story; prizes via escrow"],
            ["YouTube (ours)", "Ads / sponsors later", "Ours on our channel uploads"],
        ],
    )

    add_heading_bar(doc, "F. Country-wide exposure system (our side)")
    add_para(
        doc,
        "TV is the amplifier. Digital Dama must run a national habit loop or we only rent our face.",
        bold=True,
    )
    add_heading_bar(doc, "F1. On-air to app pipeline", level=2)
    add_bullets(
        doc,
        [
            "Use existing spectate QR / join URL and cup join codes on screen every break.",
            "Host says the link or code out loud (no new episode-code product required).",
            "Point viewers to vote on the live spectate board (shipped winner votes).",
            "After episode: in-app notifications already cover match/cup ready; add WhatsApp/Telegram fan list for ops only.",
        ],
    )
    add_heading_bar(doc, "F2. During the episode (engagement jobs)", level=2)
    add_bullets(
        doc,
        [
            "Live winner vote (shipped).",
            "Optional simple prediction card announced by host (even if scored manually at first).",
            "Show on-screen software leaderboard snapshot mid-episode.",
            "Family seats: 2+ players; allow parent+youth pairs.",
            "Youth dream seat segment once per month with transparent rules.",
        ],
    )
    add_heading_bar(doc, "F3. Between episodes (habit)", level=2)
    add_bullets(
        doc,
        [
            "Mid-week Official or Community arena / Swiss qualifier; winner gets studio path.",
            "Cafe or hotel of the week cup; filmable outdoor for channel and our clips.",
            "Daily or thrice-weekly short puzzle / AI practice challenge branded to last episode.",
            "Telegram/WhatsApp broadcast list for show fans (ops, not the money bot).",
        ],
    )
    add_heading_bar(doc, "F4. Clip and social engine", level=2)
    add_bullets(
        doc,
        [
            "Same day: cut 5 to 10 clips (flag-fall, blunder, family reaction, outdoor QR rush).",
            "Post to our YouTube, Shorts, TikTok, Instagram, Telegram.",
            "Coordinate with channel social so both sides post, not compete silently.",
            "Campus ambassadors in Addis first, then regional cities.",
        ],
    )
    add_heading_bar(doc, "F5. Geographic rollout", level=2)
    add_bullets(
        doc,
        [
            "Phase 1: Addis studio + Addis outdoor.",
            "Phase 2: university road week (AAU and private campuses).",
            "Phase 3: regional city outdoor days when channel travel budget allows.",
            "Phase 4: diaspora watch guidance (spectate friendly), without fake offline promises.",
        ],
    )

    add_heading_bar(doc, "G. Episode machine (ops checklist)")
    add_table(
        doc,
        ["When", "Owner", "Tasks"],
        [
            [
                "T-7 days",
                "Us",
                "Confirm cup formats, clocks, guests, dream-seat candidate, brand cup, spectate/join QR",
            ],
            [
                "T-3 days",
                "Us + channel",
                "Rehearse browser capture of spectate URL; test official pause; QR art delivered",
            ],
            [
                "Show day",
                "Channel",
                "Produce studio and outdoor",
            ],
            [
                "Show day",
                "Us",
                "Host; trigger votes; monitor live boards; protect fairness",
            ],
            [
                "T+1 day",
                "Us",
                "Publish clips; open mid-week qualifier; send sponsor report snapshot",
            ],
            [
                "Monthly",
                "Us + channel",
                "Metrics review; renew talking points; adjust clocks and segments",
            ],
        ],
    )

    add_heading_bar(doc, "H. Product work (this stage)")
    add_para(
        doc,
        "Agreed: no new product build required to start TV. Existing stack is enough. "
        "Focus engineering time only on bugs that would break a live show night.",
        bold=True,
    )
    add_bullets(
        doc,
        [
            "NOW: zero optional gap implementation (see section C).",
            "NOW: ops rehearsal using spectate URL, official pause, live boards, votes, cups.",
            "LATER (only if pilot proves need and cash exists): optional chromeless capture page, then anything else.",
            "NEVER for pilot: OBS API, FCM/APNs push, TV fingerprint sync, Telegram director mode, youth-funding module.",
        ],
    )

    add_heading_bar(doc, "I. Sales playbook (fast money without lying)")
    add_bullets(
        doc,
        [
            "Before or during pilot: chase 1 title sponsor (bank, telecom, beverage, fintech).",
            "Every week: sell 1 featured cup to a cafe, hotel, restaurant, or company.",
            "Package sheet: Bronze cup feature, Silver cup + lobby, Gold title moment.",
            "Youth dream seat: sell as CSR to brands that want youth goodwill.",
            "Do not invent user counts. Sell process, creativity, and measurable episode actions.",
        ],
    )

    add_heading_bar(doc, "J. Risks and mitigations")
    add_table(
        doc,
        ["Risk", "Mitigation"],
        [
            ["Channel steals format after pilot", "Contract: format license terms; we keep software; short first term"],
            ["Low on-air CTA", "Written must-carry QR and host lines"],
            ["Long boring games on TV", "Force short clock presets for broadcast matches"],
            ["Prize disputes", "Use existing escrow and official pause audit trail"],
            ["Youth segment feels like empty charity", "Clear rules, sponsor capital locked, public criteria"],
            [
                "Overpromising software features",
                "Sell section B only; section C items are deferred and must not appear in channel talks",
            ],
            [
                "Building optional gaps too early",
                "Owner lock: section C and H say do not build now",
            ],
        ],
    )

    add_heading_bar(doc, "K. Metrics dashboard (renewal ammunition)")
    add_bullets(
        doc,
        [
            "Channel: estimated reach / rating if they share it; YouTube views on their upload.",
            "Ours: installs attributed to show week; votes cast; qualifier joins; cup host fees; sponsor cash.",
            "Content: clip views; share rate; outdoor attendance estimates.",
            "Renewal ask uses numbers, not vibes.",
        ],
    )

    add_heading_bar(doc, "L. Messaging rules")
    add_bullets(
        doc,
        [
            "External proposal: only high-level 'software' benefits. No product brand, no internal feature names "
            "(no live boards, pause module names, spectate, format IDs, ad surface names). Demo only under NDA. "
            "Keep Digital Dama detail inside this mine-only bible.",
            "No em dashes in client documents.",
            "No fake traction.",
            "Skill-only framing; avoid gambling language.",
        ],
    )

    add_heading_bar(doc, "M. 90-day internal plan")
    add_table(
        doc,
        ["Days", "Focus"],
        [
            [
                "1 to 14",
                "Close channel on Option A/B/C; draft sponsor one-pager; rehearse spectate capture + pause (no new builds)",
            ],
            [
                "15 to 45",
                "Pilot episodes on shipped software; clip engine; first cafe cups; vote CTA; manual metrics sheet",
            ],
            [
                "46 to 90",
                "Title sponsor push; regional outdoor once; renew using real pilot numbers",
            ],
        ],
    )

    add_heading_bar(doc, "N. One-sentence north star")
    add_para(
        doc,
        "Television pays us to host and license Digital Dama; every episode forces the country onto the software; "
        "brands and local businesses pay us because the show made attention measurable.",
        bold=True,
        color=TEAL,
    )
    add_para(
        doc,
        "Digital Dama  |  My private bible (mine only)  |  Bereket Gezha Tila  |  DO NOT DISTRIBUTE",
        size=9,
        color=MUTED,
        align=WD_ALIGN_PARAGRAPH.CENTER,
    )
    return doc


def finalize(path: Path, doc: Document) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(path))
    # scrub any dashes that sneaked in via XML
    raw = path.read_bytes()
    text = raw.decode("latin-1")
    if "\u2014" in text or "\u2013" in text:
        # docx is zip; safer re-open via zip
        import io
        from zipfile import ZIP_DEFLATED, ZipFile

        buf = io.BytesIO()
        with ZipFile(path, "r") as zin, ZipFile(buf, "w", ZIP_DEFLATED) as zout:
            for item in zin.infolist():
                data = zin.read(item.filename)
                if item.filename.endswith(".xml"):
                    t = data.decode("utf-8")
                    t = t.replace("\u2014", "-").replace("\u2013", "-")
                    data = t.encode("utf-8")
                zout.writestr(item, data)
        path.write_bytes(buf.getvalue())
    print("wrote", path, "bytes", path.stat().st_size)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    prop = OUT_DIR / "Live_Competition_Software_TV_Partnership_Proposal.docx"
    bible = OUT_DIR / "Digital_Dama_My_Private_Bible_Mine_Only.docx"
    finalize(prop, build_proposal_doc())
    finalize(bible, build_bible_doc())
    # verify no Open Dama in proposal and no em dashes
    import zipfile

    with zipfile.ZipFile(prop) as z:
        xml = b"".join(z.read(n) for n in z.namelist() if n.endswith(".xml")).decode(
            "utf-8", errors="ignore"
        )
    low = xml.lower()
    banned = [
        "open dama",
        "opendama",
        "national dama",
        "dama live",
        "digital dama",
        "skill match live",
        "wooden board",
        "international draughts",
        "draughts",
        "live boards",
        "live board",
        "official pause",
        "spectate",
        "soft interstitial",
        "lobby tile",
        "lobby takeover",
        "swiss",
        "knockout",
        "arena",
        "flag-fall",
        "flag fall",
        "browser capture",
    ]
    for b in banned:
        assert b not in low, f"proposal leaked internal term: {b}"
    import re

    assert not re.search(r"(?i)\bdama\b", xml), "proposal leaked word dama"
    assert "\u2014" not in xml and "\u2013" not in xml, "proposal has dashes"
    print("proposal name-check OK")


if __name__ == "__main__":
    main()
