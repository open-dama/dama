# Dama documentation bibles

These guides are the product bibles for Dama (web, Flutter, Admin Console, Telegram ops). Written for non-technical readers with Who / What / When / Why / Where / How, step-by-step flows, and a glossary of terms.

## Word downloads
Folder: `docs/guides/downloads/`
- Dama_Complete_App_Guide.docx - master bible for all roles (includes Paid game creation, per-game board size, Free cup cash prizes, cup Stop points, Arena win rewards, the Safety fair-play tab, Cup types win and money caps, Cup types budgets with remaining and Unlimited with On/off, Official Public or Private cups, and Community format on/off)
- Dama_Play_And_Matchmaking_Guide.docx - play, queue, invites, timer, pause/resume, stop game, board size 8x8 or 10x10, and Arena win reward Safety fair-play counting, Cup types win and money caps, Cup types budgets with remaining and Unlimited, and On/off
- Dama_Competition_Formats_Guide.docx - knockout, RR, Swiss, groups+KO, arena, cup board size, paid create gate, Official Public or Private, Community format on/off, Arena win reward Safety fair-play tab and Cup types win and money caps and budgets with remaining, Unlimited, and On/off, plus Go Live / OBS Browser Sources (Part P) (if this file is locked open in Word, use `Dama_Competition_Formats_Guide_refresh.docx`)
- Dama_Wallet_Payments_And_Compliance_Guide.docx - wallet, KYC, payouts, Telegram ops, paid create money gate, and Arena win reward Cup types money caps and budgets with remaining, Unlimited, and On/off
- Dama_Host_Trust_And_Scammer_Protection_Guide.docx - host trust, phone/ID tiers, open-cup limits, locked guaranteed prizes, Arena win reward Safety fair-play and Cup types caps and budgets with remaining, Unlimited, and On/off for hosts and players, Go Live verify-before-Generate (human step by step)
- Dama_Ads_And_Admin_Ops_Guide.docx - publishers + admin console (includes Paid game creation, Player web app origin, Go Live flag notes, Official Public or Private, Events format on/off, and the Arena win reward Safety fair-play tab and Cup types win and money caps and budgets with remaining, Unlimited, and On/off)
- Dama_Ad_Marketplace_Auction_And_Reservation_Guide.docx - auction, reservation, floors, tiers, packages, agency, and the Arena win reward Safety fair-play tab and Cup types win and money caps and budgets with remaining, Unlimited, and On/off (human step by step)
- Dama_Cup_Campaign_And_Sponsor_Offers_Guide.docx - optional cup campaign, sponsor logo drag and drop, offers while the campaign is off, expiry No expiry or Length, flash weekday chips, username search for Official payer and points adjust, sponsor points, unique passes, claim, dedicated Redeem pass close-out with Scan QR and one Verify, conversion report, Official or Community prize commission toggles, permanent host and Official door QR with PNG and SVG, Social media created lists, stronger same-opponent identity, Cup campaigns child menus, list Actions, number fields with up and down arrows, and field descriptions (human step by step)
- Dama_Cup_Create_Types_Prize_Images_And_Wallet_Credit_Guide.docx - every game and cup create type, prize images as presentation only, paid create with title and entrance fee and no prize number, prize display off versus on, and when winner wallets are credited after finish

Markdown mirrors of the same names also live under `downloads/`.

## Markdown sources
Same names as `.md` in this folder.

Host trust and scammer protection (plain language): `Dama_Host_Trust_And_Scammer_Protection_Guide.md`. Ad marketplace (plain language): `Dama_Ad_Marketplace_Auction_And_Reservation_Guide.md`. Cup campaign and sponsor offers (plain language): `Dama_Cup_Campaign_And_Sponsor_Offers_Guide.md`. Cup create types, prize images, and wallet credit (plain language): `Dama_Cup_Create_Types_Prize_Images_And_Wallet_Credit_Guide.md`. Architecture detail: `docs/architecture.md`. Production deploy: `docs/ops-deploy.md`.

## How to regenerate DOCX
From repo root: `python scripts/build-dama-guide-docx.py`
If a primary `.docx` is locked by another app, the script writes `*_refresh.docx` instead.

## Note on Smart Menu sample docs
`smart-menu-sample-referance-only-frontend/` holds hospitality reference manuals. Those are not Dama. These Dama bibles are the game-platform equivalents.
