-- Go Live producer packs (additive): chat, vote, ticker, intermission, director.
-- Same session security as board/overlay (expire together, revoke together).
-- Does not drop or delete. Does not store stream keys.
-- Existing board/overlay sessions keep working; regenerate to mint pack tokens.

-- ---------------------------------------------------------------------------
-- Session columns (nullable so pre-578 rows remain valid for board/overlay)
-- ---------------------------------------------------------------------------
ALTER TABLE go_live_sessions
  ADD COLUMN IF NOT EXISTS chat_token TEXT,
  ADD COLUMN IF NOT EXISTS vote_token TEXT,
  ADD COLUMN IF NOT EXISTS ticker_token TEXT,
  ADD COLUMN IF NOT EXISTS intermission_token TEXT,
  ADD COLUMN IF NOT EXISTS director_token TEXT,
  ADD COLUMN IF NOT EXISTS chat_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS vote_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS ticker_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS intermission_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS director_token_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_go_live_sessions_chat_hash
  ON go_live_sessions (chat_token_hash)
  WHERE chat_token_hash IS NOT NULL AND length(trim(chat_token_hash)) > 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_go_live_sessions_vote_hash
  ON go_live_sessions (vote_token_hash)
  WHERE vote_token_hash IS NOT NULL AND length(trim(vote_token_hash)) > 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_go_live_sessions_ticker_hash
  ON go_live_sessions (ticker_token_hash)
  WHERE ticker_token_hash IS NOT NULL AND length(trim(ticker_token_hash)) > 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_go_live_sessions_intermission_hash
  ON go_live_sessions (intermission_token_hash)
  WHERE intermission_token_hash IS NOT NULL AND length(trim(intermission_token_hash)) > 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_go_live_sessions_director_hash
  ON go_live_sessions (director_token_hash)
  WHERE director_token_hash IS NOT NULL AND length(trim(director_token_hash)) > 0;

-- ---------------------------------------------------------------------------
-- Path templates (soft-merge; never wipe existing board/overlay paths)
-- ---------------------------------------------------------------------------
INSERT INTO platform_settings (key, value)
VALUES (
  'go_live_settings',
  jsonb_build_object(
    'default_expiry_hours', 72,
    'max_expiry_hours', 168,
    'board_path_template', '/go-live/board/{token}',
    'overlay_path_template', '/go-live/overlay/{token}',
    'chat_path_template', '/go-live/chat/{token}',
    'vote_path_template', '/go-live/vote/{token}',
    'ticker_path_template', '/go-live/ticker/{token}',
    'intermission_path_template', '/go-live/intermission/{token}',
    'director_path_template', '/go-live/director/{token}',
    'poll_interval_ms', 1000
  )
)
ON CONFLICT (key) DO UPDATE SET
  value = COALESCE(platform_settings.value, '{}'::jsonb) || jsonb_build_object(
    'chat_path_template', COALESCE(
      NULLIF(trim(platform_settings.value->>'chat_path_template'), ''),
      '/go-live/chat/{token}'
    ),
    'vote_path_template', COALESCE(
      NULLIF(trim(platform_settings.value->>'vote_path_template'), ''),
      '/go-live/vote/{token}'
    ),
    'ticker_path_template', COALESCE(
      NULLIF(trim(platform_settings.value->>'ticker_path_template'), ''),
      '/go-live/ticker/{token}'
    ),
    'intermission_path_template', COALESCE(
      NULLIF(trim(platform_settings.value->>'intermission_path_template'), ''),
      '/go-live/intermission/{token}'
    ),
    'director_path_template', COALESCE(
      NULLIF(trim(platform_settings.value->>'director_path_template'), ''),
      '/go-live/director/{token}'
    )
  ),
  updated_at = NOW();

-- ---------------------------------------------------------------------------
-- Organizer chrome (soft-fill; optional keys)
-- ---------------------------------------------------------------------------
UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'go_live_blurb', COALESCE(
    NULLIF(trim(value->>'go_live_blurb'), ''),
    'Generate secure OBS Browser Source links for this cup. Use Board and Overlay for the on-air picture; add Chat, Vote, Ticker, or Intermission only if you need them. Director is one combined 1920x1080 layout. Digital Dama never stores your platform stream key.'
  ),
  'go_live_packs_section_title', COALESCE(
    NULLIF(trim(value->>'go_live_packs_section_title'), ''),
    'Producer packs (optional)'
  ),
  'go_live_packs_section_blurb', COALESCE(
    NULLIF(trim(value->>'go_live_packs_section_blurb'), ''),
    'Each link is one OBS Browser Source job. Stack only what you need. Revoke expires every link for this cup.'
  ),
  'go_live_chat_link_label', COALESCE(NULLIF(trim(value->>'go_live_chat_link_label'), ''), 'Chat strip'),
  'go_live_vote_link_label', COALESCE(NULLIF(trim(value->>'go_live_vote_link_label'), ''), 'Vote graphic'),
  'go_live_ticker_link_label', COALESCE(NULLIF(trim(value->>'go_live_ticker_link_label'), ''), 'Lower rail / ticker'),
  'go_live_intermission_link_label', COALESCE(NULLIF(trim(value->>'go_live_intermission_link_label'), ''), 'Intermission card'),
  'go_live_director_link_label', COALESCE(NULLIF(trim(value->>'go_live_director_link_label'), ''), 'Director (combined)'),
  'go_live_copy_chat_action', COALESCE(NULLIF(trim(value->>'go_live_copy_chat_action'), ''), 'Copy chat link'),
  'go_live_copy_vote_action', COALESCE(NULLIF(trim(value->>'go_live_copy_vote_action'), ''), 'Copy vote link'),
  'go_live_copy_ticker_action', COALESCE(NULLIF(trim(value->>'go_live_copy_ticker_action'), ''), 'Copy ticker link'),
  'go_live_copy_intermission_action', COALESCE(NULLIF(trim(value->>'go_live_copy_intermission_action'), ''), 'Copy intermission link'),
  'go_live_copy_director_action', COALESCE(NULLIF(trim(value->>'go_live_copy_director_action'), ''), 'Copy director link'),
  'go_live_obs_chat_hint', COALESCE(
    NULLIF(trim(value->>'go_live_obs_chat_hint'), ''),
    'OBS Browser Source: live chat strip. Keep transparent CSS. Suggested size 480x720.'
  ),
  'go_live_obs_vote_hint', COALESCE(
    NULLIF(trim(value->>'go_live_obs_vote_hint'), ''),
    'OBS Browser Source: active vote / poll graphic. Keep transparent CSS. Suggested size 640x360.'
  ),
  'go_live_obs_ticker_hint', COALESCE(
    NULLIF(trim(value->>'go_live_obs_ticker_hint'), ''),
    'OBS Browser Source: short status / next match rail. Keep transparent CSS. Suggested size 1920x80.'
  ),
  'go_live_obs_intermission_hint', COALESCE(
    NULLIF(trim(value->>'go_live_obs_intermission_hint'), ''),
    'OBS Browser Source: break / next round card. Suggested size 1280x720.'
  ),
  'go_live_obs_director_hint', COALESCE(
    NULLIF(trim(value->>'go_live_obs_director_hint'), ''),
    'OBS Browser Source: one 1920x1080 composite (board + overlay zones + chat + vote). Use when you want a single paste.'
  ),
  'go_live_youtube_step_2', COALESCE(
    NULLIF(trim(value->>'go_live_youtube_step_2'), ''),
    'Add Browser Source for the overlay link (names + clocks over camera). Keep default transparent CSS. Optionally add Chat, Vote, Ticker, or Intermission as separate sources.'
  ),
  'go_live_inactive_blurb', COALESCE(
    NULLIF(trim(value->>'go_live_inactive_blurb'), ''),
    'No active links yet. Generate board, overlay, and optional producer pack URLs for OBS.'
  ),
  'go_live_packs_regenerate_blurb', COALESCE(
    NULLIF(trim(value->>'go_live_packs_regenerate_blurb'), ''),
    'Regenerate links to unlock optional producer packs (chat, vote, ticker, intermission, director).'
  )
),
updated_at = NOW()
WHERE key = 'events_organizer_chrome';

-- Heal blurb / step 2 to mention packs even if older soft-fill was shorter.
UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'go_live_blurb', 'Generate secure OBS Browser Source links for this cup. Use Board and Overlay for the on-air picture; add Chat, Vote, Ticker, or Intermission only if you need them. Director is one combined 1920x1080 layout. Digital Dama never stores your platform stream key.',
  'go_live_youtube_step_2', 'Add Browser Source for the overlay link (names + clocks over camera). Keep default transparent CSS. Optionally add Chat, Vote, Ticker, or Intermission as separate sources.'
),
updated_at = NOW()
WHERE key = 'events_organizer_chrome';

-- Admin catalog: modular packs, still no stream keys.
UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{toggles}',
  (
    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN elem->>'key' = 'go_live_enabled'
          THEN elem || jsonb_build_object(
            'description', 'When on, verified hosts can generate tokenized OBS Browser Source links (board, overlay, and optional chat/vote/ticker/intermission/director packs). Stream keys stay in the host encoder or platform studio only.'
          )
        ELSE elem
      END
    ), '[]'::jsonb)
    FROM jsonb_array_elements(COALESCE(value->'toggles', '[]'::jsonb)) AS elem
  )
),
updated_at = NOW()
WHERE key = 'feature_flag_catalog';
