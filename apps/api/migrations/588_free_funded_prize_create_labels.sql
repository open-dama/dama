-- Remaining free cup create labels.
-- Paid prize copy stays unchanged. Free funded create uses these keys.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'free_funded_prize_display_blurb',
    'Shows the locked guaranteed prize on the cup card. Host fee is not included.',
  'free_funded_prize_guarantee_label',
    'Guaranteed prize',
  'free_funded_prize_guarantee_blurb',
    'Required for this free cup. Held from your wallet when you create it. Returned if you cancel before start. Start locks it into the prize pot. Reopen holds it from your wallet again.',
  'free_funded_prize_guarantee_amount_label',
    'Prize amount'
),
updated_at = NOW()
WHERE key = 'events_organizer_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'free_funded_prize_display_blurb',
    'Shows the declared cash prize on the cup card. Set max players to show if-full.',
  'free_funded_prize_amount_label',
    'Prize amount',
  'page_blurb',
    'Paid tournaments collect an entry fee. Free tournaments stay free to join. When Free cup cash prizes is on, a free tournament can lock a cash prize for winner wallets after the dispute window.'
),
updated_at = NOW()
WHERE key = 'tournament_chrome';
