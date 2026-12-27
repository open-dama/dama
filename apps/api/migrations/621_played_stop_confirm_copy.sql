-- Played Stop is a resign. Confirm copy must say that clearly and must not call it a played win.
-- Replace only the old opponent-wins confirm text. Custom admin copy stays unchanged.
-- Settled prizes, career totals, and official forfeit stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = jsonb_set(
      value,
      '{stop_game_confirm_description}',
      to_jsonb('You will resign this match. This is not a played win. Cup points, win rewards, and prize places are not awarded from this Stop.'::text),
      true
    ),
    updated_at = NOW()
WHERE key = 'play_chrome'
  AND COALESCE(value->>'stop_game_confirm_description', '') ILIKE '%opponent wins%';
