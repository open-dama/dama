# Dama - Cup Campaign and Sponsor Offers Guide (Product Bible)
End-to-End Guide for Players, Hosts, Admins, and Support

This bible explains the optional cup campaign layer. It sits beside existing Official and Community cups. It does not replace play, cups, wallets, ads, Arena win rewards, or prize settlement.

A cup with no campaign looks and behaves as it does today. The campaign flag starts on. Admin can still turn the campaign off.

Every major topic below answers: Who, What, When, Why, Where, How.

---

## 1. Why this layer exists
Who: Sponsors, Community hosts, platform admin, and players.
What: A cup can carry an optional sponsor campaign. Players join and play as today. After verified play they can earn progress or non-cash sponsor points, unlock a unique pass, and redeem that pass. The host or admin then sees joined, played, claimed, and redeemed.
When: While **Cup campaign** is on, and only on a cup whose campaign is enabled.
Why: A sponsor needs measurable people, not only a banner. A redeemed pass is the conversion proof. Sponsor points and offers stay non-cash. They never enter the ETB wallet.
Where: Cup lobby, post-game result, player dashboard, player wallet offer card, cup offers page, Hosting manage Campaign tab, Flutter host manage, web Redeem pass `/events/redeem`, Flutter Redeem pass, Admin Cup campaigns, Admin Redeem pass `/cup-campaigns/redeem`, Official tournament detail.
How: Create the cup as today. Then turn the campaign on and set the numbers. Share the existing cup link or existing cup QR. Players play. Players claim. Host or admin opens Redeem pass, types the code or taps Scan QR, then Verify looks up the pass and marks it used. After a scan, Verify runs.

---

## 2. Four buckets that stay separate
| Bucket | What it is | Cash out? | Who sets it |
|--------|------------|-----------|-------------|
| Career XP and rating | Skill and status | No | Admin Progression |
| Cup ranking points | Standings and prize share | Prize only at settle | Cup rules |
| Arena win rewards | Optional Arena cash program | Yes, after gates | Admin Arena win rewards |
| Sponsor campaign points and offers | Cup-scoped loyalty and unique passes | No | Host on a Community cup, admin on an Official cup |

A win can still update XP, cup rank, and Arena cash exactly as today. Sponsor points are an extra grant, and only if that cup campaign is on.

Never mix sponsor points into the ETB wallet. Never treat Arena win cash as shop points. Never treat cup ranking points as a shop wallet.

---

## 3. What a lead and a customer mean here
A lead is a signed-in player who joined that sponsor cup and played.
A customer is a player who claimed a unique pass and had that pass marked used.

The host already has the proof in Dama:
- who joined
- who played
- who earned
- who claimed a pass
- who had that pass marked used

Redeemed is the strongest conversion number. Claimed means the player took the offer. Played and joined show reach.

Dama does not need a Telegram app, a WhatsApp app, a client website builder, a new join QR, or a table scan session for this loop. If a host wants to paste a shop note or a link into the offer text, that is their text.

---

## 4. One campaign engine for both cup kinds
Official tournaments and Community events use the same campaign engine.
- Community host fills the campaign for their event.
- Admin fills the same campaign for an Official tournament.
- Admin can open any cup campaign for scan, verify, expire, reverse, and report.

Ownership and trust differ. The campaign fields do not.

Official cups can show sponsor name and logo when the campaign is on. Community cups already had sponsor name and logo. Existing Community sponsor display stays when the campaign is off, or when the campaign sponsor is blank.

---

## 5. What stays untouched
- Official and Community play, standings, and prize settlement
- Cash wallets, KYC, deposits, and withdrawals
- Arena win rewards, unless a campaign is attached beside them
- Public and private cup access
- Existing cup join QR and share link
- Existing live-game Watch QR
- In-match ads and lobby ads
- Play board, clocks, chat, and pause

No new join QR. No in-place scan session. Cups stay worldwide. For a shop offer, presence is proven when the player shows the pass and the host or admin verifies it.

---

## 6. Player path
Who: Signed-in player on a cup with a campaign.
What: See sponsor progress, claim an offer, hold a unique pass, show QR or copy the code.
When: After join, after a finished cup match, and whenever the player opens offers or the dashboard card.
Why: The player always sees balance or progress, the next goal, and the pass.
Where: Official lobby, Community lobby, finished match result, dashboard **My cup offers** card, wallet offer card, `/cup-offers`.
How:
1. Open the cup with the existing list, share link, or existing cup QR.
2. Join or enroll as today. If the share link carried `ref`, that invite can credit both people once after both are seated.
3. Play as today. No offer popup covers a timed move.
4. After the match ends, the result can show campaign progress, points if points are on, and a post-game note.
5. Open offers. Claim when the win milestone or points cost is met.
6. The unique pass appears. Show QR or copy the code.
7. After host or admin verifies it, the pass leaves the active wallet.

Cups with no campaign hide these cards. The Arena win reward strip stays where it is. Sponsor offers sit beside it, not instead of it.

The cash wallet stays money only: ETB balance, KYC, withdraw. Sponsor points never appear as withdrawable cash.

---

## 7. Host and admin campaign workspace
Who: Community organizer for their event. Admin for an Official tournament, and for oversight of any cup.
What: One campaign workspace with setup, offers, passes, members, ledger, flash, adjust, redeem, and report.
When: After the cup exists. Create stays as today. Then prepare offers and flash hours, then turn the campaign on when ready.
Why: One flexible form works for a cafe, shop, bank, NGO, school, or creator. Host and admin set every number.
Where: Web Hosting Manage Campaign tab and Redeem pass `/events/redeem`. Flutter host manage and Redeem pass. Admin Cup campaigns, Redeem pass `/cup-campaigns/redeem`, and Official tournament detail.
How:
1. Create the cup as today: format, fee, prize, visibility, branding, existing QR and share link.
2. Open the campaign workspace. A draft campaign row can exist while the campaign is still off.
3. Set sponsor name. Upload the sponsor logo by drag and drop or file pick on the existing media dropzone. A pasted logo URL is not the setup path.
4. If sponsor message or post-game note is still empty, the workspace can fill the worldwide starter text. Host and admin can still edit every word.
5. Choose milestones only, or turn branded points on.
6. Set earn rates, caps, welcome-back, and flash if wanted. Every campaign number uses a real number field.
7. Add, edit, or delete catalog offers and flash hours even while the campaign is still off.
8. Add catalog offers: percent off, fixed amount off, free item, or perk. Optional minimum spend protects margin.
9. Each offer needs a points cost or a win milestone, plus expiry, total cap, one-per-player, and active as the host chooses.
10. Offer expiry is a length plus a unit: hours, days, weeks, or months. Empty means no expiry.
11. Community cups hide the sponsor payer field. The Community host wallet already funds that cup.
12. Official tournaments: admin searches a real paying account by username or email. The form does not ask for a raw account user ID.
13. Turn campaign on when the offers and flash hours are ready.
14. Share the existing cup link or existing cup QR.
15. After players claim, open Redeem pass. Type the code or tap Scan QR. After a scan, Verify runs. Tap Verify if the code was typed. Verify looks up the pass, then marks it used.
16. Read the report: joined, played, leads, claimed, redeemed.

A host who skips the campaign gets today's cup.

Delete offer is refused if that offer already has claimed passes. Turn the offer off instead.

Points adjust searches campaign members by username, then saves a signed delta with a reason. The form does not ask for a raw player user ID.

---

## 8. Milestones without points
Who: A small host who does not want a points wallet.
What: Win progress toward an offer. Example: 2 of 3 wins until the offer unlocks.
When: Campaign on, points off, offer has a win milestone.
Why: This matches the Smart Menu visit-milestone idea, mapped onto cup wins.
Where: Lobby progress card, post-game note, offers catalog.
How: Host sets the win count on the offer. Player sees progress. When wins reach the milestone, Claim mints the unique pass.

---

## 9. Branded sponsor points
Who: Host or admin when points are on for that cup.
What: Named non-withdrawable points for that cup only. Example: Bean Points in one cafe cup, Bank Stars in another cup. Balances do not mix.
When: Campaign on and points on.
Why: Repeat play, invites, and catalog spend, without cash.
Where: Lobby, offers, wallet offer card, host members and ledger.
How:
1. Host sets points name and symbol. Both are required when points are on.
2. Host sets points per verified win, points for cup finish, and points for a successful invite.
3. Optional caps: minimum moves, daily win cap, same-opponent cap, daily points cap, lifetime points cap, claim cap per player.
4. Optional welcome-back: on or off, idle days, multiplier greater than 1.
5. Optional flash events: title, multiplier greater than 1, start and end, optional weekdays.
6. Highest active flash above 1 wins. Welcome-back can stack after that.
7. Host can adjust a member balance with a reason. Search the player by username. The form does not ask for a raw player user ID.
8. Player spends points on a catalog offer. Claim locks the wallet, deducts points, and mints the pass.

Draw, resign, forfeit, unfinished games, and games below the host minimum moves do not count as campaign wins. Each counted win is stored once per game and player.

---

## 10. Unique pass rules
Who: Player holds the pass. Host or admin closes it.
What: Each unlock mints its own unique code, bound to that player, that cup, and that offer.
When: After Claim succeeds.
Why: A shared public code can leak. A unique one-use pass cannot be reused after it is used.
Where: Player offers wallet, pass QR, web Redeem pass `/events/redeem`, Flutter Redeem pass, admin Redeem pass `/cup-campaigns/redeem`.
How:
1. Claim creates status active.
2. Player wallet lists only that player's active passes.
3. Host or admin opens Redeem pass, types the code or taps Scan QR, then taps Verify. After a scan, Verify runs. Verify looks up the pass, then marks it used.
4. A used pass cannot be reused.
5. An expired pass cannot be used.
6. Admin or host can expire an unused pass.
7. Reverse needs a non-empty reason. Reverse is for a mistake, not a second use.

Status is active, used, or expired. The pass QR is a redeem ticket. It is not a new way to open the game.

---

## 11. Invite path
Who: A seated player sharing that cup.
What: The campaign invite card copies the existing cup share link and adds `ref`.
When: Campaign on, player signed in.
Why: A successful invite can award points to both people, once per invitee per campaign.
Where: Cup lobby invite card. Join and enroll send `referrer_id` when a ref was remembered.
How: Friend opens the existing cup link, signs in, joins, and becomes seated. Self-invite is skipped. Rejoin does not pay twice.

The host copy and download QR stay the existing cup share kit. The campaign invite card is the referral path.

---

## 12. Prize commission
Who: Admin sets two independent toggles and the percents. Community host or Official brand payer sees the quote.
What: When the matching toggle is on, a funded prize quote shows prize, commission percent, commission amount, and total to pay. Winners still receive the prize amount.
When: Community toggle applies only to Community funded prizes. Official toggle applies only when an Official cup has the campaign flag on, the campaign enabled, and a sponsor payer.
Why: Prize commission is cash for the cash prize. It is not a cut of a cafe discount.
Where: Community create, Official campaign workspace, Admin Feature flags, Admin Cup campaigns settings.
How:
1. Admin sets official and community percents on Cup campaigns settings.
2. Admin turns **Official sponsor prize commission** and **Community host prize commission** on or off separately.
3. If a toggle is off, prize funding stays as today.
4. If Community commission is on and the host funds a prize, create or hold requires prize plus commission.
5. If Official commission is on, a brand-funded Official prize uses prize plus commission. An admin-funded Official prize with no outside sponsor is not charged.
6. Existing host fee, entry-fee commission, and prize guarantee stay.

Example shape, with numbers the host and admin actually set:
- Prize amount
- Platform commission percent
- Commission amount
- You pay: prize plus commission
- Players receive: the prize amount

Old cups keep the rules they were published with. New quotes follow the live toggle.

---

## 13. Official sponsor prize hold
Who: Official cup with campaign on, sponsor payer, and a funded prize.
What: The sponsor prize is held. After the cup starts, that hold is not refunded by turning the campaign off, archiving, or deleting.
When: Campaign save, Official start, prize edit, archive, delete.
Why: A live funded Official prize must stay locked to the published amount.
Where: Admin Official tournament start and edit, campaign workspace.
How: Start refuses if a required live hold is missing. Prize amount or currency cannot change while an uncaptured hold is live. Archive or delete before start can release. After start, a live hold blocks delete.

---

## 14. Admin controls
Who: Platform admin.
What: Feature flags, campaign settings, campaign list, pass scan, verify, expire, reverse, Official and Community campaign columns.
When: Before launch, and during support.
Why: Campaign tools are on by default. Commission can turn on later, independently for Official and Community.
Where: Admin Feature flags, Admin Cup campaigns, Admin Redeem pass `/cup-campaigns/redeem`, Tournaments, Events.
How:
1. **Cup campaign** starts on. Leave **Official sponsor prize commission** and **Community host prize commission** off until ready. Those two start off.
2. Set pass code length, alphabet, group size, QR filename prefix, and commission percents. Empty or invalid settings fail closed.
3. Turn Cup campaign off only if player and host campaign surfaces should hide.
4. Open a cup campaign from the list or Official detail.
5. Open Redeem pass. Type the code or tap Scan QR. After a scan, Verify runs. Tap Verify if the code was typed. Verify looks up the pass, then marks it used. Expire or reverse with a reason stays on the campaign console.

---

## 15. Surfaces by app
| Role | Web | Flutter | Admin |
|------|-----|---------|-------|
| Player lobby strip | Official and Community cup lobby | Official and Community cup lobby | Not a player surface |
| After match | Finished result only | After game over only | Not a player surface |
| Offers and passes | `/cup-offers`, dashboard, wallet, Redeem pass `/events/redeem` | Cup offers page, dashboard, wallet, Redeem pass | Redeem pass `/cup-campaigns/redeem`, Scan QR, Verify |
| Host workspace | Manage Campaign tab | Host manage page | Official and Community campaign workspace |
| Report | Host dashboard and analytics when campaign fields exist | Host dashboard and analytics when API fields exist | Campaign list and workspace report |
| Prize quote | Community create and campaign workspace | Community create | Official campaign workspace and settings |

Labels come from database chrome. If required campaign chrome is missing, the surface fails closed instead of inventing English fallbacks.

---

## 16. Host checklist
1. Create the cup as today.
2. Turn campaign on only if this cup should convert players through claim and redeem.
3. Set every number yourself: wins, points, expiry length and unit, caps, offer text. Upload the logo by drag and drop. Prepare offers while the campaign is still off, then turn it on.
4. Share the existing cup link or existing cup QR.
5. After play, open Redeem pass. Type the code or tap Scan QR. After a scan, Verify runs. Tap Verify if the code was typed. Verify looks up the pass, then marks it used.
6. Read joined, played, claimed, and redeemed.

---

## 17. What this bible does not add
- No new game mode
- No new join QR
- No table scan session
- No Telegram, WhatsApp, or website product
- No cash for every win
- No mixing of sponsor points into the ETB wallet
- No goal picker required to save a campaign
- No locked industry templates

---

## 18. Related bibles
- Dama_Complete_App_Guide
- Dama_Competition_Formats_Guide
- Dama_Play_And_Matchmaking_Guide
- Dama_Wallet_Payments_And_Compliance_Guide
- Dama_Host_Trust_And_Scammer_Protection_Guide
- Dama_Ads_And_Admin_Ops_Guide
- Dama_Ad_Marketplace_Auction_And_Reservation_Guide

---

## 19. Document control
Update this bible when cup campaign flags, offer rules, logo upload, expiry units, username search, pass redeem, prize commission toggles, or Official sponsor hold rules change.
Keep Markdown sources and `docs/guides/downloads/` mirrors in sync.
Regenerate DOCX with `python scripts/build-dama-guide-docx.py` when the download pack should refresh.
