-- Go Live chrome: platform-agnostic OBS / broadcast copy (not YouTube-only).
-- Additive heal. Does not drop or delete. Does not store any platform stream keys.
-- Board + overlay links work with OBS (or similar) Browser Source for any destination
-- (YouTube, Twitch, Facebook, Restream, RTMP encoder, TV workflow, etc.).

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'go_live_blurb', 'Generate secure board and overlay links for OBS Browser Source (or similar). Use them for any stream destination or TV workflow. Digital Dama never stores your platform stream key.',
  'go_live_youtube_checklist_title', 'Stream destination (OBS or encoder)',
  'go_live_youtube_step_1', 'In OBS (or your encoder): Settings, Stream, pick your service (YouTube, Twitch, Facebook, custom RTMP, and so on) and paste that platform stream key there only.',
  'go_live_youtube_step_2', 'Add Browser Source, paste the overlay link (names + clocks over camera). Keep default transparent CSS.',
  'go_live_youtube_step_3', 'Add Browser Source or Window Capture for the board link to show the match.',
  'go_live_youtube_step_4', 'Start streaming (or send the program feed to your TV / production switcher).'
),
updated_at = NOW()
WHERE key = 'events_organizer_chrome';

-- Admin catalog blurb: same toolkit, any destination.
UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{toggles}',
  (
    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN elem->>'key' = 'go_live_enabled'
          THEN elem || jsonb_build_object(
            'description', 'When on, verified hosts can generate tokenized board and overlay links for OBS Browser Source (or similar). Stream keys stay in the host encoder or platform studio only.'
          )
        ELSE elem
      END
    ), '[]'::jsonb)
    FROM jsonb_array_elements(COALESCE(value->'toggles', '[]'::jsonb)) AS elem
  )
),
updated_at = NOW()
WHERE key = 'feature_flag_catalog';
