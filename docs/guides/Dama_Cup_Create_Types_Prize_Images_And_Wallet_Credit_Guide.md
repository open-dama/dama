# Dama - Cup Create Types, Prize Images, and Wallet Credit Guide (Product Bible)
End-to-End Guide for Players, Organizers, Admins, and Support

This bible explains every way a game or cup can be created, what each create setting actually does, and when player wallets are credited after the cup finishes.

The short answer first: a prize picture never pays anyone. Wallet prize money depends on whether the cup locked a real cash prize. For a paid cup, that lock is **Prize pool display**. A typed prize number is not required on a paid cup.

Every major topic below answers: Who, What, When, Why, Where, How.

---

## 1. Who this bible is for
- Players who want to know if they will get wallet money after a cup
- Community hosts who create cups with a title, an entrance fee, and prize photos
- Official admins who create Official cups
- Support staff who must explain a paid cup that showed prize photos but paid no cash prize
- Anyone who sees a prize image and assumes the wallet will be credited

---

## 2. Plain-language words

| Word | Plain meaning |
|------|----------------|
| Casual play | Find match, invite, or VS-AI. This is not a created cup. |
| Cup | One titled competition with a start, matches, and a finish. Official or Community. |
| Title | The name of the cup. It does not create a cash prize. |
| Entrance fee / entry fee | Money a player pays from the wallet to join a paid cup. |
| Prize image / prize photo | A picture shown on the cup card, detail, join screen, and lobby. Presentation only. |
| Prize number | A typed cash amount, such as a declared prize or a locked guarantee. |
| Prize pool display | The create switch that turns a cup into a cash-prize cup. Default on create is off. |
| Prize pool | Real money that winners can later receive. Built from entry fees, a declared Official prize, or a locked Community guarantee. |
| Guarantee | A promised minimum pot. On a free Community cash cup this lock is required. On a paid cup it is optional. |
| Showcase free cup | Free join, optional prize photos, no wallet prize. |
| Funded free cup | Free join, real cash prize locked or declared first. |
| Payout mode | The rule that splits a locked cash pot after finish. |
| Dispute window | Waiting time after finish before prizes lock. |
| Escrow | Holding prize rows until settle credits wallets. |
| Settle | The step that actually credits the winner wallet. |

---

## 3. Casual play is not a cup create

Who: Guests and signed-in players.
What: Find match, invite a friend, or play VS-AI.
When: Any time from Play home.
Why: People can play without creating a titled event.
Where: Web Play home and Flutter Play.
How: Start a board. There is no entrance fee field, no prize image upload, and no cup prize settle.

This path never asks for a prize number. After the game, rating and match rewards may change. Cup prize wallets are not involved.

---

## 4. Two cup families

| Family | Who creates | Where | Host fee | Who starts |
|--------|-------------|-------|----------|------------|
| Official cup | Platform admin | Admin Console -> Tournaments | No | Admin |
| Community cup | Player organizer | Hosting create on web and Flutter | Yes | Organizer |

Both families can use the same five formats when that format is enabled: knockout, round robin, Swiss, groups then knockout, and Arena.

Both can be public or private. Official create defaults to Public. Community create defaults to Private.

Both store board size 8x8 or 10x10 for that cup only.

If Feature flags **Paid game creation** is off, newly created cups are forced to free entry. Official create then hides Make free, Entry fee amount, and Entry fee currency. Community create hides the free-entry switch and the entry fee field. Host fee can still show on Community create, because that is the create cost.

---

## 5. Every cup create type, one by one

### Type 1. Official cup
Who: Admin.
What: Admin sets title, format, size or max players, board size, public or private, free or paid, and optional prize settings.
When: At Official create on Admin Tournaments.
Why: The platform runs the cup. Players find a public cup on the Official hub. A private Official cup opens with the Official join code.
Where: Admin Tournaments. Player web and Flutter Official hub.
How: Fill create. Save. Then add prize photos if wanted. Admin starts the cup later.

### Type 2. Community cup
Who: A signed-in organizer.
What: Host sets title, format, catalog size, board size, public or private, free or paid, and optional prize settings. The host fee is charged at create.
When: At Hosting create on web and Flutter.
Why: A club or host can run a cup without being platform admin.
Where: Hosting. Player Community hub or invite code / QR.
How: Pass host checks. Pay host fee. Create. Then add prize photos. Host starts the cup later.

Paid Community create also needs phone verified, open-cup limits, and a clean reputation. Details: Host Trust Guide.

### Type 3. Knockout format
Lose one match and you are out. The Final decides the champion. Good when you want a fast, clear winner.

### Type 4. Round robin format
Everyone plays everyone once. The standings table decides place 1 when every match is finished.

### Type 5. Swiss format
A fixed number of rounds. Players are paired with others who have a similar score. Round counts come from the admin catalog.

### Type 6. Groups then knockout format
Group stage first. Then the top players from each group enter knockout. Knockout starts automatically when every group match is finished.

### Type 7. Arena format
Timed waiting-line play. Players can rejoin the line until the Arena clock ends. Ranking uses arena points. Late join may be allowed.

### Type 8. Free showcase cup
Who: Official admin or Community host.
What: Join is free. Prize display stays off. Prize photos can still be added.
When: Create, and later manage media.
Why: Play for the result. Photos can show what the host is showcasing.
Where: Official create or Hosting create.
How: Leave prize display off. Upload prize photos after create if wanted. Finish does not credit a cup wallet prize.

### Type 9. Free funded cash cup
Who: Official admin or Community host, while **Free cup cash prizes** and the needed prize flags are on.
What: Players still join free. A real cash prize is locked or declared first.
When: At create or edit, while the flags are on.
Why: Join can stay free and the prize can still be real money.
Where: Admin Tournaments. Hosting create.
How:
1. Turn prize display on.
2. Official free cup: admin must enter a prize amount. Empty amount is rejected.
3. Community free cup: host must lock a guarantee from the wallet. Empty amount is rejected.
4. Start freezes the pot. Finish escrows prizes. After the dispute window, settle can credit winner wallets.

A free cash prize cannot skip the amount. Title and prize photos are not enough.

### Type 10. Paid cup, prize display off
Who: Official admin or Community host, while **Paid game creation** is on.
What: Players pay the entrance fee. Prize photos may show. No cash prize is locked.
When: Create with paid entry, prize display left off.
Why: Some paid cups are play-for-result. Photos do not turn them into cash-prize cups.
Where: Official create or Hosting create.
How: Set the entrance fee. Leave prize display off. Add prize photos after create if wanted.

After finish, winner wallets are not credited a cup prize from that cup.

### Type 11. Paid cup, prize display on, no extra prize number
Who: Official admin or Community host.
What: This is the normal paid cash cup. The pot is built from collected entry fees. No typed prize number is required.
When: Create with paid entry and prize display on.
Why: Players already paid into a pot. The create form does not need a second prize amount for that pot to exist.
Where: Official create or Hosting create.
How: Set the entrance fee. Turn prize display on. Leave any optional prize or guarantee amount empty. The payout mode can be chosen, or the format default applies.

After finish, dispute wait, and settle, paid places or scores can be credited.

Official pot: enrolled players times the entry fee, plus any optional declared prize amount.
Community pot: the larger of collected organizer nets and any optional guarantee. Community join takes platform commission first. The pot uses the remaining nets.

### Type 12. Paid cup plus guaranteed floor
Who: Same as Type 11, plus a locked minimum pot.
What: Even if few people join, the pot will be at least the guaranteed amount.
When: Create, with prize display on and guarantee on.
Why: Players can trust a promised floor.
Where: Official declared prize amount, or Community wallet lock.
How: Community create holds the guarantee from the host wallet with the host fee. Start captures it into the pot. Cancel before start releases it.

### Type 13. Optional extras on a cup
These extras do not replace the cash-prize rules above.
- Public or private visibility
- Board size 8x8 or 10x10
- Prize thumbnail and gallery, uploaded after create
- Optional cup campaign and sponsor offers, including Social media follow points, No expiry or Length on a pass, and the permanent door QR. Campaign points never enter the cash wallet.
- Arena win rewards, a separate cash program with its own gates and budgets

---

## 6. What prize photos actually do

Who: Official admin after Official create. Community host after Community create.
What: Upload a prize thumbnail and optional gallery. Players then see those pictures.
When: After the cup already exists. Create success often opens the media step first, because a new cup has no prize image yet.
Why: Cards, detail, join-by-code, and the lobby look complete.
Where: Official edit / detail media. Community manage media. Web and Flutter.
How:
1. Create the cup with title and the other create fields.
2. After create, the app opens the prize media step if the prize image is still missing.
3. Upload the prize image. Add gallery photos if wanted.
4. Players see prize photos first. If prize photos are empty, cards fall back to branding logo or sponsor.

What prize photos do not do:
- They do not lock wallet money.
- They do not freeze a prize pot.
- They do not credit any player wallet after finish.
- They do not replace prize display.
- They do not replace a free cash-prize amount or a Community guarantee.

A host may still show a pictured physical reward. The app does not pay that pictured reward from the wallet unless the cup also locked a real cash prize.

---

## 7. The special create: title, entrance fee, and prize image, with no prize number

This is the create people ask about most.

Create fields used:
- Title
- Entrance fee
- Prize image
- No typed prize number
- No 1st / 2nd / 3rd prize amounts

This create is allowed. The cup is saved. Players can join. The prize image can show.

Whether wallets are later credited depends on **Prize pool display**, not on the prize image, and not on the missing prize number.

Prize display starts off on both Official create and Community create.

---

## 8. Path A. Prize display stays off

Who: Creator leaves Prize pool display off. This is the usual default.
What: Paid cup with photos. No cash prize lock.
When: Create, then join, then play, then finish.
Why: The product treats photos as presentation. Cash prize needs the display switch.
Where: Official and Community paid create.
How and what happens:

1. Cup is created with title and entrance fee.
2. Prize image is uploaded after create.
3. Players still pay the entrance fee from the wallet when they join or enroll.
4. Community paid join: platform takes commission. Organizer is credited the remaining net at join.
5. Official paid enroll: player wallet is debited the fee.
6. Classic Start does not freeze a prize pot, because a paid cash prize requires prize display on.
7. Arena finish also does not freeze a cash pot while display stays off.
8. Finish does not write prize payout rows.
9. Player wallets are not credited a cup prize from that cup.
10. The winner still gets results and placement. The prize picture stays presentation.

Entry refunds happen on cancel, kick, or reject. They do not happen just because the cup finished with no prize number.

---

## 9. Path B. Prize display is on, prize number is skipped

Who: Creator turns Prize pool display on, and leaves the optional prize or guarantee amount empty.
What: Paid cash cup. Pot comes from collected entry fees.
When: Create with paid entry.
Why: A paid displayed cup already has a money source: the entrance fees.
Where: Official and Community paid create, while prize pool display is allowed by the platform flag.
How and what happens:

1. Cup is created with title and entrance fee. Prize display is on.
2. No prize number is required on this paid path.
3. The system applies a payout mode. If nobody picks one, the format default applies.
4. Prize image can still be added after create. It still does not change the pot math.
5. Players pay the entrance fee at join or enroll.
6. Classic cups freeze the pot at Start. Arena cups freeze the pot at finish, because late join can still happen.
7. Official freeze uses enrolled players times the entry fee, plus any optional declared prize amount.
8. Community freeze uses collected organizer nets, or the guarantee if that floor is higher.
9. Finish writes pending prize rows for the places or scores that the payout mode pays.
10. A dispute wait follows. Open reports can block settle.
11. Auto-settle or admin Settle prizes then credits the paid players' wallets.
12. Those winners are credited. Other entrants are not refunded just because the cup ended.

If prize display is on and the frozen pot is real, missing prize numbering does not block winner credits.

---

## 10. Path C. Free cup with title and prize image, no prize number

Who: Official admin or Community host creating a free cup.
What: Title and prize photos only. Join stays free.
When: Create with free entry.
Why: A free cup without a locked cash prize is a showcase cup.
Where: Official create or Hosting create.
How:
1. Leave prize display off. The cup stays showcase. Finish credits no cup prize.
2. If prize display is turned on for a free cup, a prize number is required. Official needs a declared amount. Community needs a locked guarantee.
3. Empty amount on that free cash path is rejected. The cup is not created as a cash-prize free cup.

---

## 11. What happens after the cup is finished

### If the cup locked no cash prize
Examples: free showcase, or paid cup with prize display off.
1. Results and placements are saved.
2. No prize escrow rows are written for a cup prize.
3. No cup prize wallet credit is made.
4. Arena win rewards, if that separate program is on for the cup type, can still follow their own rules. Those rewards are not the cup prize pot.

### If the cup locked a cash prize
Examples: paid cup with prize display on, or funded free cup with a declared or locked prize.
1. The pot is frozen.
2. Finish writes pending payout rows from the payout mode.
3. Players can report during the dispute window.
4. After the wait, and if reports do not block settle, settle credits wallets.
5. The player sees a prize credit in wallet history.

Prizes do not appear the second the Final ends. Dispute window and settle still apply.

---

## 12. Official vs Community money, after a paid join

| Step | Official paid cup | Community paid cup |
|------|-------------------|--------------------|
| Player pays entrance fee | Yes, wallet debit | Yes, wallet debit |
| Commission | Not split to a Community organizer | Platform commission, then organizer net |
| Who is credited at join | Nobody as organizer net | Organizer net at join |
| Prize display off | No cup prize freeze. No winner prize credit. | No cup prize freeze. No winner prize credit. Organizer net from join stays as join earnings. |
| Prize display on | Pot frozen from enroll count times fee, plus optional declared prize | Pot frozen from organizer nets, or guarantee if higher |
| After finish with display on | Escrow, dispute, settle, winner wallet credit | Same cash-prize path |

Host fee is never part of the prize pot.

---

## 13. End-to-end stories

### Story A. Paid cup, photos only, display off
1. Host creates "Friday Club" with a 50 entrance fee, title only, prize display left off.
2. After create, host uploads a trophy photo.
3. Players see the trophy photo and pay 50 to join.
4. The cup is played and finished.
5. The champion sees the result. The champion wallet is not credited a cup prize.
6. Support answer: photos showed a prize picture. Prize display stayed off, so no cash prize was locked.

### Story B. Paid cup, display on, no prize number
1. Host creates "Friday Club" with a 50 entrance fee and turns prize display on.
2. Host types no prize amount and no guarantee.
3. Host uploads the same trophy photo.
4. Players pay 50 to join. The pot grows from collected fees.
5. Start freezes the pot. The cup finishes.
6. After the dispute wait, settle credits the places or scores that the payout mode pays.
7. Support answer: paid displayed cups do not need a typed prize number. The entrance fees built the pot.

### Story C. Free cup, photos only
1. Host creates a free cup with a title and a trophy photo. Prize display stays off.
2. Players join free.
3. Finish pays no cup wallet prize.

### Story D. Free cash cup cannot skip the amount
1. Admin turns Free cup cash prizes on.
2. Host tries to turn prize display on for a free Community cup and leaves the guarantee empty.
3. Create is rejected. The host must lock an amount, or leave prize display off.

---

## 14. FAQ

Q: I created a paid cup with only title, entrance fee, and prize image. Will winners get wallet money?
A: Only if prize display was on. If prize display stayed off, winners get the result, not a cup prize credit. The prize image does not pay.

Q: Do I need to type a prize number on a paid cup?
A: No, if prize display is on. The pot is built from collected entry fees. A typed amount is optional extra, such as an Official declared prize or a Community guarantee.

Q: Do I need to type a prize number on a free cash cup?
A: Yes. Official needs a declared amount. Community needs a locked guarantee.

Q: I uploaded a prize photo. Is that the prize?
A: It is the picture of the prize. It is not wallet money.

Q: When are winners credited?
A: After finish, after the dispute wait, and after settle, and only if the cup locked a cash prize.

Q: If prize display was off, do players get their entrance fee back at finish?
A: No. Finish is not a refund. Refunds happen on cancel, kick, or reject.

Q: Does a cup campaign pay the cash wallet?
A: No. Campaign points and passes stay outside the cash wallet.

---

## 15. Related bibles
- Dama_Complete_App_Guide
- Dama_Competition_Formats_Guide
- Dama_Wallet_Payments_And_Compliance_Guide
- Dama_Host_Trust_And_Scammer_Protection_Guide
- Dama_Play_And_Matchmaking_Guide
- Dama_Cup_Campaign_And_Sponsor_Offers_Guide
- Dama_Ads_And_Admin_Ops_Guide
- Dama_Ad_Marketplace_Auction_And_Reservation_Guide

---

## 16. Document control
Update this bible when cup create types, prize display, prize images, paid or free cash-prize flags, pot freeze, payout modes, dispute wait, or wallet prize settle change.
Keep Markdown sources and `docs/guides/downloads/` mirrors in sync.
Regenerate DOCX with `python scripts/build-dama-guide-docx.py` when the download pack should refresh.
Keep hyphens only. No invented features.
