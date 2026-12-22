-- Per-game FMJD board size labels for casual, AI, invite, and matchmaking create.
-- Global platform_settings.board_rules stays the app-wide default.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'board_size_label', 'Board size',
  'board_size_blurb', 'This game uses the selected board. New games start from the app-wide FMJD board size.',
  'board_size_8_label', '8 × 8',
  'board_size_10_label', '10 × 10',
  'board_size_required', 'Choose a board size.',
  'err_board_size_invalid', 'Choose 8 × 8 or 10 × 10.'
),
updated_at = NOW()
WHERE key = 'play_rail_chrome';
