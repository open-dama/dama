-- Events Catalog Save: specific field validation chrome (admin fail-closed).
-- Client shows Field error + toast and focuses the first invalid input.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'err_min_players_required', COALESCE(
    NULLIF(trim(value->>'err_min_players_required'), ''),
    'Min players to start must be at least 2 for each format'
  ),
  'err_format_label_required', COALESCE(
    NULLIF(trim(value->>'err_format_label_required'), ''),
    'Format label is required'
  ),
  'err_format_enabled_required', COALESCE(
    NULLIF(trim(value->>'err_format_enabled_required'), ''),
    'At least one format must be enabled'
  ),
  'err_report_reason_label_required', COALESCE(
    NULLIF(trim(value->>'err_report_reason_label_required'), ''),
    'Report reason label is required'
  ),
  'err_join_code_length', COALESCE(
    NULLIF(trim(value->>'err_join_code_length'), ''),
    'Join code length must be between 4 and 16'
  ),
  'err_public_host_fee_multiplier', COALESCE(
    NULLIF(trim(value->>'err_public_host_fee_multiplier'), ''),
    'Public host fee multiplier must be greater than 0'
  ),
  'err_entry_fee_commission', COALESCE(
    NULLIF(trim(value->>'err_entry_fee_commission'), ''),
    'Entry fee commission must be between 0 and 100'
  ),
  'err_swiss_rounds_required', COALESCE(
    NULLIF(trim(value->>'err_swiss_rounds_required'), ''),
    'Swiss rounds must be at least 1'
  ),
  'err_groups_knockout_size', COALESCE(
    NULLIF(trim(value->>'err_groups_knockout_size'), ''),
    'Groups target size must be at least 2'
  ),
  'err_groups_knockout_advance', COALESCE(
    NULLIF(trim(value->>'err_groups_knockout_advance'), ''),
    'Advance per group must be at least 1'
  )
),
updated_at = NOW()
WHERE key = 'events_admin_chrome';
