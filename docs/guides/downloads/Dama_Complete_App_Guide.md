# Dama - Complete App Guide (Product Bible)
End-to-End Guide for Players, Organizers, Publishers, Admins, and Support

This is the master bible for Dama. It is written for non-technical people: players, cup organizers, ad publishers, customer support, and platform operators. You do not need coding knowledge.

Dama is an online international draughts (also called international checkers / dama) competition platform. People practice against a computer, play rated matches against others, challenge friends, join Official and Community tournaments, host their own cups, fund a wallet, run in-match ads, and complete identity checks when cash features are used. Platform staff run money reviews and competition settings from a separate Admin Console.

## How to use this bible
- Read Section 1 (roles) so you know which audience you are.
- Read Section 2 (glossary) whenever a word feels technical.
- Follow the step-by-step paths for your job (play, host, publish ads, or admin).
- Use companion bibles for deep dives: Play and Matchmaking, Competition Formats, Wallet and Compliance, Host Trust, Ads and Admin Ops, Ad Marketplace (Auction and Reservation), Cup Campaign and Sponsor Offers, Cup Create Types, Prize Images, and Wallet Credit.

Every major topic below answers: Who, What, When, Why, Where, How.

---

## 1. Who uses Dama (roles and audiences)

### 1.1 Guest (visitor without Google sign-in)
Who: Anyone who opens the app and has not signed in.
What they can do: Browse Play home, try VS-AI (play against computer) when that feature is on, watch public live games (spectate), browse public tournaments, view leaderboard/status, read legal pages, open public player profiles.
What they cannot do: Real human vs human matches, matchmaking queue, invites, friends, chat/DMs, wallet money, KYC, payouts, enroll in cups, host cups, publish ads, use admin.
When: First visit, try-before-account, watching a shared game link.
Why: Let people feel the board with almost no friction.
Where: Web Play home `/`, Flutter Home tab; spectate and tournaments browse.
How (example - practice vs computer):
1. Open the website or Flutter app.
2. On New Game, choose Play against computer (label comes from the database).
3. Pick a difficulty depth if shown.
4. The app may create a temporary guest practice session in the background.
5. The board starts. Two clocks may appear (see timer section).
6. Play until someone wins on the board, you stop/resign, or time runs out.

### 1.2 Signed-in player (default account)
Who: A person who signed in with Google and received a normal player account.
What they can do: Everything a guest can, plus human matches, queue, invites, friends, DMs, game chat, wallet top-up, receipts, KYC, payouts (when allowed), Official and Community cups as a participant, profile, settings, notifications.
What they cannot do: Admin Console (unless given admin role), review other people receipts/payouts, change platform catalogs/flags, force-start other people bracket matches.
When: After first Google sign-in; everyday play and money.
Why: One identity for rated play, social, money, and competition.
Where: Web Play `/`, portal `/dashboard` `/wallet` `/settings`, Flutter Home and portal pages.
How (example - find a rated match):
1. Sign in with Google.
2. If the platform requires OTP (one-time password), complete it when asked before queue/money actions.
3. Tap Find match / Join queue.
4. Wait. When another player is waiting, the server pairs you automatically (no accept dialog).
5. Open the live board and play.

### 1.3 Official tournament player
Who: Signed-in player enrolled in an admin-created Official cup.
What: Enroll/join, check-in, Ready, play bracket or arena, receive prizes when placed.
Cannot: Create or edit Official cup settings; force-start others; settle prizes.
Where: Tournaments hub Official tab `/?view=tournaments`. Public Official cups are listed there. A private Official cup stays hidden until the player opens it with the Official join code on that same hub.
How: For a public cup, enroll from the Official list. For a private cup, enter the Official join code, open the cup, then enroll. After enroll, the cup also appears under Mine. Then wait for start -> check in -> Ready when seated -> play -> wait for settle.

### 1.4 Community participant
Who: Signed-in player who joins someone else hosted cup (public Community or private invite code).
What: Join/pay entry, check-in, Ready, play, report issues.
Cannot: Start/close the cup, edit fees/branding, force arena finish as host.
Where: Community tab or invite link with code.

### 1.5 Hosting organizer (Community cup owner)
Who: Signed-in player who creates and runs Community cups (when Hosting is enabled).
What: Create cup, pay host fee from wallet, share link/QR, start cup, manage roster tools the product allows, analytics, nested Hosting wallet.
Host trust / scammer protection (all organizers, platform-wide, mig 522 to 529):
- Free cups: anyone can create; no paid-host gates for a normal free cup.
- Free cup cash prizes (Feature flags, mig 584 / 585): when **Free cup cash prizes** is on, a Community host may lock a real cash prize on a free cup. Players still join free. The host must turn prize display on and lock a guaranteed prize from the wallet. That lock uses the same government ID and wallet rules as other guaranteed pots. When the flag is off, new free cups stay join free with no wallet prize.
- Free and paid Community cups: Manage → Branding can set description and reward images (prize thumbnail + gallery, mig 533). Players see those on cards, detail, join-by-code, and cup lobby (prize→gallery, then logo→sponsor if prize empty). Logo/sponsor branding stays separate. Result cards stay logo/sponsor. Admin list thumb uses prize→gallery (mig 534). Prize photos do not pay wallet money by themselves. A locked cash prize is a separate wallet path.
- Paid cups: phone verified + not too many open paid cups at once (new 1 / phone 3 / ID 25) + not flagged by reports or cancel rate.
- Guaranteed prize cups: government ID verified + enough wallet money locked at create (with host fee). Cancel before start unlocks it. Start commits it to the pot. Finish pays winners after the dispute window. This also applies when a free Community cup locks a cash prize.
- Players see Unverified host / Phone verified / Verified host badges on cards, hoster pages, profiles, dashboards, Watch seats/spectators.
- KYC auto-approve (default ON) approves government ID right away; when OFF, review at Payments → KYC.
- Admins edit gates, caps, and reputation on Sales → Host trust policy.
Full human steps: `docs/guides/Dama_Host_Trust_And_Scammer_Protection_Guide.md`.
- Optional cup campaign (Feature flags **Cup campaign**, starts on): after create, the host can prepare offers while the campaign is still off, upload the sponsor logo by drag and drop, set sponsor points or win milestones on number fields with up and down arrows, choose offer expiry as No expiry or Length, add social pages on the dedicated Social media page, share the existing cup link or the permanent host door QR as PNG or SVG, open Redeem pass, type the code or tap Scan QR, then tap Verify. After a scan, Verify runs. Verify looks up the pass, then marks it used. Community cups do not ask for a sponsor payer user ID. Official tournaments let admin search the paying account by username or email. Sponsor points never enter the wallet. Same opponent cap also counts linked devices and accounts. Full steps: Cup Campaign and Sponsor Offers Guide.
Cannot: Edit global catalog (formats/fees) - that is admin; cannot edit Official cups.
Where: Hosting `/events/*`, Host CTA on Tournaments hub.
How: Create -> pay host fee -> share -> Start -> players check-in/Ready or arena queue -> finish.
Go Live / OBS (when the Go Live flag is on): Manage cup -> Go Live -> host must be phone-verified or ID-verified -> Generate secure Browser Source links (Board, Overlay, optional Chat/Vote/Ticker/Intermission, or one Director layout) -> Pin match (or Auto) -> copy icon -> paste into OBS. Dama never stores the host platform stream key. Admin must set Player web app origin to the real public site first. Full steps: Competition Formats Guide Part P. Trust gate: Host Trust Guide.

### 1.6 Ads publisher / ad creator
Who: Signed-in user of the Ads shell.
What: Create campaigns, pay create fee, upload creatives, schedule, analytics, nested ads wallet/receipts. When marketplace is on, choose Auction (max bid per view) or Reservation (fixed rate or package); advertiser level can unlock reservation and packages.
Cannot: Change global ad playback policy (admin); invent placements outside server rules; edit buying type / bid / package / agency after create; choose Standard create while marketplace is on.
Where: `/ads/dashboard`, `/ads/campaigns`, Flutter Publisher shell.
Deep dive: `Dama_Ad_Marketplace_Auction_And_Reservation_Guide`.

### 1.7 Platform admin / superadmin
Who: Operators of the separate Admin Console app with console roles and permissions.
What: Users, payments, Official cups, Hosting catalog, progression/match clocks, ads runtime, feature flags, RBAC (usually superadmin), telemetry.
Cannot: Use Admin as a substitute for Telegram without setup; cannot invent UI labels (labels come from database chrome).
Where: Admin app only.

### 1.8 Telegram ops reviewer
Who: Humans listed for the Dama Telegram ops bot (money review lane).
What: Approve/reject manual receipts; approve/reject/mark-paid payouts from Telegram.
Cannot: Replace full Admin Console; reject without a reason.
Where: Telegram DMs; bridge configured in Admin -> Payments -> Telegram ops.

---

## 2. Plain-language glossary

| Term | Plain meaning |
|------|----------------|
| Web app | The Dama website in a browser |
| Flutter app | The Dama mobile app |
| Admin Console | Separate staff website for operating the platform |
| Sign-in / Google OAuth | You press Sign in with Google; Google proves who you are; Dama then creates your session |
| Session / JWT | Your login ticket stored by the app so you stay signed in. You never need to see the raw ticket |
| Guest practice session | Temporary ticket for VS-AI only. Not a full account |
| OTP | One-time password / verification code. When enabled, required before some play and money actions |
| Feature flag | Admin on/off switch for a feature (example: VS-AI on/off) |
| Free cup cash prizes | Admin Feature flags switch. When on, a free Official or Community cup may lock a real cash prize. Join stays free. When off, new free cups keep today's no-wallet-prize path. |
| Paid game creation | Admin Feature flags switch. Default off. When off, every newly created Official tournament and Community hosted event is forced to free entry. When on, paid entry can be created again. |
| Board size | The board for that game or cup. Only 8x8 or 10x10, from FMJD board rules. The choice applies to that created game or cup only. Admin global FMJD defaults stay the app-wide default. |
| Showcase free cup | A free cup with no cash prize. Players join free. Prize photos may still show. Finish does not credit winner wallets from that cup. |
| Prize image | A picture shown on a cup. Presentation only. It does not lock or pay wallet money. |
| Prize pool display | Create switch that turns a cup into a cash-prize cup. Default on create is off. A paid cup with display off can still collect entrance fees. |
| Funded free cup | A free cup that locked a real cash prize while the admin flag was on. Players join free. After finish and the dispute window, winners can receive wallet money like a paid cup. |
| Chrome (product word) | Database text labels and messages shown in the UI. Apps fail closed if required text is missing |
| Play home | Main board + New Game / Games / Players rail |
| VS-AI / Play against computer | Single-player practice vs the engine |
| Matchmaking queue / Find match | Global waiting line. Second player creates a rated game automatically |
| Invite / challenge | You pick opponent or share a link; they must accept before the game starts |
| Rated | Match counts toward rating |
| Unrated | Practice-style; AI games are unrated |
| Spectate / Watch | View a live game without playing |
| Dual clocks / match clock | Each seat has its own timer. Only the player to move loses time |
| Flag-fall | Side to move hits 0:00 and loses on time |
| Time control / preset | Starting minutes (example 1, 3, 10, 30) from database presets |
| Increment | Seconds added after you complete a move (if admin set increment > 0) |
| Wallet | Your in-app money balance |
| Top-up | Add money (provider checkout or manual bank receipt) |
| Manual receipt | You transfer at a bank, upload proof, wait for human review |
| KYC | Know Your Customer identity checks (age, phone, ID documents) |
| Payout | Cash-out request from wallet to your payout method |
| Official tournament | Cup created by platform admin |
| Community / Hosting | Cup created by a player organizer |
| Enroll / Join | Enter a cup (free Join or paid Enroll) |
| Check-in | Confirm you are present before classic brackets seed |
| Ready | Both seats tap Ready; then the board starts |
| Bracket | Tree of matches (especially knockout) |
| Arena | Timed continuous queue inside a cup |
| Arena win reward Safety | Admin fair-play brakes on Arena win cash: same-opponent limit, minimum moves, and the forfeit switch. Cup types own max paid wins and USD and ETB money caps |
| Ads campaign | Publisher schedule that can show inside eligible matches |
| Cup campaign | Optional sponsor layer on one Official or Community cup. Players can earn non-cash progress or points, follow social pages for points, unlock a unique pass, and redeem it on Redeem pass with Scan QR or a typed code and one Verify. A permanent host or Official door QR opens the current allowed cups. Host and admin manage social pages on Social media, set offer expiry as No expiry or Length, and download the door QR as PNG or SVG. Cup campaign starts on. A cup with no campaign stays as today. |
| Sponsor offer pass | Unique code and QR bound to one player, one cup, and one offer. Host or admin types the code or scans the QR, then taps Verify. A used pass cannot be reused. |
| Prize commission | Optional extra percent on a funded prize. Two admin toggles: Official sponsor prize commission, and Community host prize commission. Winners still receive the prize amount. |
| Ad marketplace | Optional Auction / Reservation buying with floors, levels, and packages (admin switch) |
| Auction (ads) | Max bid per view; competition helps decide who wins scarce slots |
| Reservation (ads) | Fixed rate per view or package for more predictable premium buys |
| Advertiser level | Publisher tier from recent media activity (unlocks reservation / packages) |
| Ad package | Named fixed-rate offer; may be exclusive so only one active holder |
| Dual-actuator | Console and Telegram can both review the same money item; first success wins |

---

## 3. The big picture

Think of Dama as layers that share one live backend (server + database):
1. Play home - board and social rail
2. Player portal - overview, wallet, receipts, settings
3. Tournaments hub - Official | Community | All
4. Hosting shell - organizer tools under `/events`
5. Ads shell - publisher tools under `/ads`
6. Admin Console - staff ops
7. Telegram ops - optional mobile money review

One-sentence journey: Guest tries AI -> signs in with Google -> finds a match or invites a friend -> clocks run on the server -> tops up wallet if needed -> joins or hosts a cup -> publisher may show ads in matches -> admin/Telegram reviews money when needed.

---

## 4. Apps and sign-in

### 4.1 Which app for whom
| App | Who | Purpose |
|-----|-----|---------|
| Web player | Guests, players, organizers, publishers | Full browser experience |
| Flutter | Same on phone | Same product shells |
| Admin Console | Admin / superadmin | Operate platform |
| Telegram | Ops reviewers | Receipt/payout review DMs |

### 4.2 Sign-in step by step
Who: Anyone who needs a real account
What: Google sign-in only (no password login in current product)
When: Before human matches, money, hosting, ads, admin
Why: Trusted identity
Where: Sign-in button / `/auth/login`; Flutter sign-in; Admin login
How:
1. Tap Sign in with Google.
2. Finish Google screens.
3. App completes Dama session exchange.
4. You return to Play, portal, Hosting, Ads, or Admin depending on where you started.
5. If Google finished but Dama could not complete the session, the app shows Sign-in could not be completed. Try again. Tap Sign in with Google again.
6. An existing player keeps the saved rating. Only a brand-new account receives the starting rating.

Important: Guest practice ticket is not the same as a Google account. Guests cannot spend wallet money or join the queue.

### 4.3 OTP (when enabled)
Who: Signed-in players when the OTP feature flag is on
What: Extra verification before queue, invites, moves, enroll, host create/join, checkout, receipts, payouts
When: Flag otp_required is on and you have not verified recently
Why: Reduce abuse on play and money
Where: OTP screens prompted by the app
How: Request code -> enter code -> continue.
Note: Guest VS-AI skips OTP. Cash phone OTP is a separate optional gate for phone KYC when that flag is on.

---

## 5. Play home day to day

Who: Guests and players
What: Board in the center; New Game, Games, Players on the rail
When: Default landing
Why: Start or resume play in one place
Where: Web `/`, Flutter Home

### 5.1 Play against computer (VS-AI)
How:
1. Open New Game -> AI / computer section.
2. If you are on Tournaments browse (`/?view=tournaments`), pressing Play against computer must take you back to Play home so the board is visible.
3. Choose depth (allowed depths come from feature flags).
4. Choose board size. Only 8x8 or 10x10 are offered, and the labels come from database chrome. This choice is for this practice game only.
5. Start. Clocks arm from platform default when match clocks are enabled.
6. Stop game resigns / ends the session and should return you to practice setup on Play home.

### 5.2 Global queue (Find match)
Who: Signed-in only
What: Automatic rated pairing among everyone in the queue
How: Join -> wait -> server pairs on second player -> match_found -> board
Notes: Always rated. Uses platform default time control. No accept dialog. Not friends-only. Before you join, choose board size 8x8 or 10x10. Pairing only matches players who chose the same board size.

### 5.3 Invite / challenge
Who: Signed-in
What: Accept-gated match with rated / color / time preset
How: Pick opponent or open link -> choose preset and board size (8x8 or 10x10) -> send -> accept -> game created. The board size is stored on that challenge only.

### 5.4 Spectate
Who: Anyone for public games
What: Watch live board and clocks; spectators do not burn clocks
Where: `/?view=spectate&gameId=` or Games Watch
Not the same as Go Live: Spectate is for people watching inside Dama. Go Live URLs are for the host OBS / encoder only (secret tokenized Browser Sources). See Competition Formats Guide Part P.

### 5.5 Friends, DMs, game chat
Who: Signed-in
What: Friend requests; direct messages; per-game chat
Where: Players rail Friends | Requests | DMs | All
DM read receipts (web + Flutter; glyphs from database chrome): sender sees a single check until the peer opens and the server advances the read watermark; then a double check in brand burgundy. Admin has no player DM tick UI.

---

## 6. Match timer bible (simple)

Who: Seated players (spectators see clocks but do not claim flags)
What: Two real clocks. Only the player whose turn it is loses time.
When: Armed when a game is created and match_clock is enabled in admin Progression
Why: Fair end on time; clients cannot invent remaining time
Where: Live board web/Flutter; Admin Progression configures defaults

How it works:
1. Admin sets enabled, default seconds, increment, invite TTL, presets.
2. Game create arms both seats (invite may use chosen preset; queue/AI/cups use default).
3. Server subtracts time from the active seat on moves, on refresh/load, and with a background checker.
4. Optional increment after a completed move.
5. Web/Flutter only smoothly display server numbers between updates.
6. At 0:00 the seated app asks the server to flag; server confirms and ends with reason clock_flag (opponent wins on time), or rejects if time remains. Rare bare king vs bare king endings may draw on time (end_reason clock_draw, draw_reason insufficient_material).
7. Seated UI shows "Won on time" / "Lost on time" / "Draw on time" from database play chrome (not a generic "You won"), including the short board-status / seat-hint window before the finished overlay (turn hints stay off while the clock owns the end). Clients do not invent a board-wipe winner over a clock ending. Spectate uses "White/Black won on time" / "Draw on time" (fail-closed if outcome is briefly delayed). Competition/career points still apply on a decisive flag-fall; finalize is single-flight so points cannot double-apply.
8. Reconnect loads state; remaining time does not reset to full.

Example: Both start 10:00. You think 30 seconds and move -> you about 9:30, opponent still 10:00. If you hit 0:00 on your turn, opponent wins on time.

Stop game: Resigns/abandons through the server. Error messages should talk about stop/load failure - not Play chrome unavailable.
Cup Stop fairness: Stop ends that live game, but it is not a scored cup win. A cup Stop does not award standings points or arena points, and it does not show the +Points toast. If nobody has moved yet, Stop is an abort: history does not keep a winner, and a classic cup seat can return to Ready. A rated Stop after real play can still change career rating. Clock flag, and organizer, admin, or ready-timeout forfeit, still award cup points the usual way.

### 6.1 Pause / Resume
Who: Any seated player (and unbound VS-AI human), when admin enables pause on Progression
What: Freeze both clocks and block moves until Resume or the admin max pause length ends
When: Board Pause control, or automatically when leaving a live board
Why: Step away without burning time or allowing opponent/AI moves
Where: Web + Flutter boards; floating Resume while browsing; Admin Progression (pause on/off + duration number with Seconds/Minutes)

How:
1. Admin enables pause and sets max length (number + unit, stored as seconds).
2. Player taps Pause on the board, or leaves the play surface while the match is still live.
3. Server freezes clocks; Floating Resume shows "Resumes in m:ss"; tap Resume to continue (or wait for auto-resume).
4. Same rules for VS-AI, queue/invite PvP, official tournament, and organizer hosted boards.
5. Leaving a finished board does nothing (no pause POST, no error toast). Soft nav back to a board paints from cache / keep-alive without a full board shimmer.

---

## 7. Player portal, wallet, KYC (overview)

Who: Signed-in players
Where: `/dashboard`, `/wallet`, `/transactions`, `/receipts`, `/settings` (Flutter mirrors)
What: KPIs, history, money, compliance, account tools

Wallet paths (detail in Wallet bible):
- Provider checkout (geo decides Ethiopia vs global)
- Manual bank transfer + receipt upload -> admin or Telegram review -> balance updates

KYC layers (scammer protection + cash compliance):
- Age gate when cash policy requires
- Phone verify (+ optional Cash phone OTP flag; default OFF means save phone verifies)
- Government ID (front/back, selfie, legal name, document type) when required for cash-out and for guaranteed prize hosting
- KYC auto-approve (default ON): ID approved right away; when OFF, Payments → KYC manual review
- Open paid cups: new host 1 / phone 3 / ID 25; too many reports or cancel-heavy hosts blocked from paid create

Payout: save method with phone -> pass gates -> request -> ops approve/reject/mark paid

Cup offers, when a campaign is on: dashboard and wallet can show My cup offers. That card is not the cash wallet. Full steps: Cup Campaign and Sponsor Offers Guide.

Step-by-step host trust bible: `docs/guides/Dama_Host_Trust_And_Scammer_Protection_Guide.md`.

---

## 8. Official vs Community cups and the five formats (plain overview)

Deep detail lives in the Competition Formats Guide. This section uses everyday words only.

### 8.1 Two kinds of cups
| Kind | Who creates and starts | Where players find it |
|------|------------------------|------------------------|
| Official | Platform admin | Tournaments hub -> Official for public cups. A private Official cup opens with the Official join code on that hub. |
| Community (Hosting) | A player organizer | Tournaments hub -> Community, or a private invite code / QR code |

Both kinds can use the same five formats. Once a match exists, Ready, the live board, and clocks work the same way.
Official create defaults to Public, so existing Official listing stays the same. Admin can choose Private. Existing Official cups stay Public after the visibility update. A private Official cup is hidden from Official browse, does not send the usual new-cup notice to every player, and can be opened and joined with its Official join code. After a player enrolls, that player can open the cup by id. Community invite `?code=` links stay on the Community path. Official join uses the Official join-code box, not the Community invite link.
At create, Official admin and Community host pick that cup's board size: 8x8 or 10x10 only. Every match in that cup uses the stored cup size. Changing global FMJD board rules later does not rewrite an already created cup.

### 8.2 Words you must know before formats
- Lobby: the cup home page (the tournament hall), where you check in, Ready, and see bracket or standings. Not the same as the chess board.
- Seat: one of the two player slots in a match.
- Check-in: confirm you are present before classic cups place you into first matches.
- Paid: wallet money is charged (paid entry or host fee). Free join does not charge.
- Bracket: the knockout chart of who plays whom.
- Shuffle: the server randomly mixes players at Start (nobody hand-picks favorites).
- Pair / pairing: two players assigned to one match.
- Queue (arena): waiting line inside an Arena cup for the next opponent.
- Draw: tied game. Classic cups usually rematch. Arena usually gives points.
- Bye: automatic advance when there is no opponent for a slot.
- Payout mode: rule for splitting the prize pool after a paid cup, or after a funded free cup that locked a cash prize (place percent, share-score, or dual purse).
- Place percent: money by finish place envelopes only (example 50/30/20).
- Share-score: money by points on the scoreboard.
- Dual purse: pot split into podium money and score money.
- Go Live: Host Manage tab that creates OBS Browser Source links for one cup.
- Browser Source: OBS source that loads a Dama Go Live URL as graphics.
- Pin match: Choose which live cup game Board/Overlay show on air.
- Player web app origin: Admin Progression setting for the public player site used in share and Go Live URLs.

We do not use short forms like QF or SF. For an 8-player knockout we say Round of 8, then Semifinals, then Final.

### 8.3 Shared player loop (classic formats)
1. Enroll or Join (free or paid).
2. Check in when asked.
3. Admin or organizer Starts the cup.
4. Your match appears in the lobby.
5. Both seats tap Ready -> live board + clocks.
6. Results move the cup forward until standings or a Final decide the champion.
7. After any dispute waiting period, prizes can settle to wallets when the cup locked a cash prize (paid cup with prize display on, or funded free cup). A showcase free cup pays no wallet prize. A paid cup with prize display off can still collect entrance fees and still pay no cup wallet prize. Prize photos never pay by themselves.

Arena loop: Start opens a timed window -> join the arena waiting line -> get paired -> play -> re-join until time ends -> highest arena points wins.

### 8.4 The five formats in plain sentences
| Format | What it is | Who usually becomes champion |
|--------|------------|------------------------------|
| Knockout | Lose once and you are out | Winner of the Final |
| Round robin | Everyone plays everyone once | Top of the standings table when all games finish |
| Swiss | Fixed number of rounds; pair by similar score | Top standings after the last round |
| Groups then knockout | Small group round robins, then knockout of advancers | Winner of the knockout Final |
| Arena | Play many games until the cup clock ends | Highest arena points at the end |

### 8.5 Who configures the hard rules
| Rule | Who sets it |
|------|-------------|
| Which formats exist | Admin catalog. Each format has an on/off switch. When admin turns a format off, Community hosts no longer see that format on create (web and Flutter). Official create still uses the same enabled-format rule as before. |
| Swiss round counts | Admin catalog |
| Group size and how many advance | Admin catalog (organizer cannot choose group size) |
| Arena default duration and streak points | Admin arena settings |
| Match clocks on every board | Admin Progression |
| Pause on/off + max pause length | Admin Progression |
| Rated match XP + rating deltas + min rating floor + new-player starting rating | Admin Progression (`match_rewards`) |
| Free cup cash prizes on/off | Admin Feature flags |
| Paid game creation on/off | Admin Feature flags |
| Prize pool display on/off | Admin Feature flags |
| Prize pool guarantee on/off | Admin Feature flags |
| Cup board size 8x8 or 10x10 | Chosen at Official or Community create for that cup only |

### 8.6 Critical groups fact
Organizers do not pick groups by hand. At Start the server shuffles players into groups. When every group game is finished, knockout starts automatically. Nobody presses a second Start for knockout.

### 8.7 How prize money is split (payout modes)
Paid cups need a payout mode. A funded free cup that locked a cash prize also needs a payout mode. Organizer or admin chooses it at create (or the format default applies). A showcase free cup has no cash pot to split.

| Mode | Plain meaning | Tiny example (pot 1000) |
|------|---------------|-------------------------|
| Place percent | Pay by finish place only | 50/30/20 -> 500 / 300 / 200 |
| Share-score | Pay by points | Points 10, 6, 4 -> 500 / 300 / 200 |
| Dual purse | Split pot into place purse + points purse | 60% place / 40% points, then each purse pays its own way |

Prizes still wait for dispute window and settle. Full Who / What / When / Why / examples: Competition Formats Guide Part K2.

### 8.8 Community host fee (Ethiopia vs global)
Creating a Community cup charges a host fee from the organizer wallet. Admin sets **two fees per host size** on Events → Host sizes (DataTable CRUD, same pattern as ads Campaign create fees on Progression). Currencies come from payment_currency (not typed by the admin). The geo blurb uses `{ethiopia}` / `{global}` placeholders filled from that same DB pair.

| Organizer location | What they pay |
|--------------------|---------------|
| Ethiopia | Ethiopia host fee amount in payment_currency.ethiopia |
| Anywhere else | Global host fee amount in payment_currency.global |

The public create screen shows only the resolved fee for the organizer country. Official cups do not charge a host fee.

### 8.9 Unlimited seats (Arena open enroll)
Classic formats stay on fixed host sizes (seeded 8 / 16 / 32 / 64 / 128 / 256; mig **492**/**493**). Company sizes 128/256 allow knockout, swiss, and groups→knockout (not round robin). Mass open play uses **Arena** with either:

- **null max** (true Unlimited; seats never mark full), or
- a **high max** (safety ceiling above the DB classic seat table).

Admin configures both on Events → Host sizes (Unlimited toggle, Arena-only: empty max or high ceiling only; classic-range max with the toggle on is rejected; mig **490** `err_unlimited_max_high_or_empty`; EventsAdminChrome API requires that key fail-closed with the admin SPA) and on Official tournament create (empty max or high ceiling for Arena only). A typed max under 2 is rejected and never coerced into Unlimited. Community hosts pick the catalog size; create copies that size's max from the database (no client override). API stamps `seat_cap_unlimited` so player seat lines show DB `unlimited_players_label` for null and high ceilings. Classic Official/Community sizes cannot use null or huge max. Catalog seed + heal mig **491** bind Unlimited `allowed_format_ids` to `client_enums.hosted_event_arena_format`.

Full rules: Dama_Competition_Formats_Guide (Unlimited seats).

Full examples and every term spelled out: see Dama_Competition_Formats_Guide.

### 8.10 Free cups and cash prizes (admin toggle)
Who: Admin turns the switch. Official cups are created by admin. Community cups are created by hosts. Players join.
What: Free still means players do not pay to join. The new option means a free cup can also pay a real cash prize, but only after the money is locked or declared before the games start.
When: At Official tournament create/edit, or Community cup create, while the needed Feature flags are on.
Why: A normal free cup is play for the result and optional prize photos. A funded free cup is play free, with a real wallet prize because the cash was declared or locked first.
Where: Admin Console -> Feature flags. Official create/edit on Admin Tournaments. Community create on Hosting (web + Flutter).
How (admin):
1. Open Admin Console -> Feature flags.
2. Find **Free cup cash prizes**. The catalog title and description come from the database.
3. Turn it on to allow funded free cups. Turn it off to return new free cups to today's no-wallet-prize path.
4. Leave **Prize pool display** on if prize fields should show.
5. For Community funded free cups, also leave **Prize pool guarantee** on. There is no player entry fee, so the host must lock the prize from the wallet.
6. These three flags stay separate. Do not treat Prize pool display or Prize pool guarantee as the same switch as Free cup cash prizes. Paid cups also use display and guarantee.

How (Official free tournament, flag on):
1. Admin creates a free Official tournament.
2. If prize display stays off, the cup is a showcase free cup: free enroll, photos allowed, no wallet prize.
3. If prize display is on, admin must enter a prize amount. Empty amount fails with the database message to enter the prize amount for this free cup.
4. Players enroll free. No wallet debit.
5. Start freezes the declared prize. Finish opens escrow and the dispute window. After settle, winner wallets can be credited.
6. Official prizes are declared by admin. They are not taken from a host wallet.

How (Community free cup, flag on):
1. Host creates a free Community cup. Host fee may still be charged as a create cost. That fee is not the player prize.
2. If prize display stays off, the cup is a showcase free cup: free join, photos allowed, no wallet prize.
3. If prize display is on, the host must lock a guaranteed prize amount. The guarantee checkbox stays on. Empty amount fails with the database message to lock a guaranteed prize before creating this free cup.
4. Create holds that amount from the host wallet, with the same ID and balance checks as other guaranteed pots.
5. Players join free. No entry fee and no payment modal for a fee.
6. Start captures the hold into the pot. Cancel before start releases the hold back to the host wallet. After start, the hold is not released to the host.
7. Finish opens escrow and the dispute window. After settle, winner wallets can be credited. Players later withdraw from the wallet with the normal payout path.

Kill switch:
- Turning **Free cup cash prizes** off blocks new funded free cups.
- A free cup that already locked a cash prize keeps that prize path, even if the flag is later turned off.
- Old showcase free cups with prize display off stay on today's path.

Related flags:
- Official funded free cups need **Free cup cash prizes** and **Prize pool display**.
- Community funded free cups need **Free cup cash prizes**, **Prize pool display**, and **Prize pool guarantee**.
- If a needed related flag is off, prize fields stay hidden and the free cup stays on the showcase path.

### 8.11 Paid game creation (admin toggle)
Who: Admin turns the switch. Official cups are created by admin. Community cups are created by hosts.
What: When **Paid game creation** is off, newly created Official tournaments and Community hosted events are forced to free entry. When it is on, paid entry can be set again.
When: At Official tournament create and Community cup create (web + Flutter).
Why: The platform can run free-only creation without leaving paid fee fields on the create form.
Where: Admin Console -> Feature flags. Official create on Admin Tournaments. Community create on Hosting.
How:
1. Open Admin Console -> Feature flags.
2. Find **Paid game creation**. The catalog title and description come from the database. The seeded description says that when off, all newly created tournaments and hosted events are forced to free entry.
3. Leave it off to force free create. Official create then hides Make free, Entry fee amount, and Entry fee currency. Community create hides the free-entry switch and the entry fee field.
4. Community create may still show the host fee with its currency. That is the organizer create cost, not a player entry fee currency picker.
5. If a funded free prize is being set, prize amount and prize currency can still show. Those are prize fields, not entry-fee fields.
6. Turn the flag on to show paid create fields again, including Entry fee currency on Official create.
7. An Official cup that was already paid stays paid if you edit it while the flag is off. A free cup cannot become paid until the flag is on again.
8. The server also forces new creates to free while the flag is off, even if a client sends a paid amount.

Create copy: when Free cup cash prizes is on, funded free create forms use the database funded-free prize labels. Those labels are separate from paid-cup prize labels.

### 8.11b Paid create, prize images, and no prize number
Who: Official admin or Community host creating a paid cup. Players join. Support explains later credits.
What: Title, entrance fee, and prize photos can be saved with no typed prize number. Winner wallets are credited later only if prize display is on.
When: At paid create, then after create for prize photos, then after finish.
Why: Prize photos are pictures. Prize display is the cash-prize lock. Paid displayed cups build the pot from collected entrance fees.
Where: Official create on Admin Tournaments. Community create on Hosting. Prize media after create. Player cups.
How:
1. Create the paid cup with a title and entrance fee.
2. After create, upload the prize image if wanted. The picture does not lock or pay money.
3. If prize display stays off, players still pay the entrance fee. Finish pays no cup wallet prize.
4. If prize display is on, a typed prize number is not required. The pot comes from collected fees, plus any optional guarantee or declared prize.
5. Classic cups freeze a displayed pot at Start. Arena cups freeze it at finish.
6. After finish, dispute wait, and settle, winner wallets can be credited on the displayed cash-prize path only.
7. A free cash cup cannot skip the prize number. Official needs a declared amount. Community needs a locked guarantee.
Full human steps: Cup Create Types, Prize Images, and Wallet Credit Guide.

### 8.12 Official cup Public or Private (admin)
Who: Admin chooses this on Official tournament create and edit. Players use the Official hub.
What: Public keeps the cup on the Official list. Private hides the cup from Official browse and from Mine until that player enrolls. Every Official cup still has a join code. Admin sees Visibility and Join code on the cup detail.
When: At Official create, and later on Official edit. Create defaults to Public.
Why: Admin can run an invite-only Official cup without listing it to every player.
Where: Admin Console -> Tournaments. Player web and Flutter Official hub Official join code box.
How (admin):
1. Open Admin Console -> Tournaments and create or edit a cup.
2. Choose Public or Private. Labels and helper text come from the database.
3. Leave Public for the usual listed Official cup.
4. Choose Private when only people with the join code should find the cup.
5. After save, open the cup detail and copy the join code if you need to share it.
How (player):
1. Open Tournaments hub -> Official.
2. Type the Official join code and tap Open cup.
3. If the code matches, the cup opens. Then enroll as usual.
4. A wrong code shows the database not-found message.
5. Community invite links with `?code=` still open Community cups. They do not open Official cups.
6. A private Official cup game stays off the public Watch rail. After enroll, that player can still open and spectate the cup game.

### 8.13 Community format on/off (admin)
Who: Admin turns each catalog format on or off. Community hosts pick from the formats that stay on.
What: Admin Events has a Formats tab. Each game format has an on/off switch. On shows Enabled. Off shows Disabled. The public catalog returns only enabled formats. Community create on web and Flutter shows only those enabled formats. Create also rejects a disabled format. The current default keeps Arena on and keeps Knockout, Round robin, Swiss, and Groups to knockout off.
When: Admin saves the Events catalog. Hosts see the change the next time they load create.
Why: Admin can hide a format from Community hosts without deleting the format.
Where: Admin Console -> Events -> Formats. Community create on Hosting web and Flutter.
How:
1. Open Admin Console -> Events -> Formats.
2. Find the format row and turn the switch on for Enabled or off for Disabled.
3. Save the catalog.
4. A Community host who opens create sees only enabled formats.
5. Turn a format back on to show it again. Official create already rejects a disabled catalog format.

### 8.14 Optional cup campaign (admin flag, starts on)
Who: Admin, Community host, Official operator, and signed-in players on that cup.
What: An optional sponsor campaign on one Official or Community cup. Players join and play as today. After verified play they can see progress, claim a unique offer pass, follow social pages for points, and show QR or copy the code. A permanent host or Official door QR opens the current allowed cups. Host or admin opens Redeem pass, types the code or taps Scan QR, then taps Verify. After a scan, Verify runs. Verify looks up the pass, then marks it used.
When: While **Cup campaign** is on, and only if that cup campaign is enabled.
Why: Sponsors need measurable claim and redeem, not only a banner. Sponsor points stay non-cash and never enter the wallet.
Where: Cup lobby, finished match result, dashboard, wallet offer card, `/cup-offers`, host Cup campaigns menus including Social media, web Redeem pass `/events/redeem`, Flutter host manage, Flutter Redeem pass, Admin Cup campaigns menus including Social media, Admin Redeem pass `/cup-campaigns/redeem`, and the permanent host or Official door QR.
How: Create the cup as today. Prepare offers and flash hours while the campaign can still be off. Upload the sponsor logo by drag and drop. Set number fields with up and down arrows, offer expiry as No expiry or Length, flash weekday chips, social follow pages on Social media, and worldwide sponsor text. Each campaign field shows a short description. Official admin searches the paying account by username or email. Community setup hides that payer field. Turn the campaign on. Share the existing cup link, existing cup QR, or the permanent door QR. Download that door as PNG or SVG. Play. Claim. Host or admin opens Redeem pass and uses Scan QR or the typed code, then one Verify. Read joined, played, claimed, and redeemed. Points adjust searches a campaign player by username. The list Actions menu is View, Edit, Turn on or off, and Delete.
A cup with no campaign stays exactly as today. Full steps: `Dama_Cup_Campaign_And_Sponsor_Offers_Guide`.

## 9. Ads overview (day-one plain)

Think of an ad campaign like hiring a poster in a busy game hall.

**Always true**
1. Publisher pays a one-time **create fee** from the ads wallet to open the campaign.
2. Sets a **daily media budget** (max money for views that day). Required, greater than zero.
3. Uploads creatives, sets schedule, sets Active so it can show.
4. Ads may appear in lobby or in eligible live matches when rules pass.
5. Players only see the creative. They never see bids or wallet math.

**Two money styles**
| Style | Plain meaning |
|-------|----------------|
| **Standard** | Simple. Create fee + one flat platform price per view. Used when marketplace is off. |
| **Marketplace on** | Choose **Auction** (your max price per view; you compete) or **Reservation** (fixed price per view, or a ready-made **package**). |

**Words that confuse people**
| Word | Plain meaning |
|------|----------------|
| Floor | Lowest allowed price per view right now |
| Max bid | Auction: most you will pay per view |
| Reserved rate | Reservation: fixed price per view if you do not pick a package |
| Package | Ready-made offer (sets the rate; may be exclusive = only one active holder) |
| Agency flag | Optional "an agency runs this"; may add a small percent |
| Locked after create | Buying type, bid, reserved rate, package, agency cannot be edited later |

**Who wins when many want the same slot:** higher offer math wins. Agency / high-rated audience affect how fast budget is used, not that winner pick alone.
**Live pay-per-view from wallet:** admin option, default off.

**Lobby vs in-match (plain)**
- In-match: timed breaks on the match clock (first show + interval); one ad per break.
- Lobby: one home tile. Still one ad at a time. Not a full-screen interrupt by default.

**Phase A lobby tile rotation + viewer caps**
- Optional **tile rotation** every N seconds while you stay on lobby and the app is visible (admin on/off + interval). Separate from in-match first show / interval.
- Viewer frequency caps (hour/day/session, placement, min gap) limit how often the same person sees the same campaign or placement across lobby and in-match. Clients send `viewer_key` + `session_key` on serve, eligibility, and impression so session caps work (one tab on web; one app process on Flutter). Serve returns empty without both keys; eligibility returns `viewer_keys_required` without both keys; impression rejects without both keys.

**Phase B soft interstitial (admin opt-in, default off)**
- After idle dwell on the home lobby only (`lobby_idle_threshold_seconds`), one soft full-screen ad may show. Dismiss returns to lobby; play conversion stays protected.
- Blocked while compose, sign-in, cup enroll, wallet/KYC or other critical pushed flows, queue, invite in/out, prefilled challenge opponent chip (URL, session, web/Flutter typeahead query or chip), pending deep-link challenge (`?challenge=` / Flutter `_pendingChallengeToken`, including OTP wait), match start / board URL handoff (web and Flutter sync-latch via `isEnteringMatchSync` / `_matchStartLatchSync` so soft cannot impress one frame before UI blocked rebuilds), web immersive DM panel (Flutter DM uses a modal sheet so ModalRoute already blocks soft), or notification inbox is open; while tournaments/events browse hides the play lobby; and while another shell tab hides the lobby (web `lobbySurfaceVisible`; Flutter IndexedStack keep-alive gated by `PlayerShellController.activeRouteKey` home/play plus ModalRoute and `criticalFlowOverlay` for shell rail pushes). Soft / rotate / `lobby_takeover` prefer flags are strict boolean true only. Serve / impress / eligibility need explicit `viewer_key` + `session_key` (not header-only). Flutter refreshes rotate/soft knobs on app resume; web refetches playback on window focus; bottom-nav `play` uses the same HomePage lobby surface as `home`. Hidden browser tabs and backgrounded apps fail closed. Lobby tile hides and pauses while soft is open (one ad at a time).
- Web and Flutter re-serve immediately before soft open so a creative the lobby tile just showed is not opened again from a stale cache. Soft waits for geo then pauses the lobby tile; soft fetch is fully out-of-band so enabling soft or a failed attempt does not leave the tile unpaid. Activity or a hard gate during an in-flight soft serve aborts open. Soft opens only after a successful impression. Soft waits for viewer + session keys and geo before arming open. Tile pause sync must not clear on the false→true open transition. Empty, failed, or pre-open soft exits re-arm dwell while the player is still idle and the tab/app is visible (no background idle-timer loop). Same viewer/session freq caps as the tile and in-match. Soft knobs are separate from lobby rotate.

**Phase C lobby takeover packages**
- Marketplace packages may set `lobby_takeover` (seeded reservation package, lobby placement, exclusive + reservation buying type required). Serve stamps `lobby_takeover` on matching creatives so soft interstitial prefers that brand (still one creative at a time; rotate/soft still respect caps and gates).

Full first-day dictionary, **buying types end to end** (what / why / when / advantages / differences), FAQ, and cheat sheet: `Dama_Ad_Marketplace_Auction_And_Reservation_Guide` (read Section 4 first for buying types).
Day-to-day ads ops (including lobby rotation, soft idle, takeover, frequency caps): `Dama_Ads_And_Admin_Ops_Guide`.

---

## 10. Admin Console map (overview)

Sections typically include:
- Overview / Activity
- Customers (Users, Avatars)
- Sales and revenue (Currency, Geo, KYC, Payouts, Receipts, Transactions, Banks, Telegram ops)
- Cup campaigns (Overview, Setup, Social media, Offers, Passes, Report, Cup campaigns, Redeem pass, Campaign settings)
- Competition (Tournaments, Events catalog, Progression / match clock + pause + rated match rewards)
- Product and growth (Ads, Media pool)
- Access and security (Feature flags, including Paid game creation, Free cup cash prizes, Prize pool display, Prize pool guarantee, Cup campaign, Official sponsor prize commission, and Community host prize commission; RBAC; Telemetry)

Permissions gate every sensitive page. Superadmin usually has all; admin usually has all except RBAC manage unless granted.

---

## 11. Master checklists

Player: Google sign-in; VS-AI; queue pair; invite 60s preset; friend+DM; spectate; KYC paths; wallet top-up; join free cup (still free even when the cup locked a cash prize); Ready; portal pages. If a cup campaign is on, claim the offer, show the unique pass, and keep sponsor points out of the cash wallet.
Organizer: Fund wallet; create public and private cups; test each enabled format including Arena Unlimited catalog size (null or high max); Ready and arena; prize path. For a funded free Community cup, lock the guaranteed prize from the wallet. If Cup campaign is on, turn the cup campaign on after create, set offers with No expiry or Length, add social pages on Social media, share the existing QR or the permanent door QR as PNG or SVG, open Redeem pass, type the code or tap Scan QR, then tap Verify. After a scan, Verify runs.
Publisher: Fund wallet; create campaign (Standard, or Auction/Reservation when marketplace on); schedule; analytics; invoice/receipt.
Admin: Role+permissions; currency/geo; banks; match_clock (incl. pause); Official cup + catalog; flags (including Paid game creation, Free cup cash prizes, Cup campaign, Official sponsor prize commission, and Community host prize commission); receipt/payout review; Telegram Ready if used. Cup campaigns console owns Overview door QR, Social media, Redeem pass, Scan QR, one Verify, and commission percents. After a scan, Verify runs.

---

## 12. Troubleshooting FAQ

Why does Play against computer on tournaments not show the board?
It must navigate back to Play home (`/`). If it does not, that is a bug - the center was still on tournaments browse.

Why did I see Play chrome unavailable when stopping?
That label means required UI text failed to load. Stop failures should show a load/stop failure message instead. If you still see chrome unavailable on the whole Play page, required database labels are missing - contact admin/support.

Why is queue 10 minutes but my invite was 1 minute?
Queue uses platform default. Invites use the preset you chose.

Why am I not in the bracket?
Missed check-in, or cup not started, or you are not enrolled.

Why no knockout yet in groups format?
Group games still open. Knockout builds automatically when all group matches finish.

Why did a free cup show prize fields?
Admin turned **Free cup cash prizes** on, and prize display is on. Join is still free. If display stays off, the free cup stays showcase with no cash prize.

Why did a paid cup with prize photos pay no wallet prize?
Prize display stayed off. Photos do not lock cash. Players still paid the entrance fee. Finish does not credit a cup prize on that path.

Why did winners get paid even though nobody typed a prize number?
The paid cup had prize display on. Collected entrance fees built the pot. A typed prize number is optional extra on a paid displayed cup.

Why did Official create still show Entry fee currency while Paid game creation is off?
It should not. When Paid game creation is off, Official create hides Make free, Entry fee amount, and Entry fee currency. Community create hides free-entry and entry fee. Host fee with currency can still show because that is the create cost.

Why did I get +Points after Stop in a cup?
Cup Stop must not award standings or arena points. Clock flag and no-show forfeit still can. Career rating after a played rated Stop is separate from cup points.

Why did a free Community create fail on guarantee?
A funded free Community cup needs a locked guarantee amount. Check host wallet balance, government ID if policy requires it, and that **Prize pool guarantee** is on.

Why did I not see cup offers?
**Cup campaign** starts on. Offers stay hidden when that cup campaign is off. Sponsor points are not wallet money.

Why did a used offer code fail the second time?
Each unlock mints one unique pass. Host or admin opens Redeem pass, types the code or taps Scan QR, then one Verify marks it used. After that it cannot be reused.

---

## 13. URL quick reference

| Surface | Path |
|---------|------|
| Play home | `/` |
| Tournaments | `/?view=tournaments` |
| Spectate | `/?view=spectate&gameId=` |
| Matchmaking | `/matchmaking` or `/?view=match` |
| Portal | `/dashboard` |
| Wallet | `/wallet` |
| Hosting | `/events/dashboard` |
| Cup offers | `/cup-offers` |
| Ads | `/ads/dashboard` |
| Admin | Admin app `/dashboard`, `/tournaments`, `/cup-campaigns`, `/payments/*`, `/progression` |

Menu labels come from database navigation settings.

---

## 14. Related bibles
- Dama_Play_And_Matchmaking_Guide
- Dama_Competition_Formats_Guide
- Dama_Wallet_Payments_And_Compliance_Guide
- Dama_Host_Trust_And_Scammer_Protection_Guide
- Dama_Ads_And_Admin_Ops_Guide
- Dama_Ad_Marketplace_Auction_And_Reservation_Guide
- Dama_Cup_Campaign_And_Sponsor_Offers_Guide


---

## 15. Day-in-the-life stories (end to end)

### Story A - New player, first evening
1. Opens web on phone, lands on Play home.
2. Tries Play against computer as guest; learns moves.
3. Signs in with Google when ready for real matches.
4. Completes OTP if the platform asks.
5. Joins Find match; gets paired; plays a rated game with dual clocks.
6. After the game, adds the opponent as a friend and sends a DM.
7. Opens Wallet, tops up with a provider or uploads a bank receipt.
8. Browses Official cups and free-joins one for the weekend. If that free cup locked a cash prize, join is still free. Wallet prize, if any, comes after finish, dispute window, and settle.

### Story B - Community organizer weekend cup
1. Funds wallet enough for host fee.
2. Opens Host a tournament, picks knockout, size 8, public Community, entry fee.
3. Pays host fee, shares QR in a chat group.
4. Players join and check in.
5. Organizer Starts; bracket appears; players Ready; boards open with clocks.
6. After final, cup finishes; prizes settle per payout mode; organizer checks Hosting analytics.

### Story B2 - Free Community cup with a locked cash prize
1. Admin leaves **Free cup cash prizes**, **Prize pool display**, and **Prize pool guarantee** on.
2. Host funds the wallet for host fee plus the guaranteed prize.
3. Host creates a free cup, turns prize display on, and locks the guarantee amount.
4. Players join free. No entry fee.
5. Start captures the locked prize into the pot.
6. After finish and the dispute window, winner wallets are credited. Host does not get the captured prize back.

### Story B3 - Community cup with a sponsor campaign
1. **Cup campaign** starts on. Commission toggles can stay off.
2. Host creates the cup as today, then opens Cup campaigns.
3. Host uploads the sponsor logo by drag and drop, sets win milestones or branded points, adds an offer with No expiry or Length, adds social follow pages on Social media if wanted, prepares that offer while the campaign can still be off, then turns the campaign on and shares the existing cup QR or the permanent door QR as PNG or SVG.
4. Players join, play, and claim a unique pass after the milestone or points cost.
5. Host opens Redeem pass, types the code or taps Scan QR, then taps Verify. After a scan, Verify runs. Verify looks up the pass, then marks it used. A second use fails.
6. Host reads joined, played, claimed, and redeemed. Sponsor points never enter the cash wallet.

### Story C - Groups then knockout cup
1. Admin already set target group size 4 and advance 2 in Events catalog.
2. Organizer creates groups_knockout with 8 players.
3. On Start, server makes two groups of 4 automatically.
4. Players finish all group games.
5. Without a second Start button, top 2 from each group enter knockout.
6. Knockout final decides the champion.

### Story D - Arena evening
1. Organizer starts a 60-minute arena.
2. Players tap Join queue in the cup lobby repeatedly.
3. Worker pairs them; games start; streak points accumulate.
4. Clock ends; standings freeze; top arena points wins.
5. If Arena win rewards are on, counted wins still pass the Safety tab: at least 8 moves unless that brake is Unlimited or off, forfeit only when Count forfeit wins is on, and at most 2 paid wins against the same opponent unless that brake is Unlimited or off. Cup types then cap paid wins and money: at most 50 paid wins unless that cup type brake is Unlimited or off, and at most 5.00 USD or 50.00 ETB from that Arena unless that cup type money brake is Unlimited or off.

### Story E - Ads publisher
1. Opens Ads dashboard. If marketplace is on, sees floor and advertiser level after the map pin.
2. Creates campaign: Standard when marketplace off; or Auction bid / Reservation rate or package when marketplace on. Pays create fee (and package flight fee if any).
3. Uploads device creatives, sets schedule and caps, sets status servable. Buying fields stay locked.
4. During eligible lobby / live matches, ads can show. Daily media budget paces views.
5. Checks analytics next morning; downloads invoice.

### Story F - Admin money ops
1. Opens Admin Receipts; approves a pending manual top-up.
2. Opens Payouts; marks an approved payout as paid.
3. Optionally does the same from Telegram if ops bot is Ready.
4. Checks Progression match clock still enabled with presets.

### Story G - Support ticket: stuck on tournaments AI
User: I clicked Play against computer on tournaments and saw the list, not the board.
Answer: Product rule is leave tournaments browse and show Play home board. Ask them to hard refresh after the fix; confirm URL becomes / without view=tournaments.

### Story H - Support ticket: Stop shows Play chrome unavailable
User: I pressed Stop and saw Play chrome unavailable.
Answer: That string is for missing Play UI labels. Stop failures should show load/stop failed text and return embedded AI to lobby. If the whole Play page shows chrome unavailable, required database play chrome keys are incomplete.

---

## 16. What each app can and cannot do (matrix)

| Capability | Guest web/Flutter | Signed-in player | Organizer | Publisher | Admin | Telegram ops |
|------------|-------------------|------------------|-----------|-----------|-------|--------------|
| VS-AI | Yes if flag on | Yes | Yes | Yes | No play board | No |
| Queue / invites | No | Yes | Yes | Yes | No | No |
| Wallet top-up | No | Yes | Yes | Yes | Review only | Review receipts/payouts |
| Host Community cup | No | Yes if Hosting on | Yes | As player | Catalog/ops | No |
| Create Official cup | No | No | No | No | Yes | No |
| Create ad campaign | No | In Ads shell | In Ads shell | Yes | Runtime override | No |
| Turn a cup campaign on | No | Own Community cup if flag on | Own Community cup if flag on | No | Official or any cup if flag on | No |
| Redeem a cup offer pass | No | Show own pass | Show own pass | No | Scan and verify | No |
| Change match_clock / pause | No | No | No | No | Progression | No |
| Approve payout | No | No | No | No | Yes | Yes |

---

## 17. Where labels come from (for non-technical owners)

Almost every button label, empty state, and toast comes from the database (product word: chrome), not from hard-coded English in the apps. That is why:
- Admin can change many strings without a code release.
- If required chrome is missing, screens fail closed and may show unavailable messages.
- Guides in this folder use plain English; live UI text may differ slightly based on what is saved in the database.

---

## 18. Safety and fairness principles (why the product feels strict)

- Server owns game rules, clocks, and money transitions.
- Clients display and request; they do not invent remaining time, balances, or permissions.
- Cash features are fail-closed when policy or KYC is incomplete.
- Free join stays free. A cash prize on a free cup is allowed only when the admin flag is on and the prize was declared or locked first.
- Guests are intentionally limited so practice never becomes unpaid ranked abuse.
- Dual review lanes (Admin + Telegram) prevent a single stuck inbox, but only one review can win.
- Arena win rewards, when admin turns them on, stay separate from cup points and from the cup prize pot. Progress shows on the player dashboard. Wallet credit waits until the Arena finishes and the dispute wait ends.

## 18b. Arena win rewards in plain words
Who: Players, support, and admins.
What: An optional Arena-only program. Admin owns the on/off switch, rates by currency and cup type, account unlock wins, per-cup win gate, cup-type switches and budgets with On and Unlimited, per cup-type caps with On and Unlimited, podium rule per cup type, safety limits with On and Unlimited, withdrawal threshold, player copy, and reward skip reasons.
When: Admin menu Arena win rewards. Players see the dashboard card while signed in. While the program is off, that card stays visible and uses the saved program-off status from the database.
Why: Cup points rank players. Cup prizes pay from a locked pot. Arena win rewards are a third line, settled with the same wait and wallet.
Where: Web dashboard, Flutter dashboard, Arena lobby, notifications, wallet history, Admin Arena win rewards. If a finished Arena paid no win reward and nothing is pending or settled, the dashboard says this Arena paid no win reward. After finish, the Arena lobby status follows that cup's own win reward row. While a live Arena is in progress, the dashboard button continues that Arena and opens that live cup, including while the account unlock is still open. After the cup win gate is cleared, the dashboard and Arena lobby show eligible wins, the rate, and the pending reward.
How: Follow the Competition Formats guide for the player path, the Wallet guide for credit and cash-out, and the Admin Ops guide for the console menu. Stop or resign does not count. A board that ends after the Arena has already finished does not count. A board that ended while the Arena was still live still counts if that win is recorded just after finish. The board end time and winner are saved when the board ends, so a live win can still count if recording is interrupted. A forfeit counts only when admin turns Count forfeit wins on. When an Arena finishes, that cup keeps the admin rates, gates, caps, and podium rule that were live at finish. Paid, funded free, and showcase free Arena cash stay unpaid until that cup type is on and its posted budget is above 0, unless that budget is Unlimited or Off. Remaining falls as pending and released rewards use the posted ceiling. Reward rows wait until a paid or funded cup prize pot is frozen and prize escrow can finish when that cup locked a cash prize. A paid Arena with no cash prize writes win reward rows after finish. If that cup locked a prize pot but prize escrow cannot write any prize rows, win reward rows still write after finish. Turning the program off stops new reward rows. Already pending rewards still settle. While the program is off, the player dashboard and Arena lobby still show the reward card with real account, cup, wallet, and program-off status from the backend. Win-reward toasts stay hidden when Arena win reward chrome is missing.

## 18c. Arena win reward Safety tab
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


---

## 19. Suggested reading order for new staff

1. This Complete App Guide (roles + glossary + stories)
2. Play and Matchmaking Bible
3. Competition Formats Bible
4. Wallet and Compliance Bible
5. Host Trust and Scammer Protection Bible
6. Ads and Admin Ops Bible
7. Ad Marketplace (Auction and Reservation) Bible
8. Cup Campaign and Sponsor Offers Bible
9. Cup Create Types, Prize Images, and Wallet Credit Bible
10. Then practice on staging: guest AI, queue, invite, stop game, free cup Ready, manual receipt approve, ads create with marketplace on/off. Cup campaign starts on. Leave a practice cup campaign off unless you are testing that layer. Also create one paid cup with prize display off and photos only, and one paid cup with prize display on and no prize number.


