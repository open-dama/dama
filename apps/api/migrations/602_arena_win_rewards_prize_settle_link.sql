-- Arena win rewards: open the existing Tournaments prize-settle tab from the admin menu.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{arena_win_rewards,link_prize_settle_href}',
  '"/tournaments?tab=prize-settle"'::jsonb
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome'
  AND COALESCE(value->'arena_win_rewards'->>'link_prize_settle_href', '') IN (
    '',
    '/tournaments'
  );
