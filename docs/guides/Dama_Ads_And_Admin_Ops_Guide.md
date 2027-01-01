# Dama - Ads Publisher and Admin Ops Bible
Publishers and Platform Operators

Non-technical. Who / What / When / Why / Where / How.

## Part A - Ads publisher bible

### Who / What / When / Why / Where
Who: Signed-in Ads shell users
What: Create and schedule in-match campaigns
When: After wallet can pay create fee
Why: Self-serve advertising into eligible live games
Where: `/ads/*`, Flutter Publisher shell

### Create campaign steps
1. Open Ads Dashboard
2. Campaigns -> Create
3. Place the **required map pin** (geo pricing and targeting). When marketplace is on, pricing shows floor, advertiser level, daily media minimum, packages (if unlocked), and agency option.
4. Pay database create fee from wallet (amount depends on geo; create fails if balance is insufficient). This is a one-time fee, not the daily spend cap. Marketplace may also apply level create-fee rules, agency uplift, and package flight fee.
5. Title + creative type + **required daily spend cap** (must be greater than zero; caps daily impression spend in wallet currency). When marketplace is on, daily cap must meet your advertiser level minimum.
6. **Buying type** when marketplace is on: choose **Auction** (max bid per view at or above floor) or **Reservation** (reserved rate at or above floor, or pick a package). Standard (legacy) create is blocked while marketplace is on. When marketplace is off, create stays Standard (flat unit cost).
7. After create succeeds, the campaign detail opens immediately with device creatives / media upload first (then title, status, schedule) so creatives can be attached without hunting the row. Marketplace buying fields are **locked** after create (buying summary on detail).
8. Upload media: thumbnail/gallery as today, plus **device creatives** (desktop / tablet / mobile) when `ad_runtime_chrome` viewport keys are complete. Per-slot aspect labels come from DB (`viewport_*_ratio_label`; typically 16:9 / 4:3 / 9:16). Per slot: drag-drop or pick image/video. Fill all three or only the sizes you need; each size plays only on that screen.
9. Schedule: first show, interval, period impression caps, optional non-skippable within admin bounds
10. Set servable status (Draft / Active / Paused / Archived) from the detail form or bulk row selection
11. Save

First-day plain bible: term cards (what / why / advantage / difference), full buying-types chapter, FAQ, cheat sheet: `Dama_Ad_Marketplace_Auction_And_Reservation_Guide` (start at Section 4 for Standard vs Auction vs Reservation).

### Campaigns table
- Status column, impressions/clicks/reach, daily spend cap, View, and row actions (including **Delete** when the campaign has zero impressions and zero clicks; otherwise archive)
- Web: OpsDataTable selection checkboxes + bulk status apply. Flutter: expandable cards with the same select / bulk status / delete / upload actions
- Create fee is never refunded on delete

### Manual transfer (Ethiopia payment route only)

Wallet and Receipts do not embed the bank-transfer form. ET geo users open the dedicated Manual Transfer page (nav + CTA). Outside Ethiopia, Manual Transfer is hidden; Paddle/card top-up stays on Wallet.
- Shown only when `GET /payments/route` resolves to `manual_transfer` (domestic geo). Outside Ethiopia, Paddle/card checkout on Wallet; Manual Transfer nav and pages stay hidden.
- Dedicated pages: `/transfer`, `/ads/transfer`, `/events/transfer` (web + Flutter shells). Receipts stays list-only with a CTA into Manual Transfer when the route is manual.
- Banks list + amount + receipt screenshot upload; admin reviews receipts as today.

### Day to day
- Pause/close; reopen only if not auto-closed
- Read analytics (impressions, clicks, CTR, spend)
- Nested wallet / Manual Transfer (ET) / receipts / transactions / payout
- Download invoice PDF

### Cannot
- Edit global ad playback defaults
- Force serve when eligibility fails
- Moderate all publishers without admin permission

## Part B - Admin ads runtime and marketplace
Who: Admins with ads / progression permissions
Where: Admin -> Product and growth -> Ads (runtime + campaign buying summary); Admin -> Progression (marketplace money settings)
What:
- Global playback policy, bounds, console campaign overrides
- **Lobby tile rotation** (separate from in-match): on/off + rotate interval seconds. While a player stays on home/lobby and the tab/app is visible, the single lobby tile re-serves on that interval (one ad at a time, not a full-screen interrupt). Rotation pauses when backgrounded.
- **Viewer frequency caps** (lobby + in-match): same campaign per hour/day/session, same placement per hour/day/session, min seconds between any two shows for that viewer. Session uses the browser/app session key. Campaign caps apply across lobby and in-match. Zero disables that cap.
- Marketplace on/off; Auction / Reservation; default buying type
- Floors (base / Ethiopia / global), peak and optional dynamic floor
- Placement / viewport multipliers; agency percent; audience premium; optional impression wallet settle (default off)
- Advertiser levels (spend mins, unlocks, create-fee multiplier, list multiplier)
- Packages catalog (fixed rate, flight fee, exclusive, placement, min level)
- Ads console read-only **Buying summary** (buying type, bid/reserved per view, package, tier, agency)

Human step-by-step marketplace bible: `Dama_Ad_Marketplace_Auction_And_Reservation_Guide`.

## Part C - Admin console bible

### Overview
KPIs and Activity analytics.

### Customers
Users: search, role, activate/deactivate, inspect KYC/payout methods.
Avatars: moderate uploads.

### Sales and revenue
Currency, Geo, Document KYC review, Payouts, Receipts (view/PDF/print), Transactions, Banks, Telegram ops config.

### Cup campaigns
Cup campaigns is its own console menu with child pages: Overview, Setup, Social media, Offers, Passes, Report, Cup campaigns, Redeem pass, and Campaign settings. These pages moved out of Competition. Admin lists cups with row Actions: View, Edit, Turn on or off, and Delete. Overview shows the cup title, count cards including 0, and the Official door QR with PNG, SVG, copy, and open. Setup uploads the sponsor logo by drag and drop, uses real number fields with up and down arrows, shows a short description under each field, sets offer expiry as No expiry or Length, and uses Sun to Sat weekday chips for flash. Social media is its own page: Add Social Link, created list with icon, name, URL, and open, then skip and go. Offers and flash hours can be saved while the campaign is still off. Official tournaments search the paying account by username or email. Community cups hide that payer field. Points adjust searches a campaign player by username. On Redeem pass, admin types the code or taps Scan QR, then taps Verify. After a scan, Verify runs. Verify looks up the pass, then marks it used. Expire and reverse with a reason stay on the campaign console. Official tournament detail can open the same campaign workspace. Campaign settings hold pass code and commission percents. Those number fields use up and down arrows and a short description. The campaign flag starts on. Official sponsor prize commission and Community host prize commission are two separate Feature flags and start off.

### Competition
Official tournaments lifecycle (create, start, force tools, settle). Official create and edit include Public or Private. Create defaults to Public so current Official listing stays unchanged. Existing Official cups stay Public. A private Official cup is hidden from player Official browse, stays visible in the admin list, shows Visibility and Join code on detail, and players open it with the Official join code on the Official hub. Private cups do not send the usual new-cup notice to every player. Private Official games stay off the public Watch rail. Community `?code=` invite routing stays on Community.
Arena win rewards is its own console menu. Admin can create, read, update, and save the program switch, shared USD and ETB rates, per cup-type USD and ETB rates, account unlock wins, per-cup win gate, count mode, cup-type switches and budgets with On and Unlimited, per cup-type max paid wins and max reward with On and Unlimited, podium rule per cup type, safety limits with On and Unlimited, withdrawal thresholds, player copy, player progress lookup, reward rows with skip reason, search, status filter, skip pagination, and manual settle. The menu links to Tournaments prize settle and Payments payout review. If a finished Arena still has no reward rows, Settle prizes retries that cup. If a live Arena win is recorded just after finish, still-open reward rows are recomputed before settle. Paid and funded free Arena reward rows wait until that cup prize pot is frozen when that cup locked a cash prize. A paid Arena with no cash prize writes win reward rows after finish. If a paid or funded Arena locked a prize pot and prize escrow cannot write any prize rows, that retry still writes win reward rows. Player copy field labels fail closed with the rest of admin chrome. Reward row load errors show the load failure text. Settle prizes credits due cup prizes and due Arena win rewards together, and the result counts both. Reward rows show a labeled status and skip reason. Player copy cannot be saved blank. A finished cup whose prize already settled can still settle remaining win rewards. A rate of 0 stops paying that currency for that cup type. A finished Arena keeps the rates, gates, caps, and podium rule that were live when that cup finished. Turning the program off stops new reward rows. Already pending reward rows still settle. Win-reward toasts stay hidden when Arena win reward chrome is missing. Cup prize settle settings stay on Tournaments. Payout review stays on Payments. The program seeds off so live prize and cash-out stay unchanged until admin enables it. While the program is off, the player dashboard and Arena lobby still show the reward card with real backend numbers and the saved program-off status. Seeded paid budget is 250.00, funded free budget is 100.00, showcase cash stays off, each budget has On and Unlimited, remaining falls as pending and released rewards use the posted ceiling, and paid, funded free, and showcase cash stay unpaid while that cup type budget is 0 with On and Unlimited off, ETB rate seeds at 1.00 so a birr reward can show in the wallet, and per-player caps seed at 5.00 USD and 50.00 ETB.

#### Arena win reward Safety tab
Who: Admins who set Arena win rewards, players who can earn those rewards, hosts who need to know win cash is separate from the host prize, and support explaining why a win did or did not pay.
What: The Safety tab is the fair-play set of brakes on Arena win reward cash. These Safety fields exist because Arena wins can become wallet money. Without limits, a player can farm cash with short games, no-show forfeits, or rematching the same opponent. Same opponent and minimum moves can stay limited, become Unlimited, or be turned off. Count forfeit wins stays one checkbox. Max paid wins and max reward USD and ETB live on the Cup types tab, with one owner for each cup type: Paid, Funded free, and Showcase free. The seeded values stay limited until admin changes them.
When: Admin sets Safety on Admin Arena win rewards, Safety tab, and sets win and money caps on Cup types, before or while the program is on. The live numbers lock for a cup when that Arena finishes. A finished cup keeps that frozen snapshot. New cups save the clean Cup types shape. Old finished snapshots keep the old Safety cap keys, and payout still knows how to read those old snapshots. Players feel the result during play, at Arena finish, and when the wallet credit is calculated.
Why: Fair-play was added with the Arena win reward program so cash stays tied to real finished games, and so one player cannot drain a cup budget through short games, forfeits, or repeated wins against one opponent. Cup types decide how many wins and how much money one player can take from one Arena.
Where: Admin Arena win rewards, Safety tab, for same opponent, minimum moves, and count forfeit wins. Admin Arena win rewards, Cup types tab, for each cup-type budget with On, Unlimited, Used, Reserved, Released, and Remaining, and for each cup-type max paid wins and max reward. Players see the live limits on the dashboard and Arena lobby card under This Arena limits. When a brake is Unlimited or off, that line shows Unlimited. Players also see the result on the board finish toast and later on the wallet credit.
How: Think of Arena win rewards like this: a player wins real Arena games, and those wins can later turn into wallet money. Safety decides when a win is too easy or too repeated. Cup types decide the win cap and the money cap for that cup type. Same opponent and minimum moves each have two checkboxes: On and Unlimited. Cup types max paid wins and max reward rows use the same On and Unlimited checkboxes. On turns that rule on or off. Unlimited keeps that rule on and removes the cap or floor. Count forfeit wins stays one checkbox. Unlimited does not fit that row. A typed bad number is rejected. It is never quietly turned into Unlimited. Missing On and Unlimited flags keep today's limited brakes. Here is each one with the admin detail and a simple story.

### On and Unlimited on each min or max
Each Safety fair-play min or max row, each Cup types win or money row, and each Cup types budget row, has two controls.

On is the brake switch. When On is checked, that rule is in use. When On is off, that whole rule is not used.

Unlimited is the cap switch. When Unlimited is checked, that rule stays on and has no cap or floor. The saved number stays in the box. Admin can turn Unlimited off later and use that number again.

Unlimited stays greyed out while On is off. The number or amount box is disabled when On is off, and it is also disabled while Unlimited is checked. The saved number stays in the box. Uncheck Unlimited to edit that number again.

Payout meaning:

- On, limited number: use that cap or floor.
- On, Unlimited: the rule is on, and there is no cap or floor.
- On off: that whole rule is not used.

For a max or min limit, Unlimited and On off can end up doing the same payout. The admin page still keeps them apart. Unlimited keeps the rule and removes the cap. Off turns that whole rule off.

The player card shows Unlimited when that brake is Unlimited or off.

A bad typed value is rejected. Example: same opponent 0, minimum moves 0, or Cup types max paid wins 0 while On is on and Unlimited is off is rejected. The old saved number stays. Empty typing does not become Unlimited.

Seeded defaults stay limited: On is on, Unlimited is off, same opponent limit 2, minimum moves 8, Cup types max paid wins 50, and Cup types max reward 5.00 USD and 50.00 ETB.

### Cup types max paid wins and max reward
After a player clears that Arena's win gate, the matching Cup types row caps how many of their counted wins in that one Arena can pay. The seeded value is 50. Extra wins still happened as games, but they do not add more reward. Paid, Funded free, and Showcase free each have their own max paid wins row, with On and Unlimited.

Cup types also own the money ceilings for one player in one Arena, chosen by that player's wallet currency. Seeded values are 5.00 USD and 50.00 ETB. If the win count times the rate would pay more than this, the reward is cut down to the cap. Paid, Funded free, and Showcase free each have their own USD and ETB money rows, with On and Unlimited.

Live settings keep these Cup types caps. The old Safety max paid wins row and the old Safety USD and ETB money rows are no longer on the Safety form. Settlement and the player pending amount use the matching Cup types cap for that cup type.

### Cup types budgets
Each cup type has a posted budget: Paid, Funded free, and Showcase free. That number is the total win-reward ceiling for that cup type. The posted number stays as admin typed it. Remaining falls automatically as pending rewards reserve money and released rewards stay counted. A failed pending reward gives that amount back to remaining. If the next player would go over remaining, that player is skipped as budget.

Admin sees Used, Reserved, Released, and Remaining under each budget. Used is pending plus released. Reserved is still pending. Released is already credited to the wallet. Remaining is the posted ceiling minus Used. When Unlimited is on or On is off, Remaining shows Unlimited.

Each budget row has On and Unlimited. On keeps the ceiling. Unlimited keeps the rule on and removes the total cap, so that cup type can pay without a posted remaining stop. On off also leaves no total cap. The amount box locks while On is off or Unlimited is on. Budget 0 with On and Unlimited off keeps cash unpaid for that cup type. Seeded Paid budget is 250.00, Funded free is 100.00, Showcase is 0.00, On is on, and Unlimited is off. Missing budget On and Unlimited flags keep the current limited budgets. Players do not see the platform remaining total. They see the budget skip toast if that cup type has no remaining room.

- On, limit 50: pay at most 50 counted wins.
- On, Unlimited: this Cup types win rule is on, and there is no 50-win stop. Every counted win in that Arena can pay.
- On off: this Cup types max-wins rule is not used.

- On, limit 5.00 USD: a USD player can get at most 5.00 USD ($5.00) from one Arena of that cup type.
- On, Unlimited: this Cup types USD money rule is on, and there is no 5.00 USD stop.
- On off: this Cup types USD money rule is not used.

- On, limit 50.00 ETB: an ETB player can get at most 50.00 ETB from one Arena of that cup type.
- On, Unlimited: this Cup types ETB money rule is on, and there is no 50.00 ETB stop.
- On off: this Cup types ETB money rule is not used.

Simple story: One Arena can pay only up to 50 wins for one player, unless admin turns that cup type Unlimited on or turns that cup type brake off. Money from that Arena stops at 5.00 USD or 50.00 ETB unless that cup type money brake is Unlimited or off.

Example: Abebe wins 80 games in one Paid Arena. With On and 50, the system pays him for 50 wins. The other 30 wins still happened, but they add no extra money. With Unlimited on, all 80 counted wins can pay. 50 wins times 1.00 ETB is 50.00 ETB, so that is already the ETB cap while the Paid ETB brake is on and limited.

Why they are there: one very active player should not empty the whole cup budget, and one person cannot take more than a set amount from one cup, unless admin later chooses Unlimited.

A finished cup keeps the snapshot locked at finish. New cups save the clean Cup types shape. Old finished snapshots can still contain the old Safety cap keys, and payout still reads those old snapshots.

### Same opponent paid win limit
This stops two people from sitting together and farming paid wins. Seeded value is 2, so only the first 2 counted paid wins against the same opponent in that Arena pay. Later wins against that same opponent still happened as games, but they do not add reward. This row has On and Unlimited. If every remaining win is blocked this way, settlement skips the row as same-opponent.

- On, limit 2: only the first 2 paid wins against the same person pay.
- On, Unlimited: this rule is on, and there is no "only 2 wins against Hanna" stop.
- On off: this same-opponent rule is not used.

Simple story: In one Arena, paid wins against the same person stop after 2, unless admin turns this Unlimited on or turns this brake off.

Example: Abebe plays Hanna 6 times in one Arena and beats her every time. With On and 2, only the first 2 of those wins pay. Wins 3, 4, 5, and 6 against Hanna do not pay. With Unlimited on, those later wins against Hanna can pay if the other brakes allow it.

Why it is there: two friends could sit together and keep rematching to farm money.

### Minimum moves for a counted win
Seeded value is 8. A normal finished win with fewer than 8 moves does not count toward the unlock, the cup gate, or the reward. That blocks throwaway games that end almost immediately. A forfeit win is checked by the forfeit switch below, not by this move minimum. This row has On and Unlimited.

Minimum moves is a min, so Unlimited here means no move floor. A 3-move game can count.

- On, floor 8: a win under 8 moves does not count.
- On, Unlimited: this rule is on, and there is no move floor.
- On off: this minimum-moves rule is not used.

Simple story: A win counts only if the game lasted at least 8 moves, unless admin turns this Unlimited on or turns this brake off.

Example: Abebe starts a game, Hanna barely plays, and the game ends after 3 moves. With On and 8, that win does not count. A real game that lasts 8 moves or more does count. With Unlimited on, that 3-move win can count if the other brakes allow it.

Why it is there: people could otherwise start fake short games and collect wins too easily.

### Count forfeit wins
Seeded off. An organizer, admin, or ready-timeout forfeit can still be a cup result, but it does not count for Arena win rewards unless this box is on. Stop and resign never count as a reward win either way. This row stays one on/off checkbox. Unlimited does not fit Count forfeit wins.

Simple story: This is off by default. If the other player does not show up, or a forfeit is given, that win does not pay.

Example: Hanna never presses Ready, so the system forfeits her. Abebe is awarded the game for the cup, but he does not get Arena win-reward money from that forfeit unless you turn this switch on.

Why it is there: a no-show should not become easy cash.

A full picture: Abebe plays one Arena. With the seeded brakes on and limited, he needs real games of at least 8 moves. He can be paid for at most 50 of those wins from the matching Cup types cap. He can be paid for only 2 wins against the same person. His money from that Arena stops at 5.00 USD ($5.00) or 50.00 ETB from the matching Cup types money cap. A forfeit win does not pay unless you turn that switch on. If admin later turns a Safety fair-play brake or a Cup types cap Unlimited, that one limit has no cap or floor, and the player card shows Unlimited for that line.

That is the whole Safety tab. Safety decides when a win is too easy or too repeated. Cup types decide how many paid wins and how much money one player can take from one Arena. Cup types also own the posted budget, remaining, and Unlimited for that cup type. On chooses whether each min or max brake is in use. Unlimited chooses whether that brake has a cap. Unlimited on a budget removes the total cap.

Hosted events catalog (formats, Swiss rounds map, groups target/advance, arena defaults). Formats has its own Events tab. Each format row has an on/off switch. On shows Enabled. Off shows Disabled. When a format is off, the public catalog hides it, Community create on web and Flutter hides it, and Community create rejects that format. The current default keeps Arena on and keeps Knockout, Round robin, Swiss, and Groups to knockout off. Turn a format back on to show it again. Official create already uses the same enabled catalog formats. Create defaults now use Arena. Host sizes use a DataTable with Ethiopia and global host fees per size (currencies from payment_currency), same geo pattern as Campaign create fees on Progression. Unlimited sizes (null max or high safety ceiling) are Arena-only for Community and Official; admin labels them Unlimited from DB chrome; the Unlimited toggle requires empty max or a high ceiling (classic-range max is rejected so it cannot save as a fixed Arena size by mistake; mig **490** `err_unlimited_max_high_or_empty`; EventsAdminChrome API requires that key fail-closed with the admin SPA); classic sizes stay fixed. Official Arena create/edit uses the same null or high ceiling rules (`ValidateOfficialMaxPlayers`).
Hosted reports moderation.
Progression: XP ladder; **rated match rewards** (win/draw/loss XP + rating deltas + **minimum rating floor** + **new player starting rating** - full admin edit of `match_rewards`; floor at least 0; starting at least floor; starting applies to new accounts only; match results clamp to floor); match_clock (enable, default preset, increment, invite TTL; presets listed from DB; **pause_enabled** + **pause_duration** as number + Seconds/Minutes unit stored as seconds - PauseDurationField, not a calendar picker); **Player web app origin** (public `https` player site with no trailing slash; used for challenge/share links, QR, and every Go Live / OBS Browser Source URL - never leave production on localhost); **ad marketplace** (on/off, auction/reservation, floors, tiers, packages, agency, audience, impression settle) plus Ethiopia/global **campaign create fees** and flat impression unit cost for Standard path.

### Product and growth
Ads + Media pool.

### Access and security
Feature flags (VS-AI, OTP, cash switches, hosted events, rated public events, **Go Live enabled**, **Paid game creation**, **Prize pool display**, **Prize pool guarantee**, **Free cup cash prizes**, etc.).
**Paid game creation** is a separate switch. Default off. When off, all newly created tournaments and hosted events are forced to free entry. Official create then hides Make free, Entry fee amount, and Entry fee currency. Community create hides free-entry and entry fee. Host fee can still show. When on, paid create fields return.
**Free cup cash prizes** is a separate switch. When on, free Official and Community cups may lock a real cash prize while join stays free. When off, new free cups stay join free with no wallet prize. Official funded free cups also need Prize pool display. Community funded free cups also need Prize pool display and Prize pool guarantee. Do not auto-tie those two prize flags to Free cup cash prizes, because paid cups use them too.
FMJD board rules stay the app-wide default. Official and Community create can still pick 8x8 or 10x10 for that cup only.
RBAC (usually superadmin).
Telemetry vault.

### Permission examples
payments.review, tournaments.write, events.manage_catalog, events.manage_reports, progression.write, ads.manage_runtime, ads.manage_campaigns, feature_flags.write, rbac.manage, users.read/write, telemetry.read, activity.read

## Part D - Operator daily checklist
1. Clear pending receipts and payouts
2. Check KYC queue (and Events / Feature Flags KYC auto-approve, mig 522 to 529: ON = government ID approved right away; OFF = manual Payments → KYC)
3. Healthy Official cups
4. Skim hosted reports (too many open reports or cancel-heavy hosts can be blocked from paid create)
5. Confirm feature flags for market (include host-trust cash/KYC flags, Go Live when hosts will stream, Paid game creation, Prize pool display, Prize pool guarantee, and Free cup cash prizes). Edit open-cup caps and reputation on Sales → Host trust policy (new 1 / phone 3 / ID 25 defaults).
6. Confirm Progression **Player web app origin** is the real public player site (`https`, no trailing slash). Wrong origin makes Go Live and share links say localhost.
7. If ads live, skim runtime and stuck campaigns; confirm marketplace switches, floors, and exclusive packages match the market plan
8. If Telegram ops on, confirm Ready and overnight notifies

Scammer protection (human steps): `docs/guides/Dama_Host_Trust_And_Scammer_Protection_Guide.md`.
Ad marketplace (Auction / Reservation): `docs/guides/Dama_Ad_Marketplace_Auction_And_Reservation_Guide.md`.
Go Live / OBS (admin origin + flag + host Generate/Pin/OBS; Generate needs phone or ID verify): `docs/guides/Dama_Competition_Formats_Guide.md` Part P. Host Trust gate: `docs/guides/Dama_Host_Trust_And_Scammer_Protection_Guide.md` section Go Live.


# 15. Admin Leaf Deep Dives (Operator Notes)

## Overview / Activity
Use Activity for trend health (DAU/WAU/MAU, heatmap). Overview for operational queues (pending receipts, avatars, open reports). Period select uses API default_period; do not invent first period client-side.

## Users
Search username/email/phone/id. Detail shows DOB/KYC and payout methods. Confirm dialogs for role and active changes. Copy controls for ids.

## Avatars
Moderate pending uploads; bulk tools available. Notify player on review.

## Payments leaves
Work receipts before payouts when liquidity ops require it. Always leave review_note on rejects. Use Transactions to audit ledger after a dispute.

## Banks
After secret key rotation, re-enter account numbers. Players must never see sealed ciphertext.

## Tournaments / Events / Progression
See Competition bible for formats. Progression also owns match_clock (including pause on/off and max pause duration), **Player web app origin** (share + Go Live URLs), and ad_pricing - coordinate with Play and Ads owners before changing unit cost or pause length. Go Live feature flag lives under Feature flags; host OBS steps are Competition Formats Guide Part P.

## Ads runtime
Global non-skippable and pacing. Console can patch campaign schedule/status for any publisher campaign with ads.manage_campaigns.

## Media pool (`/media-pool`)
Register YouTube channels before large video pushes. Each channel has daily quota (about **10** uploads/day is the practical cap), **failover order** (`sort_order`, lower tried first), and an active flag. CRUD channels in console; test upload tab verifies the pool. Publisher campaign videos (per slot or legacy) queue against this pool automatically. Deleting a channel does not remove video IDs already attached to live campaigns.

## Device creatives on player apps
Lobby (`GeoAdSlot`) and in-match overlay resolve the screen band from `viewport_breakpoint_mobile_max` / `viewport_breakpoint_tablet_max` on `GET /ads/playback` `schedule_chrome`. They show **only** the matching slot creative (desktop / tablet / mobile). They do not borrow another device slot. If the current screen has no creative, the lobby tile stays hidden and in-match does not open (no impression). Legacy single creative is used only when no viewport slots are filled. Aspect ratio labels also come from that chrome. Missing or invalid breakpoints or ratio labels **fail closed**. Do not patch client defaults; fix platform settings instead.

### Lobby tile rotation (Phase A)
Who: Players on the visible home lobby surface (web + Flutter). Admin Ads runtime `lobby_rotate_enabled` + `lobby_rotate_interval_seconds` (separate from in-match first show / interval).
What: One lobby tile. Re-serve/rank every N seconds while the lobby surface is visible and the app/tab is foreground. Rank can pick a different campaign on the next tick. Still one creative visible. Pause rotate when soft interstitial is open, when another shell surface hides the lobby, when Flutter has a pushed route over home (wallet/matchmaking/profile/dashboard), or when the tab/app is backgrounded. Impression also fails closed while the tab/app is backgrounded (no ghost caps).
What it is not: Not in-match break timing. Not a Playit-style full-screen interrupt while navigating tools. Home already hides the lobby tile when a live match is active.
Why: More lobby inventory over a long dwell without stacking brands on one screen.
Frequency: Server also applies viewer + session caps across lobby and in-match so one brand cannot dominate every surface. Placement caps use the same placement string stored on impressions (player chrome `placement_lobby` / `placement_in_match`). Clients send `viewer_key` and `session_key` on serve, eligibility, and impression. Soft impress also sends viewport (tile/in-match parity) so placement multipliers stay accurate. Lobby `GET /ads/serve` returns empty campaigns when either key is missing (freq caps are ship-gate). In-match eligibility returns `show=false` / `viewer_keys_required` when either key is missing (does not authorize a show that would bypass session caps). Impression always requires both keys (`err_invalid_body` without them) and re-checks freq policy (defense in depth; `err_viewer_freq_cap`). Package placement fit is fail-closed for unknown or deleted package codes (lobby-only / `lobby_takeover` cannot bill as in-match). Progression validates takeover shape server-side; admin UI coerces lobby+exclusive+reservation on save before PUT. Web waits for both keys before lobby serve/impress and before in-match eligibility. Flutter refuses lobby serve and in-match eligibility without both keys, re-serves after a warm cache paint, and records that impression so caps apply before the first rotate tick. Tile clients mark a serve generation paid only after a successful impress HTTP (failed soft/tile bills can retry the same show). Web uses one browser-tab session key; Flutter uses one app-process session key shared by lobby tile, soft interstitial, and in-match overlay. On web, player impression / click / video-complete refresh publisher stats only and do not invalidate lobby `ads-serve`; immediate re-serve after impress would hit min-gap and blank the tile, so the rotate interval owns re-rank timing.

### Lobby soft interstitial (Phase B)
Who: Players lingering on home/lobby. Admin opt-in on Ads runtime (`lobby_soft_interstitial_enabled`, default off).
What: After idle dwell (`lobby_idle_threshold_seconds`, seed 90s, separate bounds from in-match), show one soft full-screen ad from `/ads/serve` (lobby placement). Same non-skippable countdown chrome as in-match. Prefer a Phase C takeover creative that has media for the current viewport; skip title-only rows so a blank overlay does not record an impression. Web and Flutter re-serve immediately before open so a creative the lobby tile just showed is not opened again from a stale cache. Soft waits for viewer + session keys and geo (country or lat) before pausing the tile. Soft fetch is fully out-of-band (web does not subscribe to the tile ads-serve query), so enabling soft or a failed soft attempt does not bump tile generation or leave the tile unpaid. Flutter flushes a pending tile impress when soft pause lifts. Pointer/scroll activity during an in-flight soft serve aborts open. Tile pause sync must not clear on the false→true open transition (unmount-only cleanup). Flutter also gates soft on ModalRoute.isCurrent (pushed wallet/matchmaking/profile/notification deep-links) and closes the overlay when the route is covered. If serve returns empty, fails, or soft exits before open (missing viewport / keys), dwell re-arms so a still-idle player can retry after another threshold (not only after the next pointer/scroll). Hidden tabs and backgrounded apps do not re-arm (visibility/lifecycle re-arms on return) so soft does not loop idle timers in the background. While the soft overlay is open, the lobby tile hides and pauses (one creative at a time).
Gates (never show): matchmaking compose sheet, queue, sign-in modal, paid enroll / free enroll POST / wallet-KYC modal or pushed wallet flows, cup lobby, tournaments/events browse (not play lobby), incoming/outgoing invite, opponent chip or typeahead query pending (`/?opponent=` / session restore / web CreateChallengeForm `onOpponentSearchPending` + chip / Flutter rail chip or non-empty opponent query via `onChallengeOpponentPresentChanged`), pending deep-link `?challenge=` / Flutter `_pendingChallengeToken` (OTP wait included), match-found / REST instant join / invite-accept / challenge accept board navigation (coalesced transient `enteringMatch` / `beginEnteringMatch` / `latchEnteringMatch` with generation-guarded clear timers; web and Flutter sync-read `isEnteringMatchSync` / `_matchStartLatchSync` mid soft flight so impress cannot land one frame before UI blocked rebuilds; web clears early via `clearEnteringMatch` when `/?gameId=` board owns the surface, 8s fallback otherwise; Flutter ModalRoute + `PlayerShellController.criticalFlowOverlay` for shell rail pushes + clear on board pop; duplicate WS ignored), live board URL (`gameId` / `mode=pvp`), live match / AI embed, web immersive DM chat, notification inbox (web store flag; Flutter bell panel `onInboxOpenChanged` + ModalRoute), deep-link pushes, tab or app backgrounded. Soft, lobby rotate, and `lobby_takeover` prefer flags are strict boolean true only on players and admin load (string `"true"` / `"1"` do not arm). Serve / eligibility / impression require explicit `viewer_key` + `session_key` fields (header-only `X-Device-Id` is not enough). Flutter refreshes rotate/soft playback knobs on app resume; web `useAdPlaybackQuery` refetches on window focus (same admin-knob parity). Soft opens only after a successful impression write (fail closed). Web re-checks `document.hidden` immediately before impress and again before open (Flutter `_appVisible` parity) so a tab hide mid-flight cannot open soft while backgrounded. Mid-flight hard gates abort open so dismiss-then-instant soft cannot skip a full idle. Tile impress also re-checks soft/surface/visibility after the bill await before consuming showKey (web refs + Flutter `_canImpressSurface`). Flutter IndexedStack keep-alive: home/play soft only when `activeRouteKey` is home/play; shell rail wallet/transfer/ads/etc. wrap `withCriticalFlowOverlay`.
Why: Higher CPM only when dwell is real. Keep play conversion above interrupt spam.
How (admin): Ads runtime → Lobby soft interstitial → enable + set idle seconds → Save. Console PUT must echo soft fields with rotate + freq caps (full replace).

### Lobby takeover packages (Phase C)
Who: Marketplace publishers + admin Progression packages.
What: Package flag `lobby_takeover` (seeded reservation package `lobby_takeover`, placement lobby, exclusive category). Admin validation requires lobby placement + exclusive + reservation buying type (empty buying_type fails). Shape rules key off the flag **or** code `lobby_takeover` (Parse/Sanitize/Validate/serve stamp and Admin Progression hydrate/save). Admin does not invent empty buying_type for takeover SKUs; save coerces flag-or-code rows to lobby + exclusive + reservation. Serve stamps `lobby_takeover` on matching creatives so soft interstitial prefers that brand. Fits event weekends and sponsorship certainty, not max fill.
How (admin): Progression → packages → Lobby takeover checkbox (+ exclusive reservation for finals weekends). Do not reuse in-match interval knobs for lobby soft.

## Feature flags / RBAC / Telemetry
Flags first for market launches. RBAC only for superadmin changes. Telemetry when investigating abuse/fraud.
Paid game creation: Admin Console -> Feature flags -> **Paid game creation**. Off = new Official and Community creates are forced to free entry, and paid entry fields stay hidden. On = paid create fields return, including Entry fee currency on Official create.
Free cup cash prizes: Admin Console -> Feature flags -> **Free cup cash prizes**. On = free cups may lock a cash prize and later settle like paid cups. Off = new free cups stay showcase. Already funded free cups keep their prize path.
Cup campaign: Admin Console -> Feature flags -> **Cup campaign**. Starts on. On = Official and Community cups can run the optional sponsor campaign layer. Off = cups stay as today.
Official sponsor prize commission: Admin Console -> Feature flags -> **Official sponsor prize commission**. Starts off. On = a brand-funded Official prize quotes prize plus commission. An admin-funded Official prize with no outside sponsor is not charged.
Community host prize commission: Admin Console -> Feature flags -> **Community host prize commission**. Starts off. On = a Community funded prize quotes prize plus commission. This toggle does not change Official cups.

# 16. Publisher Analytics Literacy

| Metric | Plain meaning |
|--------|---------------|
| Impressions | Times a creative was recorded shown |
| Reach | Distinct reach KPI from dashboard when provided |
| Clicks | Click events |
| CTR | Clicks / impressions style percent from server |
| CPC | Cost per click derived with unit cost and currency |
| Completion | Completion percent KPI |
| Create fee spend | Sum of create fees |

If counters stay zero: campaign not servable, schedule off, geo mismatch, or no eligible live games.

# 17. Eligibility Failure Reasons (Plain)

Operators may see reasons like period_cap_reached or spend cap reached. Teach publishers:
1. Wait for next UTC period if period capped.
2. Raise daily_spend_cap or top up economics understanding (unit cost * impressions).
3. Widen geo_targets carefully (server stamps country from pin).
4. Ensure first-show delay elapsed since game start.

# 18. RBAC Change SOP (Superadmin)

1. Open `/rbac` Catalog/Permissions/Grants tabs.
2. Prefer granting existing permissions to admin role over inventing new keys.
3. Never delete protected permissions.
4. After grant changes, have the admin refresh and open the target leaf.
5. Smoke with e2e-rbac-ads when DAMA_ALLOW_E2E_AUTH=1 in staging. That script echoes Phase A lobby rotate + Phase B soft idle + freq cap fields on every console playback PUT (full replace); omitting them would fail validation. It also checks the seeded Phase C `lobby_takeover` package. Live smoke (`e2e-live-smoke.ps1`) also asserts public lobby playback knobs, takeover seed, serve/eligibility/impress key fail-closed. On Flutter, bottom-nav `play` maps to the same HomePage lobby surface as `home` (tile + soft stack).

# 19. Daily Ops Timeline Example

09:00 Clear receipts/payouts/KYC.
09:30 Confirm Telegram Ready.
10:00 Skim Official live cups + hosted reports.
10:30 Ads runtime + stuck campaigns.
11:00 Feature flags / users tickets.
16:00 Re-check money queues.
17:00 Activity glance for anomalies.

# 20. Ads + Admin FAQ

Q: Can I reopen an ended campaign?
A: Not if auto_closed after ends_at. Create a new campaign.

Q: Why does lobby show an ad but in-match does not?
A: In-match also requires schedule_enabled and timing/cap gates; lobby uses geo serve path.

Q: Who changes CPC economics?
A: Admins set impression_unit_cost on Progression; publishers consume it.

Q: Why is Ads nav missing on Flutter?
A: client_nav bottom_nav.ads incomplete - fail closed until chrome fixed.

Q: Can Telegram approve campaigns?
A: No. Telegram is money review only.

Q: Where do I turn paid game creation on or off?
A: Admin Console -> Feature flags -> Paid game creation. When off, new tournaments and hosted events are forced to free entry, and Official create hides Entry fee currency.

Q: Where do I turn free cup cash prizes on or off?
A: Admin Console -> Feature flags -> Free cup cash prizes. Also confirm Prize pool display, and Prize pool guarantee for Community free cash prizes.

Q: If I turn Free cup cash prizes off, do paid cup prize flags turn off too?
A: No. Prize pool display and Prize pool guarantee stay independent. Only new free funded cups are blocked. Already funded free cups keep their prize.

# 21. Permission Cheat Sheet for New Admins

| Job | Need |
|-----|------|
| Money reviewer | payments.review |
| Cup operator | tournaments.write (+ events perms as needed) |
| Catalog editor | events.manage_catalog |
| Report moderator | events.manage_reports |
| Clock/pricing editor | progression.write |
| Ads ops | ads.manage_runtime and/or ads.manage_campaigns |
| Flag editor | feature_flags.write |
| Access manager | rbac.manage |
| Analyst | activity.read |
| Security vault | telemetry.read |

# 22. Document Control (Ads & Admin Bible)
Update when console_nav sections, RBAC seeds, ad_playback defaults, feature flags, Arena win reward Safety tab fields, Cup types win and money caps and Cup types budgets with remaining and Unlimited, or publisher routes change.


# 23. End-to-End Story - Publisher + Admin Assist

1. Publisher Lila tops up Ads wallet via portal nested `/ads/wallet`.
2. She creates a campaign pinned to downtown; pays Ethiopia create fee.
3. Creative uploads; she forgets schedule_enabled; in-match never shows.
4. Admin with ads.manage_campaigns opens console Ads, enables schedule, sets first show 60, interval 300, daily impression period cap 500 (schedule, not publisher wallet spend cap), status servable.
5. Eligible live match shows overlay after 60s; skip locked for non_skippable seconds.
6. Cap hits period_cap_reached; next check waits for UTC day boundary.
7. Lila watches analytics CTR/CPC; closes campaign manually before ends_at.

# 24. End-to-End Story - Auto-close Week

1. Publisher sets ends_at for Friday 18:00.
2. Worker archives after expiry; auto_closed true.
3. Publisher notification campaign_auto_closed; admin also notified.
4. Publisher tries reopen -> blocked blurb.
5. Publisher duplicates settings into a new campaign for next week.

# 25. Console Navigation Training Script (30 min)

Minutes 0-5: Overview KPIs meaning.
Minutes 5-12: Sales receipts/payouts/KYC practice on staging.
Minutes 12-18: Competition tournaments list + events catalog read-only tour.
Minutes 18-24: Ads runtime form + one campaign override.
Minutes 24-28: Feature flags for the market.
Minutes 28-30: What you cannot do without rbac.manage.

# 26. Publisher Launch Checklist (Printable)

- [ ] Wallet funded above create fee
- [ ] Pin placed; pricing preview matches expectation
- [ ] Creative attached and previewed (legacy and/or device slots)
- [ ] Device creatives filled for target phones/tablets/desktops if using viewport uploads
- [ ] schedule_enabled on
- [ ] First show / interval understood
- [ ] Caps set intentionally (blank = unlimited)
- [ ] Status servable
- [ ] ends_at set or consciously omitted
- [ ] Test device in geo sees lobby and/or in-match
- [ ] Analytics non-zero after a real eligible game
- [ ] Invoice/receipt path known

# 27. Admin Ads Runtime Checklist

- [ ] non_skippable within min/max
- [ ] platform first show / interval defaults sane
- [ ] impression_cap_min understood
- [ ] ad_pricing unit cost and dual create fees set on Progression
- [ ] Media pool: channels registered, sort_order set, quota understood (~10/day/channel)
- [ ] `viewport_breakpoint_*` present in ad_runtime (playback schedule_chrome)
- [ ] permissions ads.manage_runtime / manage_campaigns assigned

# 28. Cross-Link Matrix

| If you are doing... | Open bible |
|---------------------|------------|
| Queue/clocks/friends | Play guide |
| Cup formats | Competition guide |
| Receipts/KYC/Telegram | Wallet guide |
| Console IA / ads campaigns | This guide |
| Cup campaign and sponsor offers | Cup Campaign and Sponsor Offers Guide |
| Cup create types, prize images, and wallet credit | Cup Create Types, Prize Images, and Wallet Credit Guide |
| Master map | Complete App Guide |

# 29. Ads & Admin Bible Closing
Keep console_nav labels as source of truth for section names. If a leaf moves in the database nav, update this map the same day.
