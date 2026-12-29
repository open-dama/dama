-- Platform switches and campaign settings. Cup campaign defaults on. Commission stays off.
-- Cups with no campaign keep today's money path.
-- No em dashes.

INSERT INTO feature_flags (key, enabled, payload)
VALUES
  ('cup_campaign_enabled', TRUE, '{}'::jsonb),
  ('official_sponsor_prize_commission_enabled', FALSE, '{}'::jsonb),
  ('community_host_prize_commission_enabled', FALSE, '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{toggles}',
  COALESCE(value->'toggles', '[]'::jsonb) || CASE
    WHEN EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(value->'toggles', '[]'::jsonb)) t
      WHERE t->>'key' = 'cup_campaign_enabled'
    ) THEN '[]'::jsonb
    ELSE jsonb_build_array(
      jsonb_build_object(
        'key', 'cup_campaign_enabled',
        'title', 'Cup sponsor campaigns',
        'description', 'When on, official tournaments and community events can run an optional sponsor campaign with points, offers, unique passes, and redeem. Cups with campaign off stay as they are.',
        'kind', 'boolean',
        'state_field', 'cupCampaignEnabled'
      ),
      jsonb_build_object(
        'key', 'official_sponsor_prize_commission_enabled',
        'title', 'Official sponsor prize commission',
        'description', 'When on, a brand that funds an official tournament prize pays the prize plus the platform prize commission. Admin-funded official prizes with no outside sponsor are not charged. When off, official prize funding stays as it is today.',
        'kind', 'boolean',
        'state_field', 'officialSponsorPrizeCommissionEnabled'
      ),
      jsonb_build_object(
        'key', 'community_host_prize_commission_enabled',
        'title', 'Community host prize commission',
        'description', 'When on, a community host who funds a cup prize pays the prize plus the platform prize commission. When off, the host pays or holds only the prize amount, as today.',
        'kind', 'boolean',
        'state_field', 'communityHostPrizeCommissionEnabled'
      )
    )
  END
),
updated_at = NOW()
WHERE key = 'feature_flag_catalog';

INSERT INTO platform_settings (key, value)
VALUES (
  'cup_campaign_settings',
  jsonb_build_object(
    'pass_code_length', 12,
    'pass_code_alphabet', 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    'pass_code_group', 4,
    'qr_filename_prefix', 'dama-pass-',
    'community_prize_commission_percent', 20,
    'official_prize_commission_percent', 20
  )
)
ON CONFLICT (key) DO NOTHING;

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{wallet_ledger_kinds}',
  (
    SELECT COALESCE(jsonb_agg(DISTINCT x), '[]'::jsonb)
    FROM (
      SELECT jsonb_array_elements_text(COALESCE(value->'wallet_ledger_kinds', '[]'::jsonb)) AS x
      UNION ALL SELECT 'prize_commission_hold'
      UNION ALL SELECT 'prize_commission_release'
      UNION ALL SELECT 'prize_commission_capture'
    ) s
  )
),
updated_at = NOW()
WHERE key = 'client_enums';
