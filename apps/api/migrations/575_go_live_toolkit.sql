-- Go Live toolkit (YouTube-style OBS Browser Source links).
-- Additive only: feature flag seed, token sessions, soft chrome, settings.
-- Does not store YouTube stream keys. Does not drop or delete existing data.
-- Default ON is applied by 576_go_live_enabled_default_on.sql (this INSERT stays
-- idempotent DO NOTHING so re-runs do not fight later admin toggles after 576).

-- ---------------------------------------------------------------------------
-- Feature flag (seed; 576 sets enabled TRUE on both fresh and existing DBs)
-- ---------------------------------------------------------------------------
INSERT INTO feature_flags (key, enabled, payload)
VALUES ('go_live_enabled', TRUE, '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{toggles}',
  COALESCE(value->'toggles', '[]'::jsonb) || CASE
    WHEN EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(value->'toggles', '[]'::jsonb)) t
      WHERE t->>'key' = 'go_live_enabled'
    ) THEN '[]'::jsonb
    ELSE jsonb_build_array(jsonb_build_object(
      'key', 'go_live_enabled',
      'title', 'Go Live toolkit',
      'description', 'When on, verified hosts can generate tokenized board and overlay links for OBS Browser Source (or similar). Stream keys stay in the host encoder or platform studio only.',
      'kind', 'boolean',
      'state_field', 'goLiveEnabled'
    ))
  END
),
updated_at = NOW()
WHERE key = 'feature_flag_catalog';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{toggles}',
  (
    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN elem->>'key' = 'go_live_enabled'
          THEN elem || jsonb_build_object(
            'state_field', 'goLiveEnabled',
            'title', COALESCE(NULLIF(trim(elem->>'title'), ''), 'Go Live toolkit'),
            'description', COALESCE(
              NULLIF(trim(elem->>'description'), ''),
              'When on, verified hosts can generate tokenized board and overlay links for OBS Browser Source (or similar). Stream keys stay in the host encoder or platform studio only.'
            )
          )
        ELSE elem
      END
    ), '[]'::jsonb)
    FROM jsonb_array_elements(COALESCE(value->'toggles', '[]'::jsonb)) AS elem
  )
),
updated_at = NOW()
WHERE key = 'feature_flag_catalog';

-- ---------------------------------------------------------------------------
-- Settings (path templates + default expiry)
-- ---------------------------------------------------------------------------
INSERT INTO platform_settings (key, value)
VALUES (
  'go_live_settings',
  jsonb_build_object(
    'default_expiry_hours', 72,
    'max_expiry_hours', 168,
    'board_path_template', '/go-live/board/{token}',
    'overlay_path_template', '/go-live/overlay/{token}',
    'poll_interval_ms', 1000
  )
)
ON CONFLICT (key) DO UPDATE SET
  value = COALESCE(platform_settings.value, '{}'::jsonb) || jsonb_build_object(
    'default_expiry_hours', COALESCE(
      (platform_settings.value->>'default_expiry_hours')::int,
      72
    ),
    'max_expiry_hours', COALESCE(
      (platform_settings.value->>'max_expiry_hours')::int,
      168
    ),
    'board_path_template', COALESCE(
      NULLIF(trim(platform_settings.value->>'board_path_template'), ''),
      '/go-live/board/{token}'
    ),
    'overlay_path_template', COALESCE(
      NULLIF(trim(platform_settings.value->>'overlay_path_template'), ''),
      '/go-live/overlay/{token}'
    ),
    'poll_interval_ms', COALESCE(
      (platform_settings.value->>'poll_interval_ms')::int,
      1000
    )
  ),
  updated_at = NOW();

-- ---------------------------------------------------------------------------
-- Token sessions (organizer-scoped; bearer tokens for OBS Browser Source)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS go_live_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES hosted_events(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  board_token TEXT NOT NULL,
  overlay_token TEXT NOT NULL,
  board_token_hash TEXT NOT NULL,
  overlay_token_hash TEXT NOT NULL,
  game_id TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT go_live_sessions_board_token_nonempty CHECK (length(trim(board_token)) > 0),
  CONSTRAINT go_live_sessions_overlay_token_nonempty CHECK (length(trim(overlay_token)) > 0),
  CONSTRAINT go_live_sessions_board_hash_nonempty CHECK (length(trim(board_token_hash)) > 0),
  CONSTRAINT go_live_sessions_overlay_hash_nonempty CHECK (length(trim(overlay_token_hash)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_go_live_sessions_board_hash
  ON go_live_sessions (board_token_hash);

CREATE UNIQUE INDEX IF NOT EXISTS idx_go_live_sessions_overlay_hash
  ON go_live_sessions (overlay_token_hash);

CREATE INDEX IF NOT EXISTS idx_go_live_sessions_event_created
  ON go_live_sessions (event_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_go_live_sessions_event_active
  ON go_live_sessions (event_id)
  WHERE revoked_at IS NULL;

-- ---------------------------------------------------------------------------
-- Organizer chrome (soft-fill; optional keys - do not break existing chrome ready)
-- ---------------------------------------------------------------------------
UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'go_live_tab', COALESCE(NULLIF(trim(value->>'go_live_tab'), ''), 'Go Live'),
  'go_live_title', COALESCE(NULLIF(trim(value->>'go_live_title'), ''), 'Go Live'),
  'go_live_blurb', COALESCE(
    NULLIF(trim(value->>'go_live_blurb'), ''),
    'Generate secure board and overlay links for OBS Browser Source (or similar). Use them for any stream destination or TV workflow. Digital Dama never stores your platform stream key.'
  ),
  'go_live_board_link_label', COALESCE(NULLIF(trim(value->>'go_live_board_link_label'), ''), 'Board link'),
  'go_live_overlay_link_label', COALESCE(NULLIF(trim(value->>'go_live_overlay_link_label'), ''), 'Overlay link'),
  'go_live_copy_board_action', COALESCE(NULLIF(trim(value->>'go_live_copy_board_action'), ''), 'Copy board link'),
  'go_live_copy_overlay_action', COALESCE(NULLIF(trim(value->>'go_live_copy_overlay_action'), ''), 'Copy overlay link'),
  'go_live_generate_action', COALESCE(NULLIF(trim(value->>'go_live_generate_action'), ''), 'Generate links'),
  'go_live_generate_pending', COALESCE(NULLIF(trim(value->>'go_live_generate_pending'), ''), 'Generating...'),
  'go_live_revoke_action', COALESCE(NULLIF(trim(value->>'go_live_revoke_action'), ''), 'Revoke links'),
  'go_live_revoke_pending', COALESCE(NULLIF(trim(value->>'go_live_revoke_pending'), ''), 'Revoking...'),
  'go_live_expires_label', COALESCE(NULLIF(trim(value->>'go_live_expires_label'), ''), 'Expires'),
  'go_live_revoked_blurb', COALESCE(NULLIF(trim(value->>'go_live_revoked_blurb'), ''), 'Links revoked. Generate new ones to continue.'),
  'go_live_inactive_blurb', COALESCE(NULLIF(trim(value->>'go_live_inactive_blurb'), ''), 'No active links yet. Generate board and overlay URLs for OBS.'),
  'go_live_disabled_blurb', COALESCE(
    NULLIF(trim(value->>'go_live_disabled_blurb'), ''),
    'Go Live tools are turned off by admin.'
  ),
  'go_live_verify_required_blurb', COALESCE(
    NULLIF(trim(value->>'go_live_verify_required_blurb'), ''),
    'Verify your phone (or complete document verification) before generating Go Live links.'
  ),
  'go_live_youtube_checklist_title', COALESCE(
    NULLIF(trim(value->>'go_live_youtube_checklist_title'), ''),
    'Stream destination (OBS or encoder)'
  ),
  'go_live_youtube_step_1', COALESCE(
    NULLIF(trim(value->>'go_live_youtube_step_1'), ''),
    'In OBS (or your encoder): Settings, Stream, pick your service (YouTube, Twitch, Facebook, custom RTMP, and so on) and paste that platform stream key there only.'
  ),
  'go_live_youtube_step_2', COALESCE(
    NULLIF(trim(value->>'go_live_youtube_step_2'), ''),
    'Add Browser Source, paste the overlay link (names + clocks over camera). Keep default transparent CSS.'
  ),
  'go_live_youtube_step_3', COALESCE(
    NULLIF(trim(value->>'go_live_youtube_step_3'), ''),
    'Add Browser Source or Window Capture for the board link to show the match.'
  ),
  'go_live_youtube_step_4', COALESCE(
    NULLIF(trim(value->>'go_live_youtube_step_4'), ''),
    'Start streaming (or send the program feed to your TV / production switcher).'
  ),
  'go_live_obs_board_hint', COALESCE(
    NULLIF(trim(value->>'go_live_obs_board_hint'), ''),
    'OBS Browser Source: paste this URL to show the match board. Suggested size 1280x720.'
  ),
  'go_live_obs_overlay_hint', COALESCE(
    NULLIF(trim(value->>'go_live_obs_overlay_hint'), ''),
    'OBS Browser Source: paste this URL over your camera. Keep default transparent CSS. Suggested size 1920x1080.'
  ),
  'go_live_toast_generated', COALESCE(NULLIF(trim(value->>'go_live_toast_generated'), ''), 'Go Live links ready'),
  'go_live_toast_revoked', COALESCE(NULLIF(trim(value->>'go_live_toast_revoked'), ''), 'Go Live links revoked'),
  'go_live_toast_generate_failed', COALESCE(NULLIF(trim(value->>'go_live_toast_generate_failed'), ''), 'Could not generate Go Live links'),
  'go_live_toast_revoke_failed', COALESCE(NULLIF(trim(value->>'go_live_toast_revoke_failed'), ''), 'Could not revoke Go Live links'),
  'go_live_toast_copy_failed', COALESCE(NULLIF(trim(value->>'go_live_toast_copy_failed'), ''), 'Copy failed'),
  'go_live_no_live_match_blurb', COALESCE(
    NULLIF(trim(value->>'go_live_no_live_match_blurb'), ''),
    'No live match yet. Links still work; the board and overlay update when a match goes live.'
  ),
  'go_live_select_match_label', COALESCE(NULLIF(trim(value->>'go_live_select_match_label'), ''), 'Pinned match'),
  'go_live_select_match_auto', COALESCE(NULLIF(trim(value->>'go_live_select_match_auto'), ''), 'Auto (first live board)'),
  'go_live_pin_action', COALESCE(NULLIF(trim(value->>'go_live_pin_action'), ''), 'Pin match'),
  'go_live_pin_pending', COALESCE(NULLIF(trim(value->>'go_live_pin_pending'), ''), 'Saving...'),
  'go_live_toast_pinned', COALESCE(NULLIF(trim(value->>'go_live_toast_pinned'), ''), 'Pinned match updated'),
  'go_live_toast_pin_failed', COALESCE(NULLIF(trim(value->>'go_live_toast_pin_failed'), ''), 'Could not pin match'),
  'err_go_live_disabled', COALESCE(NULLIF(trim(value->>'err_go_live_disabled'), ''), 'Go Live tools are unavailable'),
  'err_go_live_verify_required', COALESCE(
    NULLIF(trim(value->>'err_go_live_verify_required'), ''),
    'Phone verification required to generate Go Live links'
  ),
  'err_go_live_token_invalid', COALESCE(NULLIF(trim(value->>'err_go_live_token_invalid'), ''), 'Invalid Go Live link'),
  'err_go_live_token_expired', COALESCE(NULLIF(trim(value->>'err_go_live_token_expired'), ''), 'This Go Live link has expired'),
  'err_go_live_token_revoked', COALESCE(NULLIF(trim(value->>'err_go_live_token_revoked'), ''), 'This Go Live link was revoked')
),
updated_at = NOW()
WHERE key = 'events_organizer_chrome';
