-- Admin tournament create/edit: currency Field error from tournament_chrome.
-- Empty currency after submit shows this copy. Server still resolves currency from the DB matrix.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'entry_currency_required', COALESCE(
    NULLIF(trim(value->>'entry_currency_required'), ''),
    'Select an entry fee currency.'
  )
),
  updated_at = NOW()
WHERE key = 'tournament_chrome';
