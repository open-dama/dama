-- Follow-up campaign fields for remaining agreed host, admin, and player surfaces.
-- Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

ALTER TABLE cup_campaign_passes
  ADD COLUMN IF NOT EXISTS reverse_reason text,
  ADD COLUMN IF NOT EXISTS reversed_by uuid REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS reversed_at timestamptz;

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'kpi_remaining', 'Offers remaining',
  'kpi_active_passes', 'Active passes',
  'kpi_campaign_cups', 'Campaign cups',
  'kpi_campaign_players', 'Campaign players',
  'flash_start_label', 'Flash start',
  'flash_end_label', 'Flash end',
  'flash_weekdays_label', 'Flash weekdays',
  'flash_day_sun', 'Sun',
  'flash_day_mon', 'Mon',
  'flash_day_tue', 'Tue',
  'flash_day_wed', 'Wed',
  'flash_day_thu', 'Thu',
  'flash_day_fri', 'Fri',
  'flash_day_sat', 'Sat',
  'expire_action', 'Expire pass',
  'expire_ok', 'Pass expired.',
  'reverse_action', 'Reverse used pass',
  'reverse_reason_label', 'Reverse reason',
  'reverse_ok', 'Pass restored to active.'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'hosted_col_campaign', 'Campaign',
  'hosted_col_unlocked', 'Unlocked',
  'hosted_col_redeemed', 'Redeemed',
  'detail_campaign_unlocked_label', 'Offers unlocked',
  'detail_campaign_redeemed_label', 'Offers redeemed'
),
updated_at = NOW()
WHERE key = 'events_admin_chrome';
