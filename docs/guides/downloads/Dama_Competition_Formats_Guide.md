# Dama - Competition Formats Guide (Plain Language Bible)

This guide explains every competition format in everyday words. It is for players, organizers, support staff, and admins who are not software engineers.

We avoid short abbreviations like QF or SF. When a sports word is needed, we spell it out and explain it.

Companion: Complete App Guide (roles, wallet, apps). This file is about cups, formats, and Go Live / OBS Browser Sources (Part P).

---

# Part A - Words you will see (explained fully)

These words appear everywhere in cups. Read this part first.

## What is a cup?
A cup is one competition event with a start, a set of matches, and a champion or final ranking. Official cups are created by platform admins. Admin can make an Official cup Public or Private. Community cups are created by a player organizer (Hosting).

## What is a format?
The format is the rule for how matches are arranged and how a winner is decided.
Examples: knockout, round robin, Swiss, groups then knockout, arena.

## What is the lobby?
The lobby is the cup home screen after you open a cup.
Who uses it: every enrolled player, the organizer, and admins watching that cup.
What you do there: check in, see the bracket or standings, tap Ready, join the arena waiting line, share the invite, see results.
When you open it: after you join, or from a notification, or from `/?view=tournaments` with the cup id.
Why it exists: one place for the whole competition, not only the chess board.
Simple picture: the lobby is the tournament hall; the board is one table inside the hall.

## What is a seat?
A seat is one of the two player slots in a match (player A and player B).
Who sits: the two people assigned to that match.
Why the word seat: the product thinks of a match as two chairs at one board.
Related: Ready means both seats confirmed they are present and ready to play.

## What is check-in?
Check-in means: I am here and available for this cup before the bracket is built.
Who: enrolled players, during the check-in window.
When: after join/enroll, before or when the admin/organizer starts a classic cup.
Why: so empty no-shows are not placed into first-round matches.
Important: classic formats (knockout, round robin, Swiss, groups then knockout) usually seed from checked-in players. Arena is different: it uses enrolled players and a waiting line, not check-in seeding.

## What is enroll / join?
Enroll or join means you register into the cup roster.
Free join: usually one tap, no payment.
Paid enroll/join: you pay an entry fee from your wallet.
Who: players.
When: while the cup is open for registration.
Why: the cup needs a list of participants before Start.

## What does paid mean here?
Paid means money leaves your wallet for that cup action.
Examples:
- Paid entry: player pays to join.
- Host fee: organizer pays to create a Community cup (this fee is not the prize pot).
Unpaid / free: no wallet debit for that join. Free join stays free even when the cup later pays a locked cash prize.
When Feature flags **Paid game creation** is off, newly created Official and Community cups are forced to free entry.

## What is board size on a cup?
Board size is the board used by every match in that cup.
Who chooses: Official admin at Official create, or the Community host at Hosting create.
What is allowed: only 8x8 or 10x10, from FMJD board rules. Labels come from database chrome.
When: at create. The cup stores that size.
Why: one cup can play classic 8x8 or international 10x10 without changing the admin global FMJD default.
Where: Official create on Admin Tournaments. Community create on Hosting (web + Flutter). Lobby and cup cards can show the stored size.
How: pick 8x8 or 10x10 for this cup only. Later global FMJD changes do not rewrite an already created cup.

## Host trust / scammer protection (all organizers)

Plain goal: stop unpaid ghost hosts from taking entry fees or promising prizes they cannot cover.

Community cups (migrations 522 to 529, prize media **533**, admin list thumb heal **534**):
1. Free cups: anyone can create; no paid-host gates for a normal free cup.
1b. Reward presentation (free and paid): hosts set optional `description` plus prize thumbnail + gallery (same pattern as Official tournaments). Branding logo/sponsor stay separate. Players see reward media on cards, detail, join-by-code, and cup lobby (prize→gallery, then branding if prize empty). Result cards stay logo/sponsor. Admin hosted list thumb is prize→first gallery (not branding logo). Images do not pay wallet prizes by themselves.
1c. Free cup cash prizes (Feature flags, mig 584 / 585): when **Free cup cash prizes** is on, a free cup may lock a real cash prize. Players still join free. Official free cups declare a prize amount. Community free cups must lock a guaranteed prize from the host wallet. When the flag is off, new free cups stay join free with no wallet prize.
1d. Paid game creation (Feature flags, mig 573): default off. When off, newly created tournaments and hosted events are forced to free entry. Official create hides Make free, Entry fee amount, and Entry fee currency. Community create hides free-entry and entry fee. Host fee with currency can still show, because that is the create cost.
2. Paid create: phone verified + open-cup limits + reputation checks (not overloaded, not flagged).
3. Guaranteed prize: government ID verified + wallet money locked at create (with host fee). Cancel before start unlocks it. Start commits it to the pot. Finish pays winners after the dispute window. A funded free Community cup uses this same lock.
4. Players see Unverified host / Phone verified / Verified host badges on cup cards, hoster pages, profiles, dashboards, player inspect, and Watch seats/spectators.
5. KYC auto-approve (default ON) approves government ID right away; when OFF, admins review at Payments → KYC.

Open paid cups (defaults): new host 1 until 3 finished paid; then phone 3; ID verified 25. Join does not require the host badge; paid join still needs the player's own cash checks.

Full human steps: `docs/guides/Dama_Host_Trust_And_Scammer_Protection_Guide.md`.

## What is a bracket?
A bracket is a chart of matches where winners move forward.
Who sees it: players and organizers in the lobby for knockout-style cups.
Why: so everyone can see who plays whom next, and who is eliminated.
Used in: knockout, and the second phase of groups then knockout.

## What is shuffle?
Shuffle means the system randomly mixes the player list before placing them into first matches or groups.
Who does it: the server, automatically, when the cup Starts.
Why: fairness. No human picks favorites into easy paths.
When: at Start for knockout and groups (and related seeding).
You do not press a Shuffle button.

## What is a pair / pairing?
A pair (or pairing) is two players assigned to play each other in one match.
Who creates pairs: the format engine (bracket slot, round-robin list, Swiss score pairing, or arena waiting-line pairing).
Why: every game needs exactly two seats.

## What is a queue? (especially arena queue)
A queue is a waiting line of players who want the next available opponent.
Who joins: players who tap Join queue in an arena cup lobby.
When: after the arena has Started and while the arena clock is still running.
Why: arena is continuous play, not one fixed bracket.
How it works: a background job looks at the line every few seconds and pairs people.
Different from the global Find-match queue on Play home: the arena queue is only inside that cup.

## What is a draw?
A draw means the game ended without a single winner (tied result on the board rules).
What happens next depends on format:
- Classic formats (knockout, round robin, Swiss, groups): a draw usually rematches that same pairing (play again) instead of both advancing.
- Arena: a draw usually gives arena points to both players (no rematch reset).

## What is Ready?
Ready is a confirmation button on a match in the lobby.
Who: both seated players.
When: after the match exists and both seats are filled.
Why: so the live board does not start while one person is away.
What happens: when both have tapped Ready, the server creates the live game board and starts the match clocks.

## What is a bye?
A bye is an automatic pass to the next round without playing, because there was no opponent for that slot.
Why it exists: knockout needs even bracket sizes (2, 4, 8, 16...). If you have 6 players, the system pads to 8 and some players get byes.
In Swiss: if the player count is odd, one player may get a bye that counts as a win for standings points.

## What is pad / power of two?
Power of two means sizes like 2, 4, 8, 16, 32.
Pad means: if you have fewer players than the next power of two, empty slots are added so the bracket shape is clean.
Example: 6 real players -> pad to 8 -> two byes.

## What is standings?
Standings are a ranked table of players by points (and tie-breakers).
Used in: round robin, Swiss, group stage, and sometimes payouts.
Not the same as career rating on your profile.

## What is arena points?
Arena points are the score used only inside Arena cups.
Winning can give more points if you are on a winning streak.
Draws usually give some points.
Losses usually give zero and break the streak.
Champion = highest arena points when the arena time ends.

## Quarterfinals, semifinals, final (spelled out - no QF / SF)
In an 8-player knockout:
- Round of 8 (sometimes called quarterfinals): 4 matches, 8 players.
- Semifinals: 2 matches, 4 remaining players.
- Final: 1 match, 2 remaining players.
We will write Round of 8, Semifinals, Final in examples. We will not write QF or SF.

## Classic formats vs Arena
Classic formats: knockout, round robin, Swiss, groups then knockout. Fixed structure after Start. Check-in matters. Draws usually rematch.
Arena: timed open play with a waiting line. Draws score points. Late join may be allowed.

## What is a payout mode?
A payout mode is the rule that splits the prize pool after a paid cup ends.
There are three modes (full chapter in Part K2):
- Place percent: money by finish place only (1st / 2nd / 3rd envelopes).
- Share-score: money by points on the scoreboard.
- Dual purse: pot split into a place purse and a performance (points) purse.

## What is place percent?
Place percent (place %) means the pot is poured into place envelopes. Example 50/30/20: 1st gets half, 2nd gets 30%, 3rd gets 20%. Points during the cup do not change those envelopes.

## What is share-score?
Share-score means the pot is sliced by points. More points, bigger slice. Place medals alone do not fix a percent unless they also mean more points.

## What is dual purse?
Dual purse means two cash boxes: podium money (place percent) and score money (share-score). An admin dual place percent decides how much of the pot goes into each box first.

## What is Go Live?
Go Live is the Hosting Manage tab that creates secure links for streaming graphics. Full human path is Part P.
Who: the cup organizer (and admins who set origin and the feature flag).
What you get: separate Browser Source URLs for Board, Overlay, optional Chat/Vote/Ticker/Intermission, or one Director layout.
What you never put in Dama: your YouTube, Twitch, Facebook, or other platform stream key. That key stays in OBS.
Related: Pin match chooses which live cup game Board/Overlay show. Player web app origin (Admin Progression) is the public site prefix on every link.

## What is a Browser Source?
A Browser Source is an OBS (or similar encoder) source that loads a web page as graphics in your scene. Each Go Live pack is one URL you paste there.

---

# Part B - Who this guide is for

| Audience | What you need from this guide |
|----------|-------------------------------|
| Official cup player | How to join, check in, Ready, play, understand brackets |
| Community participant | Same as above for someone else cup |
| Hosting organizer | How to create/start, what each format does, what you cannot configure |
| Streaming host | Go Live Generate, Pin match, OBS Browser Sources (Part P); never put stream key in Dama |
| Platform admin | Catalog rules (Swiss rounds, group size), Official cups, arena settings, Player web app origin, Go Live flag |
| Support | How to explain lobby, seats, check-in, shuffle, draws, queue, paid, localhost Go Live links |

---

# Part C - Official vs Community (ownership)

| Topic | Official | Community (Hosting) |
|-------|----------|---------------------|
| Who creates the cup | Platform admin | Player organizer |
| Who starts the cup | Admin | Organizer |
| Where players find it | Tournaments hub -> Official for public cups. Private Official cups open with the Official join code on that hub. | Tournaments hub -> Community, or private invite code / QR |
| Who edits catalog (sizes, formats, fees, Swiss rounds, group size) | Admin only. Each format has an Enabled on/off switch. | Organizer only picks from enabled catalog formats |
| Same five formats? | Yes, when that format is enabled | Yes, when that format is enabled |
| Public or private | Admin chooses on Official create/edit. Default Public. Existing cups stay Public. | Organizer chooses. Community default stays Private. |

Arena is a format choice, not a third product. An Official cup or a Community cup can both use Arena.

---

# Part D - Shared lifecycle (classic formats)

1. Create the cup (admin or organizer).
2. Players enroll or join (free or paid).
3. Check-in window opens when the product requires it. Players who check in are the ones classic Start will place into matches.
4. Admin or organizer presses Start.
5. The system builds the structure (bracket, full pairing list, Swiss first round, or groups).
6. For each match: both seats tap Ready -> live board and clocks start.
7. Results move the structure forward. Classic draws usually rematch.
8. If someone never Ready in time, ready-timeout can forfeit them.
9. Cup finishes -> dispute waiting period if configured -> prizes settle to wallets when the cup locked a cash prize. A showcase free cup settles no wallet prize. A paid cup with prize display off also settles no cup wallet prize. Prize photos never pay by themselves.

Arena difference:
1. Start opens the arena clock end time.
2. Players join the arena waiting line in the lobby.
3. The system pairs from the line; games can auto-start.
4. Players can re-join the line after each game until time ends (or force finish).
5. Draws give arena points (not rematch).

---

# Part E - Format 1: Knockout

## What it is
Single elimination. Lose one match and you are out of the cup. Keep winning until the Final.

## What it is for
Fast, clear champion. Good for small or medium fields when you want drama and a short schedule.

## Why use it
Simple to understand. TV-style bracket. One final match decides the champion.

## When it is used
When the cup format is set to knockout at create time, then Start runs.

## Who does what
- Admin/organizer: create size, Start when enough checked-in players.
- Server: shuffle players, build bracket, insert byes if needed.
- Players: check in, open lobby, Ready, play, advance or eliminate.

## How it creates the bracket
1. Collect checked-in players (classic).
2. Shuffle the list randomly.
3. Pad to the next power of two (2, 4, 8, 16...).
4. Place pairs into Round of N matches.
5. Empty slots become byes (automatic advance).

## Example with 8 players (no abbreviations)
- Round of 8: 4 matches (8 players).
- Semifinals: 2 matches (4 winners).
- Final: 1 match (2 winners).
- Champion: Final winner.
If nobody rematches, that is 7 decisive games in the tree.

## Example with 6 players
Pad to 8. Two players receive byes into the Round of 8 / toward Semifinals path. Four players play first. Then Semifinals and Final as usual.

## Example with 5 players
Pad to 8. Three byes. Only two real first-round games before later rounds.

## Draws in knockout
A draw usually rematches the same two seats until there is a winner (classic rule).

## What you see
Lobby shows the bracket chart. Your next opponent appears when both sides of a match are known.

---

# Part F - Format 2: Round robin

## What it is
Everyone plays everyone else once. No elimination after one loss.

## What it is for
Fairest full comparison in a small group (club night style).

## Why use it
Skill over a full slate. One bad game does not eliminate you.

## When / How it creates
At Start, the system builds the full list of unique pairs. Example with 4 players A B C D: A-B, A-C, A-D, B-C, B-D, C-D = 6 matches.

## Who wins
When every match on the list is finished, the standings table decides place 1 (champion).

## Draws
Classic rematch is typical before a draw permanently sits on the slate.

## What you see
Lobby shows many pairings plus a standings table that updates after results.

## Caution
Match count grows quickly (8 players = 28 games). Keep size small unless you have time.

---

# Part G - Format 3: Swiss

## What it is
A fixed number of rounds. Each round, players are paired with others who have a similar score. You do not play everyone.

## What it is for
Larger fields when a full round robin would take too long.

## Why use it
Balanced schedule. Strong players meet strong players as points separate.

## Who sets how many rounds
Admin only, in the Events catalog map by maximum players.
Example seed map (live database may differ):
- Max 8 players -> 3 rounds
- Max 16 -> 4 rounds
- Max 32 -> 5 rounds
- Max 64 -> 6 rounds
Organizers do not type the round count.

## How pairing works
1. Start builds round 1 (often from enrollment order before points exist).
2. Players Ready and play.
3. When the whole round is finished, sort by points and pair again, avoiding rematches when possible.
4. If odd number of players, one gets a bye (counts as a win for points).
5. After the last round, standings decide the champion.

## What you see
Standings table + current round pairs. Next round appears only after the current round is complete.

---

# Part H - Format 4: Groups then knockout

## What it is
Two phases:
1. Group stage: several small round robins.
2. Knockout: advancers play single elimination.

## What it is for
World-cup style: group games first, then a knockout final path.

## Why use it
Everyone plays several games in groups; still ends with an exciting knockout.

## Who sets group rules (critical)
Admin Events catalog only:
- Target group size (how many players each group aims for; often 4)
- How many advance from each group (often 2)
Organizers cannot pick group size or advance count. They only choose this format if the catalog enables it.

## How groups are created
1. On Start, server shuffles all checked-in players.
2. Deals them into groups using the target size.
3. Builds round-robin matches inside each group.
Nobody hand-picks Group A vs Group B.

## When knockout starts
Automatically when every group-stage match is finished.
There is no second Start knockout button.
Top N from each group (by standings points) enter a knockout bracket (with byes if needed).

## Example
8 players, target group size 4, advance 2:
- Group A: 4 players, 6 group games
- Group B: 4 players, 6 group games
- Top 2 from each -> 4 players into knockout
- Semifinals then Final -> champion

## What you see
First: group standings.
Later: a knockout bracket appears by itself.

---

# Part I - Format 5: Arena

## What it is
A timed open competition. Players repeatedly join a waiting line, get paired, play, then can join again until the arena clock ends.

## What it is for
Busy evenings, casual continuous play, streak scoring.

## Why use it
Maximum games in a time window. Not a single elimination tree.

## Who / When / How
1. Create cup with format arena; duration may be set (often default 60 minutes from admin settings).
2. Start opens the end time.
3. Players open the lobby and tap Join queue (waiting line).
4. Background pairing creates matches (by rating or by score mode, from admin settings).
5. Boards often auto-start.
6. Results add arena points (streaks can raise win value; draws score; losses reset streak).
7. Re-join the waiting line.
8. When time ends (or force finish), ranking by arena points decides the champion.

## Check-in note
Arena does not use classic check-in seeding. Enrolled players who join the waiting line play.

## Late join
If admin allows join while live, new players may still enroll while the arena clock runs. Classic formats do not allow that after Start.

## Unlimited seats (Arena open enroll)
Industry practice: classic brackets stay on fixed sizes (seeded 8 / 16 / 32 / 64 / 128 / 256; mig **492**/**493**). Company sizes 128/256 allow knockout, swiss, and groups→knockout (not round robin). Mass open play uses Arena with either:

- a **high max** (safety ceiling), or
- **null max** (true Unlimited open enroll; no seat full-stop).

On Dama:

- Community hosts pick a catalog size. Admin can create an Unlimited size (`max_players` null, Arena only) or a high-max Arena size. The Host Sizes Unlimited toggle accepts empty max or a high ceiling only (classic-range max with the toggle on is rejected; mig **490** chrome `err_unlimited_max_high_or_empty`; EventsAdminChrome API requires that key fail-closed with the admin SPA).
- Official Arena cups may leave max players empty (Unlimited) or set a high ceiling. Classic Official formats require a fixed max at or below the DB classic seat ceiling (server rejects null and high ceilings).
- A typed max under 2 is rejected (`err_max_players_required` / catalog invalid). It is never coerced into Unlimited.
- UI labels come from database chrome (`unlimited_players_label`). Prize "if full" only appears when a real seat cap exists.
- Null Unlimited sizes and high safety ceilings above the DB classic seat ceiling require Arena only (server rejects classic formats on those sizes).
- Catalog seed `size_unlimited` and heal mig **491** bind `allowed_format_ids` to `client_enums.hosted_event_arena_format` (not a hardcoded format id).

## What you see
Arena countdown clock, Join queue button, arena standings with streaks. Seat line shows DB Unlimited label when the cup has null max or a high safety ceiling (`seat_cap_unlimited` from API).

## Optional cup campaign (separate from cup points and Arena cash)
Who: Players, Community hosts, and admin, while **Cup campaign** is on.
What: An optional sponsor campaign on that Official or Community cup. Players join and play as today. After a verified cup result they can earn win progress or non-cash sponsor points, claim a unique pass, and redeem it. Cup ranking points stay ranking points. Arena win rewards stay a separate cash program.
When: Only if the platform flag is on and that cup campaign is enabled. A cup with no campaign stays as today.
Why: A sponsor can convert players through claim and redeem without changing formats, clocks, or prize modes.
Where: Official lobby, Community lobby, finished match result, player offers, host and admin Cup campaigns menus, web Redeem pass `/events/redeem`, Flutter Redeem pass, Admin Redeem pass `/cup-campaigns/redeem`, and the permanent host or Official door QR.
How: Create the cup as today. Prepare offers while the campaign can still be off. Upload the sponsor logo by drag and drop. Set milestones or points on number fields with up and down arrows. Add social follow pages on Social media if wanted. Set offer expiry as No expiry or Length. Official admin searches the paying account by username or email. Turn the campaign on. Share the existing cup link, existing cup QR, or the permanent door QR as PNG or SVG. After play, host or admin opens Redeem pass, types the code or taps Scan QR, then taps Verify. After a scan, Verify runs. Verify looks up the pass, then marks it used. Full steps: `Dama_Cup_Campaign_And_Sponsor_Offers_Guide`.

## Arena win rewards (separate from cup points)
Who: Arena players, after admin turns the Arena win rewards program on.
What: Real finished Arena wins can count toward an account unlock and a per-cup win gate. Cup arena points stay ranking points. They are not wallet money.
When: During the Arena, the lobby and dashboard show progress. The lobby uses that cup's cash currency for the rate and pending reward. An eligible win toast uses that same cup currency. After the Arena finishes, eligible wins can become a pending reward. The same dispute wait and auto-settle path used for cup prizes credits the wallet later.
Why: Players who do not take the cup prize can still earn a separate Arena win reward when admin enables that cup type.
Where: Player dashboard, Arena lobby, notifications, wallet history label Arena win reward, My tournaments reward amount, and Admin Arena win rewards.
How:
1. Admin opens Arena win rewards and sets the program, rates by currency and cup type, gates, cup-type cash switches, budgets with On and Unlimited, per cup-type max paid wins and max reward with On and Unlimited, podium rule per cup type, Safety fair-play limits with On and Unlimited, and player copy. The same menu links to Tournaments prize settle and Payments payout review.
2. A player wins real Arena games. Stop or resign does not count. Short games below Minimum moves for a counted win, seeded at 8, do not count unless that Safety brake is Unlimited or off. The Safety tab section below explains every fair-play brake. Cup types own the win and money caps. A board that ends after the Arena has already finished does not count. A board that ended while the Arena was still live still counts if that win is recorded just after finish. The board end time and winner are saved when the board ends, so a live win can still count if recording is interrupted. Organizer, admin, and ready-timeout forfeits count only when admin turns Count forfeit wins on. The toast says the unlock or cup progress as done of need, and how many wins remain. Win-reward toasts stay hidden when Arena win reward chrome is missing.
3. The account unlock happens once. Later Arenas skip that first gate.
4. Each Arena still needs its own cup win gate. While that Arena is still live, the dashboard button continues the cup and opens that live Arena, including while the account unlock is still open. After the cup win gate is cleared, the dashboard and Arena lobby show eligible wins, the rate, and the pending reward.
5. When the Arena finishes, a missed cup gate is told in a toast on every Arena cup type, including showcase cups that pay no cash, and including a player who finished that cup with fewer counted wins than the gate. A player whose account unlock is still closed is told that. A player skipped because cash is off, the budget is used, the same-opponent limit, or a zero amount is told that reason. If admin chose only wins after the gate, clearing the gate with no later wins is a zero amount, not a missed cup gate. A player who keeps only the cup prize is told prize only. A player who gets only the win reward is told reward only. A player who gets both is told both amounts stay on separate wallet lines. An eligible reward waits through the dispute window. If a showcase cash cup has no prize dispute stamp, the same admin dispute hours still hold the reward. Auto-settle or admin Settle prizes credits it as its own wallet line, then tells the player how much remains before withdrawal. Reward rows wait until a paid or funded cup has opened prize escrow when that cup locked a cash prize, so podium rules can see the prize share. A paid Arena with no cash prize writes win reward rows after finish. If that cup locked a prize pot but prize escrow cannot write any prize rows, win reward rows still write after finish. If finish wrote no reward rows, the settle pass retries that finished Arena. When the Arena finishes, the live admin rates, gates, caps, podium rule, and cup-type cash rule lock for that cup. Later admin changes apply only to Arenas that finish after the change. After finish, the locked reward amount and eligible wins stay the amounts saved on that cup. Dashboard and lobby pending and settled totals use the same currency shown on that card. If the finished cup paid no win reward and the player has no pending or settled reward, the dashboard says this Arena paid no win reward. After finish, the Arena lobby status follows that cup's own win reward row. If that cup is still waiting for prize escrow before reward rows exist, the lobby and dashboard show pending settle.
6. Withdrawal still uses the current payout review. When the program is on, admin can also require a minimum wallet balance before cash-out. Turning the program off stops new wins and new reward rows. Already pending rewards still settle. While the program is off, the player dashboard and Arena lobby still show the reward card with real backend numbers and the saved program-off status.
Paid, funded free, and showcase free Arenas pay cash only when that cup type is on and its posted budget is above 0, unless that budget is Unlimited or Off. Seeded cash stays off until admin enables the program. Seeded paid and funded free rates are 0.10 USD and 1.00 ETB, with posted budgets so a launch cannot pay without a cap. Showcase cash stays off, and showcase budget seeds at 0.00. Each budget has On and Unlimited. Remaining falls as pending and released rewards use the posted ceiling.

## Arena win reward Safety tab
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

# Part J - Ready, rematch, forfeit (all classic seats)

1. A match exists with two seats filled.
2. Each player taps Ready in the lobby.
3. When both Ready, the live board opens with dual clocks (same pause/resume rules as casual play - see Play guide).
4. Admin/organizer may force-start or rematch when the product allows.
5. Ready-timeout can auto-forfeit a no-show so the cup continues. That forfeit can award the usual cup result.
6. Stop on the live board ends that game, but it does not award standings points or arena points, and it does not show the +Points toast. If nobody has moved yet, Stop is an abort and a classic seat can return to Ready. Clock flag still awards cup points.

---

# Part K - Money words in cups (plain)

| Word | Meaning |
|------|---------|
| Host fee | What the organizer pays to create a Community cup. Not added as player prize by itself. Admin sets an Ethiopia fee and a global fee per host size (currencies from payment_currency), same idea as ads campaign create fees. Ethiopia organizers pay the Ethiopia pair; everyone else pays the global pair. |
| Entry fee | What a player pays to join a paid cup. Hidden on create while Paid game creation is off. |
| Entry fee currency | Official create currency for a paid entry. Hidden while Paid game creation is off. Community create does not show a separate entry fee currency picker. |
| Prize pool | Money available to winners (from entries and optional guarantee). A funded free cup can also have a prize pool from a declared Official prize or a locked Community guarantee. |
| Payout mode | The rule that decides how the prize pool is split among finishers. There are three modes (explained below). |
| Dispute window | Waiting time after finish before prizes lock. |
| Escrow | Holding prizes safely until settle credits wallets. |
| Showcase free cup | Free join, optional prize photos, no wallet prize. |
| Prize image | Picture on the cup card, detail, join screen, and lobby. Presentation only. Does not lock or pay wallet money. |
| Prize pool display | Create switch that turns a cup into a cash-prize cup. Default on create is off. |
| Paid cup with display off | Players pay the entrance fee. Photos may show. Finish pays no cup wallet prize. |
| Paid cup with display on | Cash-prize cup. The pot comes from collected fees. A typed prize number is not required. |
| Funded free cup | Free join, real cash prize locked or declared first, then the same escrow / dispute / wallet credit path as a paid cup. |

Paid enroll example: player taps Enroll -> pays from wallet -> lands in the cup lobby.

Free enroll example: player taps Join or Enroll -> no entry debit -> lands in the cup lobby. If that free cup locked a cash prize, the later prize settle can still credit the winner wallet.

### Free cups and cash prizes (admin toggle)
Who: Admin sets Feature flags. Official admin creates Official free cups. Community host creates Community free cups. Players join.
What: Join stays free. Cash prize is optional and flag-gated.
When: At create or edit, while the needed flags are on.
Why: Some free cups are play-for-result only. Some free cups pay real wallet money after the prize is locked first.
Where: Admin Console -> Feature flags. Admin Tournaments. Hosting create (web + Flutter).
How:
1. Admin opens Feature flags.
2. **Free cup cash prizes** on allows the funded free path. Off returns new free cups to showcase.
3. **Prize pool display** must be on or prize fields stay hidden.
4. Community funded free cups also need **Prize pool guarantee** on, because there is no entry fee pot.
5. Official free funded cup: admin turns prize display on and enters the prize amount. Missing amount is rejected.
6. Community free funded cup: host turns prize display on and locks a guarantee amount from the wallet. Missing amount is rejected. Guarantee stays required.
7. Players join free.
8. Start freezes the pot. Finish escrows prizes. After the dispute window, settle credits winner wallets.
9. If admin later turns **Free cup cash prizes** off, new free cups stay showcase. A free cup that already locked a prize keeps that prize path.

Do not merge **Prize pool display** or **Prize pool guarantee** into **Free cup cash prizes**. Those two flags also control paid cups.

### Paid game creation (admin toggle)
Who: Admin sets Feature flags. Official admin and Community host create cups.
What: When **Paid game creation** is off, newly created cups are forced to free entry.
When: At Official and Community create.
Why: The market can run free-only creation without paid fee fields.
Where: Admin Console -> Feature flags. Admin Tournaments create. Hosting create (web + Flutter).
How:
1. Leave **Paid game creation** off to force free create.
2. Official create hides Make free, Entry fee amount, and Entry fee currency.
3. Community create hides the free-entry switch and the entry fee field. Host fee with currency can still show.
4. Funded free prize fields can still show when Free cup cash prizes and the prize flags are on. Prize currency is not the entry fee currency.
5. Turn the flag on to allow paid entry again.
6. An already paid Official cup stays paid if edited while the flag is off. A free cup cannot become paid until the flag is on again.
7. The server forces new creates to free while the flag is off.

When Free cup cash prizes is on, funded free create forms use the database funded-free prize labels, separate from paid-cup prize labels.

### Paid create with prize photos and no prize number
Who: Official admin or Community host. Players join. Support explains credits.
What: A paid cup can be created with a title, an entrance fee, and prize photos, and with no typed prize number.
When: At paid create, then prize media after create, then finish.
Why: Prize photos are pictures. Prize display is the cash-prize lock. Paid displayed cups build the pot from collected entrance fees.
Where: Admin Tournaments create. Hosting create on web and Flutter. Prize media after create.
How:
1. Prize display starts off on Official create and on Community create.
2. After create, the app can open the prize media step so the host can upload a prize image. That picture does not lock or pay money.
3. If prize display stays off, players still pay the entrance fee. Start does not freeze a cash pot. Finish writes no cup prize rows. Winner wallets are not credited a cup prize.
4. If prize display is on, a typed prize number is not required on a paid cup. The pot comes from collected fees. Official uses enrolled players times the fee, plus any optional declared prize. Community uses collected organizer nets, or a guarantee if that floor is higher.
5. Classic displayed cups freeze at Start. Displayed Arena cups freeze at finish.
6. After finish, dispute wait, and settle, winner wallets can be credited on the displayed cash-prize path.
7. A free cash cup still needs a prize number. Official needs a declared amount. Community needs a locked guarantee.
Full human steps: Cup Create Types, Prize Images, and Wallet Credit Guide.

---

# Part K2 - The three payout modes (full plain explanation)

A payout mode answers one simple question after a paid cup ends, or after a funded free cup that locked a cash prize ends:

**How do we divide the prize pool among the players?**

Who chooses the mode: the organizer (Community) or the admin (Official) when the cup is created. If nobody picks one, the platform uses the default for that format.

When money actually moves: after the cup finishes, after the dispute waiting time, and after settle. Open reports can block settle.

Where you see it: cup create / edit screens, cup lobby prize text, and wallet history after settle.

Why three modes exist: different cups want different fairness stories. Some care only about final place. Some care about how many points you earned. Some want both.

Below, assume a frozen prize pool of **1000** for every example.

---

## 1) Place percent (also called places percent, place %)

### What it does
The prize pool is split **only by finish place** (1st, 2nd, 3rd, and so on). The organizer (or admin defaults) sets percentages that must add up to 100.

Example with 50 / 30 / 20:
- 1st place receives 500
- 2nd place receives 300
- 3rd place receives 200
- Everyone else receives 0 from the pot

### Who it is for
Cups where the story is simple: champion gets the biggest share, runner-up next, and so on. Classic knockout cups often feel natural with this mode.

### What it ignores
It does **not** look at how many points you scored during the cup, how many games you won earlier, or how long you survived if those things do not change your final place label. Place is everything.

### When money is decided
After final standings / final places are frozen for settlement. Your place label (1st, 2nd, 3rd…) maps to the matching percent.

### Plain picture
Think of three envelopes labeled 1st, 2nd, and 3rd. The pot is poured into those envelopes by percent. Whoever ends in that place opens that envelope.

### Good to know
- Percents must sum to 100.
- If only one player is paid (for example 100 / 0 / 0), the whole pot goes to 1st.
- Easy for players to understand at the door.

---

## 2) Share-score (also called score share)

### What it does
The prize pool is split **by points** (standings points or arena points), not by place envelopes.

Everyone who has points in the share set gets a slice of the pot equal to:

their points / total points of all sharing players.

Example: three players have 10, 6, and 4 points (total 20).
- Player with 10 receives 10/20 of 1000 = 500
- Player with 6 receives 6/20 of 1000 = 300
- Player with 4 receives 4/20 of 1000 = 200

### Who it is for
Cups where effort and score matter more than a single Final result. Arena cups often fit this mode. Swiss and round robin can also fit when you want "more points, more money."

### What it ignores
It does **not** pay a fixed "1st place envelope." Finishing first only helps if that also means you hold more points than others.

### Knockout note (important)
In knockout, players who win early rounds can still hold phase win points even if they later lose and leave the bracket. Share-score can still give them a slice based on those points. That is intentional: early winners contributed and are not always left with zero when the mode is score-based.

### Plain picture
Think of the pot as a pie. Each player's points are slices of crust. Bigger score, bigger slice. Place medals are nice, but the pie knife follows the scoreboard.

### Good to know
- If total points are zero, the product cannot fairly share by score (settlement rules fail closed / fall back as designed).
- Rankings can change until the cup fully freezes for settle.
- Harder to explain at the door than place percent, but fairer when many games matter.

---

## 3) Dual purse

### What it does
The prize pool is cut into **two purses** first:

1. **Place purse** - paid by finish place percentages (like place percent).
2. **Performance purse** - paid by points (like share-score).

An admin setting (dual place percent) decides how much of the total pot goes into the place purse. The rest goes into the performance purse.

Example: dual place percent = 60, pot = 1000.
- Place purse = 600 (split by 1st / 2nd / 3rd percents)
- Performance purse = 400 (split by points among scorers)

If place percents are 50 / 30 / 20 inside the place purse:
- 1st gets 50% of 600 = 300 from place
- 2nd gets 180 from place
- 3rd gets 120 from place

Then the 400 performance purse is shared by points the same way share-score works.

A player can receive money from **both** purses (for example: finished 2nd and also earned many points).

### Who it is for
Cups that want both stories at once: reward the podium **and** reward strong overall scoring. Useful when organizers want drama for places without ignoring hard workers who scored a lot.

### What happens if nobody has points
If total performance points are 0, the product fails closed toward full-pot place behavior (place rules take the money path so settlement does not invent a score share from nothing).

### Plain picture
Think of two cash boxes on the table.
- Box A: "Podium money" (place percent).
- Box B: "Score money" (share-score).
The dual place percent decides how much cash goes into Box A vs Box B before anyone is paid.

### Good to know
- Dual purse is not "place percent twice." It is place percent on one slice of the pot, plus score share on the other slice.
- Players should read both the place percents and the dual split when they join a paid cup.
- Settlement still waits for dispute window and clear reports, same as the other modes.

---

## Side-by-side chooser (organizer / admin)

| If you want… | Choose |
|--------------|--------|
| Simple podium story (1st / 2nd / 3rd envelopes) | Place percent |
| Money follows the scoreboard | Share-score |
| Both podium and scoreboard get paid | Dual purse |

| Mode | Pays by place? | Pays by points? |
|------|----------------|-----------------|
| Place percent | Yes (only) | No |
| Share-score | No (only if place equals more points) | Yes (only) |
| Dual purse | Yes (on the place purse) | Yes (on the performance purse) |

### Player tip
Before you pay an entry fee, open the cup lobby and read the prize / payout text. Ask: am I playing for place envelopes, for points, or for both?

### Settlement tip (support)
Prizes do not appear the second the Final ends. Dispute window and settle still apply for every payout mode.

---

# Part L - Format chooser (organizer)

| Your goal | Choose |
|-----------|--------|
| Fast single winner, easy to explain | Knockout |
| Everyone plays everyone | Round robin (keep the field small) |
| Many players, limited time | Swiss (admin sets round count) |
| Groups then finals drama | Groups then knockout (admin sets group size) |
| Continuous play for one timed evening | Arena |

---

# Part M - Who presses which button

| Action | Official | Community |
|--------|----------|-----------|
| Create cup | Admin | Organizer |
| Change Swiss rounds or group size | Admin catalog | Admin catalog |
| Start cup | Admin | Organizer |
| Check-in | Player | Player |
| Ready | Both seated players | Both seated players |
| Join arena waiting line | Player | Player |
| Force finish arena | Admin | Organizer when allowed |

---

# Part N - Troubleshooting in plain words

| What you feel | What it usually means |
|---------------|----------------------|
| I joined but I am not in the bracket | You may have missed check-in, or Start has not happened, or you are looking at the wrong cup |
| Groups finished for me but no knockout yet | Other groups still have unfinished games; knockout waits for all group games |
| I cannot join after Start | Classic formats block that; only Arena may allow late join if enabled |
| What is the lobby? | The cup page (hall), not the chess board itself |
| Why did I get a free win without playing? | That is a bye from padding or odd Swiss count |
| Draw but we play again | Classic rematch rule |
| Draw gave us points | Arena scoring |
| I finished 2nd but got little money | Cup may be share-score or dual purse; points matter, not only place |
| I scored a lot but got nothing | Cup may be place percent only; only place envelopes are paid |
| What is dual purse? | Pot is split into podium money and score money first |
| Free cup asked me to pay | Free join should not debit the wallet. Confirm the cup is free. |
| Free cup showed prize fields | Free cup cash prizes and prize display are on. Join is still free. |
| Free Community create failed on guarantee | Host must lock a guarantee amount, have wallet balance, and pass ID checks if required. Prize pool guarantee must be on. |
| Create still asked for a paid entry while Paid game creation is off | New creates must be free. Official create must hide Make free, entry amount, and Entry fee currency. |
| I stopped a cup game and saw +Points | Cup Stop must not award standings or arena points. Clock flag and no-show forfeit still can. |

---

# Part O - Classroom memory examples

1. Knockout: 8 names in a hat, random pairs, winners play winners, one Final champion.
2. Round robin: 4 friends, each plays each other once, most points wins the night.
3. Swiss: 16 players, only 4 rounds, similar scores meet, odd person may sit out with a bye win.
4. Groups then knockout: two tables of 4, each table plays round robin, top 2 from each table play Semifinals and Final.
5. Arena: one hour open play, keep joining the waiting line, streak bonuses, highest arena points when the hour ends.
6. Place percent: pot 1000 with 50/30/20 -> three envelopes 500, 300, 200 for 1st, 2nd, 3rd.
7. Share-score: pot 1000; points 10, 6, 4 -> slices 500, 300, 200 by scoreboard.
8. Dual purse: pot 1000 with 60% place purse -> 600 for podium envelopes and 400 for score slices.

---

# Related guides
- Complete App Guide: roles, apps, wallet overview
- Play and Matchmaking Guide: board, clocks, pause/resume, Ready on the live board
- Wallet Guide: entry fees, host fees, payouts


# 21. Organizer Runbooks by Format

## Knockout runbook
1. Create size power-friendly (8/16/32) when possible to reduce bye confusion.
2. Share invite early; kick ghosts before Start.
3. Remind players to check in.
4. Start; paste bracket screenshot to your chat group.
5. Watch Ready timeouts; force-start only when policy allows.
6. After final, share result card; wait settle.

## Round robin runbook
1. Keep fields small (4-8) because game count grows fast.
2. Publish expected game count to players (n*(n-1)/2).
3. Start; players grind the slate; champion is standings leader at the end.
4. Do not expect early elimination drama - everyone keeps playing.

## Swiss runbook
1. Confirm admin rounds map for your max size before advertising "3 rounds" or "5 rounds".
2. Explain byes to odd counts.
3. After each round completes, announce new pairings.
4. Final standings decide placements for payout mode.

## Groups+KO runbook
1. Tell players group size and advance count come from platform catalog (you cannot change them).
2. Start; publish group lists.
3. Require all group games finished before expecting KO.
4. When KO appears automatically, treat it like a normal knockout from there.

## Arena runbook
1. Set duration; announce hard stop time.
2. Explain points (win/draw/loss/streak) from admin settings.
3. Players should re-queue quickly between games.
4. If chaos, force finish; then settle.

# 22. Admin Catalog Change Checklist

Before editing Events catalog in production:
1. Snapshot current sizes/formats/fees/Swiss map/groups rules.
2. Disable a format before removing it from marketing. Turning Enabled off hides that format from Community create and from the public catalog until you turn it on again.
3. Change Swiss rounds map only between seasons if players already enrolled expecting N rounds.
4. Changing groups size/advance mid-season confuses organizers who already advertised structure.
5. After save, create a staging Community cup per enabled format and Start with test accounts.

# 23. Player FAQ (Competition)

Q: I joined but I am not in the bracket.
A: Classic formats seed checked-in players at Start. If you missed check-in, you are out of the seed.

Q: We drew - why is there another game?
A: Classic formats rematch on draws instead of writing a terminal draw row.

Q: Why can't I join after the cup started?
A: Classic formats block post-start join. Arena may allow late join only if admin enabled it.

Q: Why is an Official cup missing from the Official list?
A: Admin may have set that cup to Private. Ask for the Official join code, then open it from the Official join code box. After you enroll, it also shows under Mine.

Q: Why is a format missing on Community create?
A: Admin turned that format off on the Events Formats tab. The host create list shows only enabled formats. The current default keeps Arena on and keeps the other formats off until admin turns them on.

Q: Where is the Start knockout button for groups?
A: There is none. Promotion is automatic when every group match finishes.

Q: My private cup game is not on Watch.
A: Correct. Private Community and private Official bracket games are hidden from the public Watch rail. Enrolled players can still spectate a private Official game.

Q: When do I get prize money?
A: After finish, dispute window, and settle (blocked if reports are open). A showcase free cup pays no wallet prize. A paid cup with prize display off also pays no wallet prize, even if prize photos showed. A paid cup with prize display on can pay from collected entrance fees even if nobody typed a prize number. A funded free cup can pay a wallet prize even though join was free.

Q: Why is a free cup showing a cash prize?
A: Admin turned Free cup cash prizes on, and that cup locked or declared a prize. Players still join free.

# 24. Official vs Community Side-by-Side Tasks

| Task | Official | Community |
|------|----------|-----------|
| Create | Admin | Organizer |
| Pay host fee | No | Yes |
| Start | Admin | Organizer |
| Enroll players | Players | Players |
| Kick before live | Admin tools / product | Organizer kick |
| Arena force finish | Console | Organizer/console |
| Catalog fees | Admin sets | Organizer pays/picks |
| Discovery | Official tab | Community or code |
| Free join | Yes | Yes |
| Showcase free cup (no cash prize) | Yes, if prize display stays off | Yes, if prize display stays off |
| Funded free cup cash prize | Admin declares prize amount when flags allow | Host locks guarantee from wallet when flags allow |

# 25. Payout Mode Teaching Examples (non-technical)

Assume frozen pot = 1000. Full chapter: Part K2 in this Formats Guide.

## Place percent (places_percent) - podium envelopes
Who: cups that only care about final place.
What: percents on 1st / 2nd / 3rd (must sum to 100).
Example 50/30/20: 1st 500, 2nd 300, 3rd 200.
Why: easy to explain at the door.
Ignores: points that do not change place.

## Share-score (score_share) - scoreboard pie
Who: cups where points are the fairness story (often arena).
What: each sharer gets (their points / total points) of the pot.
Example points 10, 6, 4 (total 20): 500, 300, 200.
Knockout note: early-round winners can still hold phase points after they are eliminated, so they can still share.
Why: money follows effort on the scoreboard, not only the Final medal.

## Dual purse (dual_purse) - two cash boxes
Who: cups that want both podium drama and score fairness.
What: admin dual place percent splits the pot into a place purse and a performance purse.
Example dual place percent 60: place purse 600 (then 50/30/20 inside it), performance purse 400 (then by points).
A player can be paid from both boxes.
If total performance points are 0, product fails closed toward full-pot place behavior.
Why: reward finish place and strong overall scoring in one cup.

# 26. Ready Timeout Explainer

If one seat taps Ready and the opponent never does, a worker can auto-forfeit the no-show after competition_match_ready_timeout_seconds when auto-forfeit is enabled. Lobby shows ready_timeout_blurb from chrome. This applies to Official and Community classic matches.

# 27. Competition Support Severity

| Severity | Example |
|----------|---------|
| P0 | Prize double-pay; pot freeze stuck; settle with open reports |
| P1 | Start fails with full check-ins; groups never promote |
| P2 | QR download filename wrong; toast wording |
| P3 | Badge color / empty state copy |

# 28. Document Control (Competition Bible)
Update when catalog, engines, arena settings, payout modes, free cup cash prize flags, paid prize display and prize images, Arena win reward Safety fair-play, Cup types win and money caps and Cup types budgets with remaining and Unlimited, or hub URLs change.


# 29. End-to-End Story - Community Swiss Weekend

## Friday night (organizer Maya)
1. Maya opens Hosting, confirms wallet balance covers host fee.
2. Creates public Swiss cup, max 16, entry fee set from catalog guidance, payout places_percent.
3. Pays host fee; shares `/?view=tournaments&source=community&code=...` to a club chat.
4. Downloads QR for the venue poster.

## Saturday morning (players)
1. Fourteen players join and pay entry (auto-approved).
2. Maya waits for two more; kicks one duplicate account test seat and they rejoin cleanly.
3. Check-in window opens; thirteen check in.
4. Maya Starts. Only checked-in seats seed. Swiss rounds map says 4 rounds for max 16.

## Saturday afternoon
1. Round 1 pairings appear; both seats Ready; clocks arm; boards open.
2. One no-show hits Ready timeout and is forfeited.
3. Round completes; round 2 pairings generate.
4. Players watch standings between rounds.

## Sunday
1. Final round ends; standings freeze champion path for places%.
2. Dispute window begins; one report is filed then dismissed by admin.
3. Settle credits top places; Maya reviews Hosting analytics gross/commission/net.
4. Maya shares result card PNG.

# 30. End-to-End Story - Official Arena Night

1. Admin creates Official arena, duration 60, paid entry, score_share payout.
2. Players enroll from Official tab; notifications fire tournament_created.
3. Admin Starts; arena_ends_at set; pot freeze deferred to finish for platform arena.
4. Players join arena queue; worker pairs; streak points apply on consecutive wins.
5. Late joiner enters because allow-join-while-live is on.
6. Admin force-finishes five minutes early for venue closing.
7. Freeze at finish; escrow; dispute; settle by score_share.

# 31. Groups+KO Classroom Example (Names)

Players: A B C D E F G H.
Admin catalog: group size 4, advance 2.
Start shuffle example:
- Group 1: A C F H
- Group 2: B D E G
Each group plays RR (6 games).
Standings top 2 each: A,C and B,E.
KO semis: A vs B, C vs E; winners to final.
No one pressed "promote".

# 32. Competition URL Cheatsheet for Support

| Player says | You send |
|-------------|----------|
| Where are Official cups? | `/?view=tournaments` filter Official. Public Official cups are listed. A private Official cup is not listed. |
| I have an Official join code | Official hub Official join code box, then Open cup |
| I have a Community invite code | `/?view=tournaments&source=community&code=CODE` |
| My lobby | `/?view=tournaments&id=ID` |
| My board | `/?gameId=ID` |
| Watch | `/?view=spectate&gameId=ID` |
| I want to host | `/events/events?create=1` after sign-in |

# 33. Competition Bible Closing Checklist
- [ ] Catalog formats enabled match marketing
- [ ] A format turned off is hidden from Community create, then turned back on after the check
- [ ] Official create defaults to Public, and a Private Official cup opens only with its join code
- [ ] Swiss map documented for organizers
- [ ] Groups size/advance documented as admin-only
- [ ] Arena settings reviewed
- [ ] Prize flags reviewed (Prize pool display, Prize pool guarantee, Free cup cash prizes)
- [ ] Paid game creation flag matches the market plan
- [ ] Sample Official and Community create store board size 8x8 or 10x10
- [ ] Sample cup per format started in staging
- [ ] Go Live flag on when hosts will stream
- [ ] Player web app origin is the real public site (not localhost)
- [ ] Sample Generate + Pin + OBS Browser Source checked in staging

---

# Part P - Go Live and OBS Browser Sources (full human path)

This section is the streaming bible for Community cups (and the same Go Live panel when the product shows it on a cup the host manages). Digital Dama never stores YouTube, Twitch, Facebook, or other platform stream keys. The host streams with their own encoder. Dama only gives secure web pages that OBS (or similar) can load as Browser Sources.

Related trust rules (phone / ID verify before Generate): Host Trust and Scammer Protection Guide.

## Words first

| Word | Meaning |
|------|---------|
| Go Live | Hosting Manage tab that creates and shows OBS Browser Source links for one cup |
| Browser Source | An OBS source type that loads a web URL like a tiny browser inside the scene |
| Pack | One separate link / one OBS job (Board, Overlay, Chat, Vote, Ticker, Intermission, or Director) |
| Token | Long secret in the URL. Treat it like a password. Prefixes: `glb_` Board, `glo_` Overlay, `glc_` Chat, `glv_` Vote, `glt_` Ticker, `gli_` Intermission, `gld_` Director |
| Pin match | Choose which live game Board and Overlay (and related packs) show. Auto lets the product pick when only one live game fits |
| Player web app origin | Admin Progression setting for the public player site (example `https://www.opendama.com`). Every Go Live URL starts with this. No trailing slash |
| Producer packs | Optional links beyond Board + Overlay: Chat, Vote, Ticker, Intermission, Director |
| Revoke | Kill every current Go Live link for that cup. Old pastes stop working |
| Expire | Links also stop after the session expiry time shown in the panel (default about 72 hours; hard cap about 168 hours) |
| Snapshot poll | Each Browser Source page refreshes from Dama about once per second while open |

## Who / What / When / Why / Where

Who:
- Admin: turns Go Live on and sets the public web origin once
- Cup organizer who is phone-verified or government-ID-verified: generates links, pins a match, pastes into OBS
- Unverified organizer: can open the Go Live tab when the flag is on, but Generate stays blocked until phone or ID verify
- Players: play normally on Dama (they do not paste OBS links)
- Viewers on YouTube/Twitch/etc.: watch the host stream (not the raw Go Live URL)

What: Modular OBS graphics for one cup session (board, overlay, optional chat/vote/ticker/intermission, or one combined Director layout).

When: After the cup exists, preferably when a match is live or about to be live. Links can be generated earlier; the board may say waiting until a live pinned match exists.

Why: Hosts can put Dama graphics over camera without giving Dama their platform stream key.

Where:
- Admin: Progression (Player web app origin); Feature flags (Go Live enabled)
- Host web: Hosting Manage cup -> Go Live tab
- Host Flutter: same Manage -> Go Live panel
- OBS: Sources -> Browser (one source per pack, or one Director)
- Public pack pages: `{origin}/go-live/{pack}/{token}` (board, overlay, chat, vote, ticker, intermission, director)

## Admin setup (do once per environment)

1. Open Admin Console -> Progression.
2. Set **Player web app origin** to the real player site with `https` and no trailing slash (example `https://www.opendama.com`). Save.
3. Open Feature flags and turn **Go Live** on (catalog description: verified hosts get tokenized Browser Source links; stream keys stay in the encoder).
4. Confirm Hosting / public events flags match your market so hosts can create and manage cups.

If origin stays `http://localhost:3000`, every generated link points at the host machine only and will fail for real OBS PCs and viewers.

## Host steps (web or Flutter)

1. Sign in as the cup organizer.
2. Confirm phone verify or government ID verify (Generate requires one of these). See Host Trust bible.
3. Open Hosting -> manage that cup -> **Go Live** tab.
4. Read the in-panel stream destination checklist (OBS / encoder steps). It reminds you: stream key stays in OBS; paste Overlay and Board Browser Sources; then start streaming.
5. Under match select: leave **Auto** or pick a live game (`player A vs player B`). If no live game yet, the panel says so; you can still Generate, and Board/Overlay may wait until a live pin exists.
6. Tap **Generate links**. The panel shows Board, Overlay, expiry time, and optional producer packs (Chat, Vote, Ticker, Intermission, Director). Generate rotates the whole set: old tokens die; new ones appear.
7. If you need a different on-air game after Generate, change the match select and tap **Pin match**.
8. Copy each URL with the copy icon (it flips to a check briefly). Do not post tokens in public chat or social posts.
9. When the show ends, or if a link leaked, tap **Revoke links**, then Generate again for the next broadcast.
10. If an older Board/Overlay-only session is missing producer packs, tap Generate again to mint the full pack set.

Cannot: Store a YouTube/Twitch stream key inside Dama. Cannot Generate while unverified. Cannot use revoked or expired tokens. Cannot open another host cup Go Live without permission.

## What each pack is for

| Pack | Token prefix | URL path | What the page shows | Suggested OBS size | Tip |
|------|--------------|----------|---------------------|--------------------|-----|
| Board | `glb_` | `/go-live/board/{token}` | Match board + seat names/clocks | about 1280x720 | Main graphics for the game |
| Overlay | `glo_` | `/go-live/overlay/{token}` | Names/clocks over camera (transparent page) | about 1920x1080 | Keep OBS default transparent CSS |
| Chat | `glc_` | `/go-live/chat/{token}` | Live chat strip | about 480x720 | Optional; stack only if you need it |
| Vote | `glv_` | `/go-live/vote/{token}` | Active vote / poll graphic | about 640x360 | Optional |
| Ticker | `glt_` | `/go-live/ticker/{token}` | Thin lower rail / status / next match | about 1920x80 | Optional |
| Intermission | `gli_` | `/go-live/intermission/{token}` | Break / next round card | about 1280x720 | Optional between games |
| Director | `gld_` | `/go-live/director/{token}` | One combined layout (board + overlay zones + chat + vote) | 1920x1080 | Use when you want a single paste |

Simple show: Board + Overlay, or only Director. Richer show: add Chat, Vote, Ticker, or Intermission as extra Browser Sources. All packs for one cup share one session: they expire together and revoke together.

## OBS / encoder steps (human)

Same idea as the in-app checklist (platform-agnostic; works for YouTube, Twitch, Facebook, custom RTMP, or a switcher):

1. Open OBS (or another encoder that supports a Browser / webpage source).
2. Settings -> Stream: pick the service and paste that platform stream key there only. Never into Dama.
3. Add **Browser Source** for Overlay. Paste the Overlay URL. Width/height about 1920x1080. Keep default transparent CSS.
4. Add **Browser Source** (or Window Capture) for Board. Paste the Board URL. Width/height about 1280x720.
5. Optionally add more Browser Sources for Chat, Vote, Ticker, Intermission, or use one Director URL instead of stacking many.
6. Place sources in the scene (camera under Overlay, Board beside or full frame, etc.).
7. Start streaming (or send the program feed to TV / production). When players move and clocks tick, the Browser Source pages refresh from Dama automatically (about once per second).

If the page says waiting for a live match: keep the source; Pin match or wait until a cup board is live.

## How the picture stays correct end to end

1. Players play on Dama as usual.
2. Host pins the live match (or Auto / only one live match exists).
3. Each Browser Source loads its tokenized page and polls the public Go Live snapshot API.
4. Board, overlay, and packs update. OBS composites them into the outgoing stream.
5. Viewers watch the platform stream. They do not need the Go Live URL.

## Security and hygiene

- Treat every Go Live URL as secret. Anyone with the URL can load that graphic.
- Revoke after the stream or if leaked.
- Links expire at the time shown in the panel (default about 72 hours from Generate; max about 168 hours by platform settings).
- Generate or Revoke replaces the whole set; regenerate to get new tokens for every pack.
- Localhost origin is for local testing only, never for a real broadcast PC.
- Stream keys never leave the encoder / streaming platform.

## Support cheatsheet

| Someone says | You check |
|--------------|-----------|
| Links say localhost | Admin Progression -> Player web app origin must be the public `https` site; then Revoke + Generate |
| Generate blocked / verify required | Host needs phone KYC or document KYC (Host Trust bible) |
| Blank / cannot open URL | Web and API must be reachable at that origin; OBS machine needs internet to that host |
| Waiting for a live match | Pin match (or Auto); confirm a cup game is actually live |
| Old link dead | Expired or Revoked; Generate again |
| Missing Chat/Vote/Ticker packs | Older session before packs; Generate again to mint the full set |
| Where is Go Live? | Hosting Manage that cup -> Go Live (flag must be on; host must be organizer) |
| Do we need their stream key? | No. Never. Key stays in OBS / the streaming platform |

## Closing checklist for Go Live
- [ ] Origin is public https site (no trailing slash)
- [ ] Go Live feature flag on
- [ ] Host is phone-verified or ID-verified
- [ ] Host can open Manage -> Go Live
- [ ] Generate shows Board + Overlay + producer packs + expiry
- [ ] Pin match (or Auto) selects the on-air game
- [ ] Copy icon works (check briefly after copy)
- [ ] OBS Browser Source loads and updates
- [ ] Revoke kills old URLs

## Optional cup campaign checklist
- [ ] Cup campaign flag starts on, and a cup with no campaign stays as today
- [ ] Cup is created as today before the campaign is turned on
- [ ] Offers and flash hours can be prepared while the campaign is still off
- [ ] Sponsor logo uploads by drag and drop
- [ ] Offer expiry uses length plus hours, days, weeks, or months
- [ ] Existing cup QR and share link still open the cup
- [ ] Permanent host or Official door QR opens the current allowed cups
- [ ] Same opponent cap counts linked devices and accounts
- [ ] Social follow points can be added for more than one page
- [ ] Offers stay hidden on a cup with no campaign
- [ ] Host or admin opens Redeem pass, types the code or taps Scan QR, then one Verify looks up the pass and marks it used
- [ ] A used pass cannot be reused
- [ ] Sponsor points never enter the cash wallet
Full steps: `Dama_Cup_Campaign_And_Sponsor_Offers_Guide`.
