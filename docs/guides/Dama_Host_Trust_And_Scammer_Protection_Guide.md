# Dama - Host Trust and Scammer Protection Bible

Non-technical bible. Who / What / When / Why / Where / How.
Covers Community cup host trust (migrations 522 to 529), cash KYC, escrow, and admin review.
Technical detail also lives in `docs/architecture.md` and the Wallet / Competition guides.

---

## 1. What problem this solves

Who: Players paying into Community cups, and organizers hosting them.
What: Stops unpaid "ghost" hosts from taking entry money or promising prizes they cannot cover.
Why: Real-money cups need identity, limits, and held funds before risk grows.
Where: Community Hosting cups (not VS-AI, not casual free play).
How (three layers):
1. Know who people are (age, phone, optional government ID).
2. Limit how many paid cups a new or risky host can run at once.
3. For guaranteed prizes, lock real wallet money so the promise is real.

Money protection (escrow) and identity limits (KYC + caps) work together.

---

## 2. Trust badges (what players see)

| Host state | Badge players see | Plain meaning |
|------------|-------------------|---------------|
| Nothing verified | Unverified host | Can still host showcase free cups. A funded free cup that locks a guaranteed prize still needs the guarantee ID and wallet rules. |
| Phone verified | Phone verified | Can create paid cups (with limits) |
| Government ID verified | Verified host | Can also promise a guaranteed prize floor |

ID ranks above phone. Badge text comes from the database, not invented app copy.

Players see badges on cup cards, hoster pages, profiles, dashboards, player inspect, leaderboard / players lists when stamped, Watch seats and spectators, and admin user / events views.

Important: joining a cup does **not** require the host badge. The badge is information. Paying to join still requires the **player's** own cash checks.

---

## 3. Player path: "Can I play for money?"

Who: Signed-in player.
What: Pass cash checks before paid join, enroll, checkout, receipt, or payout.
When: Any paid money action.
Why: Store / RMG rules and anti-abuse.
Where: Wallet, Settings compliance, Enroll / Join paid flows (web + Flutter).
How:
1. Confirm age when policy requires.
2. Verify phone when phone KYC is required.
   - Cash phone OTP off (default): saving the phone verifies it.
   - Cash phone OTP on: save phone, then enter the code.
3. Country must be allowed and cash must be turned on for that market.
4. Fresh location check when policy asks.
5. Government ID when required for cash-out.

Showcase free cups, free tournament seats, and casual non-cash play skip these player money checks. A funded free Community cup still skips player join cash checks, but the host lock uses the guarantee ID and wallet rules.

---

## 4. Host: creating a cup

Who: Community organizer.
Where: Hosting create / reopen (web + Flutter).
When: Creating or reopening a cup.

### Free cup
Anyone can create a showcase free cup.
No phone check, no ID check, no "how many paid cups are you already running" check for money risk.
It is community / practice style hosting, not cash entry.
Hosts may still add a description and reward images (prize thumbnail + gallery, mig **533**; admin list thumb heal **534**) so players see what winners are promised. That is presentation only: the app does not lock or pay those pictured rewards from the wallet.

### Free cup with a cash prize (admin toggle)
Who: Community host, after admin turns Feature flags **Free cup cash prizes** on.
What: Players still join free. The host may lock a real cash prize.
When: Creating a free Community cup while **Free cup cash prizes**, **Prize pool display**, and **Prize pool guarantee** are on.
Why: Join stays free, but the prize is real because the host locked the money first.
Where: Hosting create (web + Flutter). Admin Feature flags.
How:
1. Host leaves prize display off to keep a showcase free cup. No wallet lock.
2. Host turns prize display on only if they want a cash prize.
3. Guarantee is then required. Host enters the amount.
4. System checks government ID when policy requires it, and checks wallet balance.
5. Create holds the amount with the host fee, or does neither.
6. Players join free.
7. Cancel before start releases the hold. Start captures it into the pot. Finish pays winners after the dispute window.
If **Free cup cash prizes** is off, this path is hidden. New free cups stay showcase.

### Paid cup (players pay to join)
Paid create is available only while Feature flags **Paid game creation** is on. When that flag is off, Hosting create is forced to free entry, and the paid-host money gates are not opened by a new create.

Before the cup is created, the host must:

1. **Be allowed to use cash** (same rules as a player: age, country, phone when required).
2. **Verify their phone** (so we know who is collecting entry money). Default policy requires this.
3. **Not already run too many open paid cups at once**
   - Brand new host: only **1** paid cup open until they have **finished 3** paid cups cleanly.
   - After that (phone only): up to **3** open paid cups.
   - If they verified government ID: up to **25** open paid cups.
4. **Not look abusive**
   - Too many open player reports against them, or
   - They cancel paid cups too often
   → they cannot create another paid cup until that cools down.

In one line: paid hosting = phone verified + not overloaded + not flagged as a flaky or scammy host.

These paid checks also apply when reopening a paid cup.

### Paid cup, prize photos, and prize display
Who: Community host. Players join. Support explains credits.
What: A paid cup can show prize photos with no typed prize number. Photos do not lock or pay wallet money.
When: At paid create, then prize media after create, then finish.
Why: Players who paid an entrance fee need a clear rule for whether a cash prize exists.
Where: Hosting create and manage media, web and Flutter.
How:
1. Host may create a paid cup with a title and entrance fee, then upload a prize photo after create.
2. If prize display stays off, the cup collects entrance fees and pays no cup wallet prize after finish.
3. If prize display is on, a typed prize number is not required. Collected organizer nets build the pot. After finish, dispute wait, and settle, winner wallets can be credited.
4. A guaranteed floor is optional on a paid cup. It stays required on a free Community cash cup.
5. A prize photo never replaces prize display, a guarantee, or wallet settle.
Full human steps: Cup Create Types, Prize Images, and Wallet Credit Guide.

---

## 5. Document KYC (government ID)

Who: Anyone who needs cash-out and/or guaranteed prize hosting.
What: Photo ID (front, selfie; back unless passport) plus legal name and document type.
When: Settings / wallet gate; then auto or admin review.
Why: Stronger identity than phone alone.
Where: Document KYC panels (web + Flutter); Admin → Payments → KYC.
How:
1. Upload allowed ID photos.
2. Save draft, then submit.
3. If KYC auto-approve is on (default): approved right away → Verified host.
4. If auto-approve is off: stays pending until an admin approves or rejects.
5. Approve = document verified. Reject = stamp cleared.

Admins toggle auto-approve on Feature Flags and Events admin.

---

## 6. Guaranteed prize cup (extra protection)

This is usually a paid cup where the host promises: "Even if few people join, the prize pot will be at least X."
When Free cup cash prizes is on, a free Community cup that shows a cash prize must use this same lock, because players paid no entry fee.

That promise is only allowed if:

1. **Their government ID is verified** (stronger than phone).
2. **They already have enough money in their wallet** to cover that promise (plus the normal host fee).

### What happens to the money (timeline)

1. **When they create the cup**  
   The system locks the promised prize amount in their wallet and takes the host fee together.  
   If locking fails, the cup is not created. No half-done state.

2. **If they cancel before the cup starts**  
   The locked money is unlocked and returned to the host.  
   Players who paid entry are refunded under normal cancel rules.

3. **When the cup starts**  
   That locked money becomes the minimum prize pot.  
   It is no longer the host's free cash; it is committed to the competition.

4. **When the cup finishes**  
   Winners are paid from the pot through the normal path: results held → short dispute window → pay out.

5. **If payout math is broken**  
   The system refuses to pretend everything is fine.  
   It errors instead of paying wrong or saying "success" with no payouts.

In one line: guaranteed cup = ID verified + money locked up front so the prize floor is real, not a promise.

Display pot uses the larger of (entry fees collected, guaranteed floor). That number freezes when the cup starts.

---

## 7. Tiny comparison

| Cup type | What host needs | What protects players |
|----------|-----------------|------------------------|
| Free showcase | Almost nothing | No entry money at risk |
| Free + cash prize | ID + wallet lock of the guaranteed prize at create | Join stays free; locked prize is real money held by the system |
| Paid, prize display off | Phone + open-cup limits + reputation | Entry fees are collected. Photos may show. No cup wallet prize after finish. |
| Paid, prize display on | Phone + open-cup limits + reputation | Pot from collected fees. A typed prize number is not required. Winners can be credited after settle. |
| Paid + guaranteed prize | ID + wallet lock at create | Promised floor is real money held by the system |

### Join / enroll (player side)

| Action | What is checked |
|--------|-----------------|
| Join free Community cup | Signed in, cup open, seats left. Still true when the cup locked a cash prize. |
| Join paid Community cup | Above + player cash checks + wallet entry |
| Enroll free tournament | Seat / window rules |
| Enroll paid tournament | Cash checks + wallet |
| Casual matchmaking (non-cash) | No cash checks |

---

## 8. Admin surfaces

| Surface | What to do |
|---------|------------|
| Payments → KYC | Approve / reject ID when auto-approve is off |
| Feature Flags / Events | Turn KYC auto-approve on or off |
| Feature flags | Paid game creation on or off. Free cup cash prizes on or off. Prize pool display and Prize pool guarantee stay separate. |
| Sales → Host trust policy | Edit phone/ID gates, open-cup caps, and reputation thresholds |
| Cash allowlist | Edit allowed countries |
| Users / Events | See phone / ID status and host badges |
| Progression | Match clocks (separate topic; default time for AI / Challenge / queue) |

The numeric caps live in database policy. Admins edit them on Sales → Host trust policy.

---

## 9. End-to-end stories

### A) First paid cup (no guarantee)
1. Organizer confirms age and phone.
2. Creates a paid cup.
3. System checks cash rules, phone, open-cup limit (1 if new), and reputation.
4. Host fee is taken; cup goes live.
5. Badge shows Phone verified.

### B) Guaranteed prize cup
1. Organizer verifies government ID (auto or admin).
2. Creates a cup with a guaranteed floor and enough wallet balance.
3. System locks the floor money and creates the cup together (or does neither).
4. Cancel before start: money unlocked. Start: money becomes the pot floor. Finish: winners paid after dispute window.

### B2) Free Community cup with a locked cash prize
1. Admin leaves Free cup cash prizes, Prize pool display, and Prize pool guarantee on.
2. Host verifies government ID if guarantee policy requires it.
3. Host creates a free cup, turns prize display on, and locks the guarantee amount.
4. Players join free.
5. Cancel before start unlocks the hold. Start captures it. Finish pays winners after the dispute window.

### C) Player joins paid cup
1. Player passes their own cash checks.
2. Pays entry from wallet.
3. Sees the host badge (information only).

### D) Manual KYC mode
1. Admin turns KYC auto-approve off.
2. Player submits ID; it stays pending.
3. Admin approves; host becomes Verified host; higher open-cup limit; can offer guarantees.

---

## 10. Go Live / OBS (verify before Generate)

Who: Community cup organizer who wants OBS Browser Source graphics.
What: Generate secure Board / Overlay / producer pack URLs for OBS. Dama never stores the platform stream key.
When: After the cup exists; when Feature flag Go Live is on.
Why: Streaming graphics without handing stream keys to Dama.
Where: Hosting Manage cup -> Go Live (web + Flutter). Full pack list, Pin match, OBS sizes, revoke: Competition Formats Guide Part P.
How:
1. Host must be **phone verified or government ID verified**. Unverified hosts see the panel but Generate stays blocked.
2. Admin must set Progression **Player web app origin** to the real public `https` player site (not localhost).
3. Host taps Generate, copies links (copy icon -> brief check), pastes into OBS Browser Sources, keeps the stream key only in OBS.

Cannot: Generate Go Live while completely unverified. Cannot put YouTube/Twitch/Facebook stream keys into Dama.

---

## 11. What is not blocked on purpose

- Showcase free Community cups and free enroll
- Player cash checks on free join, even when the free cup locked a cash prize
- Casual non-cash matchmaking
- Guest practice vs AI
- Phone save without OTP when Cash phone OTP is off
- ID auto-approve when KYC auto-approve is on (default)
- Opening the Go Live tab to read the checklist (Generate still needs verify)

Paid create, paid join, paid enroll, payout, and guaranteed pots always run the real checks. A funded free Community cup guarantee is a guaranteed pot, so those guarantee checks still run for the host.

---

## 12. Desk card (ops)

- Lock prize money for guarantees; do not trust empty promises
- Paid game creation on Feature flags: off forces new Community creates to free entry; on allows paid create and the paid-host gates
- Free cup cash prizes on Feature flags: on allows funded free cups; off returns new free cups to showcase
- Community funded free cups need Prize pool display and Prize pool guarantee on
- Phone for paid create (default)
- Government ID for guarantees and often for cash-out
- Open paid cups: new host 1 / phone 3 / ID 25
- Too many reports or cancel-heavy hosts: block paid create
- KYC auto-approve on = instant ID; off = Payments → KYC
- Badges: Unverified host / Phone verified / Verified host
- Go Live Generate needs phone or ID verify; stream key stays in OBS only (Competition Formats Part P)

---

## 12a. Optional cup campaign and unique passes
Who: Community hosts and players on a cup whose campaign is on.
What: An optional sponsor campaign. Players can unlock a unique offer pass. Host or admin opens Redeem pass, types the code or taps Scan QR, then taps Verify. After a scan, Verify runs. Verify looks up the pass, then marks it used. Sponsor points are not wallet money and are not a host prize guarantee.
When: While **Cup campaign** is on, and only if that cup campaign is enabled.
Why: Host trust still protects entry money and guaranteed prizes. A unique pass is conversion proof, not cash-out.
Where: Host Cup campaigns menus, player offers, web Redeem pass `/events/redeem`, Flutter Redeem pass, Admin Cup campaigns menus, Admin Redeem pass `/cup-campaigns/redeem`, and the permanent door QR.
How: Create the cup under the current trust rules. Prepare offers while the campaign can still be off. Upload the sponsor logo by drag and drop. Add social pages on Social media if wanted. Then turn the campaign on. Share the existing cup QR or the permanent door QR as PNG or SVG. Redeem happens when host or admin opens Redeem pass and verifies the unused pass. A used pass cannot be reused. Existing cup join QR stays. Same opponent cap counts linked user accounts, device fingerprint, visitor id, and fingerprint with IP or user agent. GPS corroborates a device signal. Cafe Wi-Fi IP alone does not merge players. Social follow claims need a device fingerprint and refuse the host claiming their own campaign. Full steps: `Dama_Cup_Campaign_And_Sponsor_Offers_Guide`.

## 12b. Arena win rewards and funded cups
Who: Community hosts and players in Arena cups.
What: Arena win rewards are a platform program, not a host guarantee. A host lock still covers only the promised prize floor.
When: After admin turns Arena win rewards on for paid or funded free Arena cups.
Why: Host trust still protects entry money and guaranteed prizes. Win rewards do not replace the host lock, and they do not come out of the locked prize unless admin later chooses that and the lobby shows it.
Where: Hosting create stays the same. Player dashboard and Admin Arena win rewards show the new program.
How: Hosts keep the current free, paid, and funded-free create rules. Players still join free on free cups. Showcase free cups stay ranking-only unless admin enables cash for that cup type and sets a budget above 0, unless that budget is Unlimited or Off. Paid and funded free Arena cups can use their own saved rate, caps, podium rule, and budget. Cash stays unpaid for a cup type while that budget is 0 with On and Unlimited off. Remaining falls as pending and released rewards use the posted ceiling. Turning the program off stops new reward rows. Already pending rewards still settle.

## 12c. Arena win reward Safety for hosts and players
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


## 13. Document control

Update this bible when host trust policy, KYC flags, money lock / unlock / start / finish, free cup cash prize flags, paid prize display and prize images, Arena win reward Safety fair-play, Cup types win and money caps and Cup types budgets with remaining and Unlimited, badge surfaces, Go Live verify rules, cup campaign redeem rules, Social media follow claims, or door QR PNG and SVG download change.
Keep Markdown sources and `docs/guides/downloads/` mirrors in sync.
Regenerate DOCX with `python scripts/build-dama-guide-docx.py` when the download pack should refresh.
