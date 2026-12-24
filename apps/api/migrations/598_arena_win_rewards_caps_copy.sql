-- Arena win rewards: per cup-type caps, prize/reward finish copy, admin links.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'max_wins_paid', COALESCE(NULLIF(value->>'max_wins_paid', '')::int, (value->>'max_paid_wins_per_player_cup')::int),
  'max_wins_funded_free', COALESCE(NULLIF(value->>'max_wins_funded_free', '')::int, (value->>'max_paid_wins_per_player_cup')::int),
  'max_wins_showcase_free', COALESCE(NULLIF(value->>'max_wins_showcase_free', '')::int, (value->>'max_paid_wins_per_player_cup')::int),
  'max_reward_paid_usd', COALESCE(NULLIF(trim(value->>'max_reward_paid_usd'), ''), NULLIF(trim(value->>'max_reward_usd'), '')),
  'max_reward_paid_etb', COALESCE(NULLIF(trim(value->>'max_reward_paid_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), '')),
  'max_reward_funded_usd', COALESCE(NULLIF(trim(value->>'max_reward_funded_usd'), ''), NULLIF(trim(value->>'max_reward_usd'), '')),
  'max_reward_funded_etb', COALESCE(NULLIF(trim(value->>'max_reward_funded_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), '')),
  'max_reward_showcase_usd', COALESCE(NULLIF(trim(value->>'max_reward_showcase_usd'), ''), NULLIF(trim(value->>'max_reward_usd'), '')),
  'max_reward_showcase_etb', COALESCE(NULLIF(trim(value->>'max_reward_showcase_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), ''))
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards';

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'toast_prize_only', COALESCE(NULLIF(trim(value->>'toast_prize_only'), ''), 'This Arena finished. Your cup prize stays on the prize line. No Arena win reward was added for this cup.'),
  'toast_reward_only_fmt', COALESCE(NULLIF(trim(value->>'toast_reward_only_fmt'), ''), 'This Arena finished. Win reward {amount} {currency} is waiting through the dispute window.'),
  'toast_prize_and_reward_fmt', COALESCE(NULLIF(trim(value->>'toast_prize_and_reward_fmt'), ''), 'This Arena finished. Cup prize and win reward {amount} {currency} stay on separate wallet lines after settle.')
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || '{
    "max_wins_paid_label": "Paid Arena max paid wins",
    "max_wins_funded_label": "Funded free Arena max paid wins",
    "max_wins_showcase_label": "Showcase free Arena max paid wins",
    "max_reward_paid_usd_label": "Paid Arena max reward USD",
    "max_reward_paid_etb_label": "Paid Arena max reward ETB",
    "max_reward_funded_usd_label": "Funded free Arena max reward USD",
    "max_reward_funded_etb_label": "Funded free Arena max reward ETB",
    "max_reward_showcase_usd_label": "Showcase free Arena max reward USD",
    "max_reward_showcase_etb_label": "Showcase free Arena max reward ETB",
    "link_prize_settle": "Open prize settle settings",
    "link_prize_settle_href": "/tournaments",
    "link_payouts": "Open payout review",
    "link_payouts_href": "/payments/payouts",
    "copy_label_toast_prize_only": "Prize only toast",
    "copy_label_toast_reward_only_fmt": "Reward only toast",
    "copy_label_toast_prize_and_reward_fmt": "Prize plus reward toast"
  }'::jsonb
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome'
  AND COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'max_wins_paid_label'), ''), '') = '';
