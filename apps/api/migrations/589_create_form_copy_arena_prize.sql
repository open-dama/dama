-- Remaining create-form copy for arena Ends at, free prize errors, and prize currency.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'arena_duration_ends_at_blurb',
    'The arena clock stops at this date and time.',
  'err_free_funded_prize_guarantee_required',
    'Enter the prize amount for this free cup.'
),
updated_at = NOW()
WHERE key = 'events_organizer_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'arena_duration_ends_at_blurb',
    'The arena clock stops at this date and time.',
  'free_funded_prize_currency_label',
    'Prize currency'
),
updated_at = NOW()
WHERE key = 'tournament_chrome';
