# Dama - Play and Matchmaking Bible
Guest, Player, Spectate, Friends, Chat, Timer, Stop Game

Non-technical bible. Who / What / When / Why / Where / How everywhere.

## 1. Who this bible is for
- Guests trying VS-AI
- Players using queue, invites, friends, chat
- Spectators
- Support explaining why a game started or did not

Host trust / scammer protection (Community cups only, not VS-AI or casual bots):
- Paid cups: host must verify phone, stay under open-cup limits (new 1 / phone 3 / ID 25), and not be blocked by reports or cancel rate (mig 522 to 529).
- Guaranteed prize cups: host must verify government ID and lock the promised floor in their wallet at create. Cancel before start unlocks it; start commits it to the pot.
- Free cup cash prizes (admin Feature flags): when on, a free Community cup may lock a cash prize the same way. Players still join free. When off, new free cups stay showcase with no wallet prize.
- Paid game creation (admin Feature flags): default off. When off, newly created Community cups are forced to free entry. Hosting create hides free-entry and entry fee. Host fee can still show.
- Prize photos on a cup are presentation only. They do not pay a wallet. A paid cup with prize display off still collects the entrance fee and pays no cup wallet prize after finish. A paid cup with prize display on can pay from collected fees even if nobody typed a prize number. Full steps: Cup Create Types, Prize Images, and Wallet Credit Guide.
- Players see Unverified host / Phone verified / Verified host on cup cards, hoster pages, profiles, dashboards, inspect, leaderboard / players rail when stamped, Watch seats/spectators, match-history seats.
- KYC auto-approve (default ON) approves ID right away; OFF means manual Payments → KYC.
Full human bible: `docs/guides/Dama_Host_Trust_And_Scammer_Protection_Guide.md`.

## 2. Play home layout
Who: Guests and players
What: Center board (or tournaments browse when that view is open) + right rail New Game | Games | Players
When: Default app landing
Why: One place to start
Where: Web `/`, Flutter Home

Important UX rule: If you are browsing Tournaments (`/?view=tournaments`) and press Play against computer, the app must leave tournaments browse and show the Play board on home.

## 3. VS-AI step by step
Who: Guests (practice ticket) and signed-in players
What: Instant single-player game
When: Learning / warm-up
Why: No opponent search
Where: New Game -> computer action
How:
1. Confirm VS-AI feature is enabled (admin feature flag).
2. Pick an allowed depth.
3. Pick Time from the same match_clock presets as Challenge / matchmaking (default is Admin → Progression default time control, currently 3 min when set to 180 seconds).
4. Pick board size. Only 8x8 or 10x10 are offered. Labels come from database chrome. This size is for this practice game only and does not change admin global FMJD board rules.
5. Start (guest ticket minted if needed). Server requires `time_control_seconds` in presets for AI start, and a board size of 8 or 10.
6. Clocks arm from the chosen preset when clocks enabled.
7. Move on your turn; computer replies.
8. Stop game: confirm -> server abandon/resign when a game id exists -> success toast -> return to Play lobby for embedded practice.
9. If stop fails, you should see a load/stop failure message (not Play chrome unavailable) and still return to lobby for embedded AI.

Cannot: Use guest ticket for PvP or wallet.

## 4. Global queue bible
Who: Signed-in players only (guests blocked)
What: Waiting line of players on this platform queue
When: Fast rated 1v1
Why: No accept step
Where: Find match / `/matchmaking`
How:
1. Choose board size 8x8 or 10x10, then join (OTP if required).
2. Wait; status may show queue size.
3. A waiting player pairs only with someone who chose the same board size.
4. Server creates rated game with default time control and that shared board size.
5. Both get match_found and open the board.
6. Leave queue cancels waiting if not paired yet.

Cannot: Pick a specific friend in the queue; pick a custom invite preset for queue games.

## 5. Invite / challenge bible
Who: Signed-in
What: Named or open-link challenge with rated, color, time preset
When: Specific opponent or shareable link
Why: Control pairing and clock preset
Where: Challenge CTAs / create form
How:
1. Choose user or open link.
2. Time control must match a database preset (examples often 60, 180, 600, 1800 seconds).
3. Choose board size 8x8 or 10x10. The challenge stores that size.
4. Send.
5. Accept/decline.
6. Game created only on accept, on the stored board size.

## 6. During a live game
Who: Seated players
How a move works:
1. It is your turn (your clock runs).
2. You play a legal move.
3. Server checks you are the correct seat before burning clock.
4. Server updates clocks, applies move, may add increment.
5. Opponent receives update on the live connection.
6. Ends by board win, resign/abandon, cup forfeit, or flag-fall (clock_flag is a real win with points). A cup Stop is not a scored cup win: it does not award standings points or arena points, and it does not show the +Points toast.
7. On flag-fall / clock_draw, seated UI shows database "Won on time" / "Lost on time" / "Draw on time" - never a generic "You won" (including the short board-status / seat-hint window before the finished overlay; turn hints stay off while the clock owns the end). Clients do not invent a board-wipe winner over a clock ending.
8. Concurrent flag claims finalize once (single-flight) so career/arena points cannot double-apply.

Spectators: watch only; do not claim clock flag. Spectate status uses database "White/Black won on time" / "Draw on time."

If the finished game belongs to a cup with a campaign, the result can show campaign progress after the board is over. The result can also show the sponsor name and logo. Nothing covers a timed move. Sponsor points stay off the cash wallet. If that cup has a same-opponent cap, linked accounts and devices count as the same opponent. A player can also open the lobby social strip, follow a listed page, and claim follow points once. Full steps: `Dama_Cup_Campaign_And_Sponsor_Offers_Guide`.

## 7. Timer detail for support
Q: Does 0:00 end the game?
A: Yes, when the server confirms the side to move has no time left (flag-fall). The flagged seat loses; opponent wins on time. Rare bare king vs bare king may draw on time (end_reason clock_draw, draw_reason insufficient_material).

Q: Why does the board say "Won on time" instead of "You won"?
A: Flag-fall keeps the decisive result and points, but copy must say it was on time (play_chrome you_*_on_time_message; play_rail / play_chrome on-time aria for overlays). Board wipe detection must not invent a different winner over a clock ending.

Q: Refresh reset my clock?
A: It should not. Reconnect loads remaining time after server update.

Q: Queue vs invite times differ?
A: Expected. Queue = platform default. Invite = chosen preset.

## 8. Friends and DMs
How: Search All -> friend request -> accept/deny/cancel -> Message opens DM.
Game chat: per match; seated players can disable chat; images follow media rules.

## 9. Pause / Resume

### 9a. Player pause
Who: Any seated player (and unbound VS-AI human), when admin enables pause
What: Freeze both clocks and block moves until Resume or the admin-set pause duration ends (`pause_kind=player`)
When: On the board Pause control, or automatically when you leave the board while a live match is playing
Why: Step away without burning time or allowing opponent/AI moves
Where: Web + Flutter boards; floating Resume while browsing other pages; admin Progression sets duration (number + Seconds/Minutes)
How:
1. Admin turns pause on and sets max pause length in Progression (number + Seconds or Minutes unit - not a calendar date picker).
2. Seated player taps Pause (hidden when pause is disabled).
3. Server freezes clocks, stores pause_expires_at, blocks moves/flag/AI, stamps `pause_kind=player` + actor display name.
4. Board shows MatchIntro-style blur cover (VS seats + banner + who). Player pause adds countdown from `pause_remaining_fmt`; official pause adds reason/note/since and until-resume (no player countdown).
5. Leave the board → auto-pause (skipped when pause is disabled or an official pause is active). Web: `LeaveBoardPauseHost`. Flutter: tab dispose or covering push (`RouteAware`).
6. Floating Resume + countdown follows you while browsing (hidden during official pause); tap Resume to continue.
7. When the admin duration elapses, the server auto-resumes; clients clear the FAB after confirming state.
8. Works for VS-AI, queue/invite PvP, official tournament boards, and organizer hosted games (same server game state).
9. Leaving a finished board does not POST pause and does not show an error toast.

### 9b. Official pause (host / organizer / admin)
Who: Hosted-event organizer for boards linked to their event, or console role with RBAC `games.official_pause`
What: Freeze both clocks and block moves until an official resumes (`pause_kind=official`; no auto-resume)
When: Organizer Manage Event bracket/live actions, admin tournament control room, or `POST /games/{id}/official-pause`
Why: Ops (tech, dispute, stream delay, fairness) without ending the match
Where: Web organizer + player board; Flutter organizer + board; admin tournaments (control room filter + pause/resume/meta); audit in `match_official_pause_events`
How:
1. Official picks a DB reason (`official_pause_chrome.reasons`) and optional note, then confirms.
2. Server freezes clocks, clears auto-resume deadline (`pause_expires_at=0`), stamps actor role/name/reason/note, audits the event, broadcasts `game_state`.
3. Players and spectators see the same blur VS board cover (MatchIntro parity). Official pause shows status, official blurb banner, who, reason, note, since time, and until-resume footer. Player pause shows status, game_paused_blurb banner, who, and countdown (`pause_remaining_fmt`) only (no wall-clock since). Spectate rails fall back to banner/blurb when overlay chrome/VS is incomplete. On resume, a dismissible "Resumed by {role} · {name}" banner appears (plus toast). Activity strip (seated players, organizers/admins, and former seats after finish) shows pause/resume/meta audit; signed-in spectators who are not a seat see the blur cover only. Officials can update reason/note via `POST /games/{id}/official-pause-meta` while paused (omit `note` keeps the existing note; send `note: ""` to clear). Both seats get in-app notify (`player.official_pause` / `player.official_resume`). Player Resume and Stop/resign are hidden; seat pause/resume/abandon APIs return `err_officially_paused` (player pause still allows Stop). Organizer Manage Event live tab and admin control room can filter officially paused boards and show Live / Player pause / Official pause labels from `official_pause_chrome`, plus frozen/since/duration and meta; dashboard KPI counts currently officially paused boards plus avg completed official pause seconds. Pause audit history remains available after the board finishes (DB trail; Redis eviction safe). Scope: any live board linked to that organizer's hosted event (or any board for RBAC admin). Default action is per-match; optional bulk round pause uses the same per-match core.
4. Only an authorized official can resume (`POST /games/{id}/official-resume`); clocks continue from remaining time.
5. Applies to every board the organizer owns for their event, and any board for admins with the permission.
6. Bulk round pause: organizer/admin confirms once with a shared reason; server pauses each live board in that round via the same per-match official-pause core (already-paused boards skipped). Web + Flutter hosted event live tab support event bulk; tournament bulk is admin/API. Selection bulk: `POST /games/official-pause/bulk` with `game_ids` and `POST /games/official-resume/bulk` (mig **518** chrome; mig **519** ASCII heal for pending/activity/banner joins). Admin Live boards uses OpsDataTable row-actions menu (Copy / Pause / Resume / Meta / Pause round) plus checkbox selection toolbar (incl. Select all). Host manage (web + Flutter) uses the same menu + Select all + selection bulk on the live tab. Tournament detail control room uses the same row-actions menu for Copy / Pause / Meta / Resume. Menu trigger is fail-closed on `actions_menu_label` only (no `col_actions` invent); mig **518** selection/menu/resume-toast keys are required for official-pause chrome-ready on admin/web/Flutter (API `OfficialPauseChrome` required list matches). Mig **520** heals `reasons` when stored as a JSON string so the public chrome endpoint stays fail-closed array-shaped. Mig **521** adds `live_boards_empty` for admin/web/Flutter empty live boards (OpsDataTable / host live tab). Device push is not wired; seats get in-app notify only.

## 10. Stop game / abandon
Who: Seated player (not while officially paused)
What: Resign the match so opponent wins (AI counts as human loss)
How: Stop -> confirm -> server abandon -> success message -> finished screen or lobby for embedded AI
While officially paused: Stop is hidden on web/Flutter; `POST /games/{id}/abandon`, move, and clock-flag return Conflict/WS error with `error_key` `err_officially_paused` (player pause uses `err_game_paused`; WS pause rejects leave `error` empty so clients map chrome only; player pause still allows Stop).
If abandon fails: show load-failed style message; embedded AI should still exit to lobby.

Cup Stop points:
Who: Players in Official or Community cups, and support explaining a +Points toast.
What: Stop ends the live game. It does not award cup standings points or arena points.
When: Any cup board Stop, including arena.
Why: A stopped game is not a played cup win.
How:
1. If nobody has moved yet, Stop is an abort. History does not keep a winner. A classic non-arena seat can return to Ready so the cup can continue.
2. If the game was already played, Stop can close that cup seat, but standings and arena scores stay unchanged for that Stop.
3. No competition points toast is sent for that Stop.
4. A rated Stop after real play can still change career rating. Career rating is not cup points.
5. Clock flag still awards cup points. Organizer, admin, and ready-timeout forfeit still award the usual cup result.
6. Match history stores how the game ended, so a later repair can drop leftover Stop point awards.

## 11. Common failures
| Symptom | Likely cause |
|---------|--------------|
| Cannot join queue | Guest, missing OTP, signed out |
| Invite time rejected | Preset not in match_clock presets |
| Clock still running on claim | Client hit 0 early; server still has time |
| No match_found | Alone in queue or left queue |
| Stuck on tournaments after AI click | Browse view not cleared - should go to `/` |
| Play chrome unavailable on whole page | Required DB play labels missing |
| Play chrome unavailable on Stop only | Wrong error label (should be load/stop failed) |
| Pause control missing | Admin turned pause off, or play_chrome pause labels missing |
| Leave board does not pause | Pause disabled; guest/sign-in token missing; or Flutter leave before board mounted |
| Floating Resume missing while paused | Chrome label/aria missing; still on board surface; session lost expires; or official pause (FAB intentionally hidden) |
| Player cannot resume | Official pause active - only organizer/admin can resume |
| Official pause button missing | Not organizer of that event; missing `games.official_pause`; or organizer/tournament chrome keys missing |
| Blur pause cover missing | `pause_overlay_*` / intro VS / `role_player_label` (mig 507) chrome missing; or play_chrome fail-closed |
| Toast "game already finished" on leave | Should be silent - finished session / leave-pause silent errors; check leave-pause host + session phase |
| Board shimmers every Soft nav back | Keep-alive / session `game-state` cache missed; hub remounted instead of hidden |
| Queue never pairs | The other waiter may have chosen a different board size. Pairing requires the same 8x8 or 10x10 size. |
| Cup Stop showed +Points | Cup Stop must not award standings or arena points. Clock flag and no-show forfeit still can. |

## 12. Support checklist
1. Signed-in vs guest
2. VS-AI and OTP flags
3. match_clock enabled + presets
4. Two accounts queue pair
5. Invite accept with 60s preset
6. Stop from embedded AI returns to Play home
7. VS-AI, invite, and queue each offer board size 8x8 or 10x10, and queue pairs only the same size
8. Cup Stop does not award standings or arena points
9. Pause on → leave board → FAB Resume → auto-resume after admin duration
10. Finished board → leave → no error toast; Soft nav Play ↔ Spectate keeps board paint (no shimmer)
11. If Cup campaign is on for that cup, the finished result can show campaign progress. A cup with no campaign stays unchanged.


# 19. Seat Clocks UX Explained Like a Scoreboard

Think of each seat clock like a chess clock beside the board.

1. When the game starts (and match_clock is enabled), both clocks get the same starting seconds (queue/AI/default cup path) or the invite preset seconds.
2. Only the player whose turn it is loses time.
3. After you complete a move, the server may add increment seconds back to your clock.
4. Your phone draws the numbers smoothly, but the server is the scoreboard of record.
5. If you refresh, you should see nearly the same remaining time the server had - not a brand new full clock.
6. If your display hits 0:00, your app asks the server to flag. If the server still thinks you have time, the game continues.
7. Spectators see the same clocks but cannot press flag and cannot make your clock run faster by watching.
8. When the server ends on clock_flag / clock_draw, seated players see "Won on time" / "Lost on time" / "Draw on time" from the database (not a plain "You won"), and competition/career points still apply on a decisive flag-fall.

## Practice drill for support
1. Start a 60-second invite game.
2. Do not move on account A.
3. Watch A hit 0:00 and lose by flag; B should see "Won on time."
4. Refresh both clients; result stays finished with the same on-time framing.
5. Repeat with a queue game using default TC and note the different starting seconds if default is not 60.

# 20. New Game Rail Field-by-Field

## AI tab
- Depth select: only allowed depths from feature flags.
- Start CTA: starts in-place board session.
- Stop: resign practice seat.

## Challenge tab
- Opponent typeahead: server search, not a local-only list.
- Open link toggle/mode: creates share_token challenge URL.
- Rated toggle: on/off for career.
- Color: white, black, or random.
- Time preset: must be in match_clock.presets.
- Send / copy link CTAs.
- Find Match link: jumps to matchmaking center for queue.

## Games tab
- Watch: live public PvP rows with viewers and search.
- History: your matches with resume when still live.

## Players tab
- Friends list with search.
- Requests dual-side pending with accept/deny/cancel.
- DMs list and compose.
- All players search with relevance ordering.

# 21. Matchmaking Center Details

Who: Signed-in players
What: Queue controls plus direct invite block on the same surface
Where: `/?view=match`
How:
1. Join/leave queue buttons with pending labels from chrome.
2. Queue size readout when provided.
3. Direct invite username typeahead + TC/rated/color - same rules as Challenge tab.
4. Outgoing invite wait state disables queue join until resolved.
5. Incoming invite dialog can appear over this view via realtime.

# 22. Profile & Hover Card Play CTAs

From PlayerHoverCard, profile modal, and `/players/{id}`:
- Add Friend / Challenge / Message / Watch (when playing)
- Country flag image from DB template `{code}` substitution
- Username (rating) ordering Chess.com-style
- Friends count and friends preview on profile page
- Match history enriched with opponent cards and move counts
- Algebraic move log on inspected games

# 23. Live Watch Row Anatomy

A Watch row typically shows:
1. Both seat faces (rounded) with hover actions
2. Ratings/flags when hydrated
3. Time control label from presets
4. Spectator count and viewer sample stack
5. Overflow +N for extra viewers
6. Game id truncated per chrome
7. Tap opens spectate; viewers panel can open roster search

Spectate / Watch inside Dama is not Go Live. Go Live is the host Manage tab that creates secret OBS Browser Source URLs for a cup stream (Board, Overlay, Chat, Vote, Ticker, Intermission, Director). Generate needs phone or ID verify. Full human path (admin origin, Generate, Pin match, each pack, OBS, revoke): Competition Formats Guide Part P.

# 24. Chat Quality Rules (Support)

1. Images only through allowlisted chat upload path (Cloudinary dama/chat).
2. Non-image uploads reject.
3. Emoji picker uses DB catalog only.
4. Read receipts: UI never invents ticks - glyphs from chrome.
5. Game chat disable: seated control; history policy when disabled still follows product.
6. Compose-from-secondary-entry navigates to Players DMs so outbox shell appears before POST resolves.
7. Idempotent client_id means double-tap send should not duplicate the real message.

# 25. OTP & Play Matrix

| Action | OTP when global flag on |
|--------|-------------------------|
| Join queue | Yes |
| Create/accept invite | Yes |
| Token accept open challenge | Yes |
| Move | Yes |
| Pause / Resume | Yes |
| Abandon | Yes |
| Guest VS-AI | Guest JWT path skips account OTP |
| Spectate public | No |
| Browse Watch | No |

# 26. Extended Play FAQ

Q: Why did my queue game use 10 minutes but my invite used 1 minute?
A: Queue uses platform default initial_seconds. Invites use the preset you picked.

Q: Can I play rated VS-AI?
A: VS-AI is practice. Rated career is for rated PvP (queue always; invites when rated on; cups per flag rules).

Q: Why is the AI game missing from Watch?
A: Watch lists unfinished public PvP only. AI is excluded on purpose.

Q: I accepted an invite but no board opened.
A: Check OTP overlay, websocket connectivity, and whether invite expired (TTL). Try opening `/?gameId=` from the invite_accepted notification.

Q: Spectator chat says I cannot post.
A: Sign in and ensure you joined the spectate room; private cups need membership.

Q: Friend request says already_friends.
A: You are already connected. Use Challenge or Message instead.

# 26b. Arena games and win rewards
Who: Players in an Official or Community Arena cup.
What: A finished Arena game can award arena ranking points, as today. If admin has turned Arena win rewards on, a real win can also move the account unlock or the cup win gate.
When: Right after the board finishes. The toast says what counted, progress as done of need, and what remains.
Why: Ranking points and money rewards are different. A win toast for cup points can still appear. The win-reward toast explains unlock progress separately.
Where: The board finish, the notification bell, the Arena lobby, and the player dashboard.
How: Play the Arena game to a real finish. Stop or resign does not count for cup points or for win rewards. A board that ends after the Arena has already finished does not count. A board that ended while the Arena was still live still counts if that win is recorded just after finish. The board end time and winner are saved when the board ends, so a live win can still count if recording is interrupted. A normal finished win counts only when it lasts at least the admin Minimum moves for a counted win, seeded at 8, unless that Safety brake is Unlimited or off. A forfeit counts for win rewards only when admin turns Count forfeit wins on. When the Arena finishes, the toast says the cup-gate miss, unlock miss, cash-off, budget, same-opponent, zero-amount, prize-only, reward-only, or prize-plus-reward result. Win-reward toasts stay hidden when Arena win reward chrome is missing. Practice, queue, invite, and friend games are not Arena cup games, so they do not move this reward. Turning the program off stops new win counts. Already pending rewards still settle. While the program is off, the player dashboard and Arena lobby still show the reward card with real backend numbers and the saved program-off status.

# 26c. Arena win reward Safety tab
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


# 27. Play Support Severity Guide

| Severity | Examples | First checks |
|----------|----------|--------------|
| P0 | Clocks rewind on refresh; double rated results | Capture game_id, before/after state |
| P1 | Queue never pairs with two waiters | Redis/auth/OTP; WS match_found |
| P2 | Chat outbox stuck; vote cast fails for eligible user | Auth, join state, chrome |
| P3 | Label missing / shimmer forever | Chrome fail-closed; feature flags |

# 28. Document Control (Play Bible)
Update when match_clock, pause/resume, play rail, friends/DM, spectate votes, queue behavior, Arena win reward Safety counting rules, Cup types win and money caps and Cup types budgets with remaining and Unlimited, or cup prize-image versus wallet-credit rules change. Keep hyphens only. No invented features.
