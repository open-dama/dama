-- Arena win rewards: admin labels for reward row status and skip reason.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || jsonb_build_object(
    'status_pending_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'status_pending_label'), ''), 'Pending settle'),
    'status_settled_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'status_settled_label'), ''), 'Settled'),
    'status_failed_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'status_failed_label'), ''), 'Failed'),
    'status_skipped_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'status_skipped_label'), ''), 'Skipped'),
    'skip_account_locked_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'skip_account_locked_label'), ''), 'Account unlock still closed'),
    'skip_cup_gate_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'skip_cup_gate_label'), ''), 'Cup win gate missed'),
    'skip_cash_off_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'skip_cash_off_label'), ''), 'Cash reward off for this cup type'),
    'skip_prize_share_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'skip_prize_share_label'), ''), 'Cup prize only'),
    'skip_podium_prize_only_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'skip_podium_prize_only_label'), ''), 'Podium prize only'),
    'skip_same_opponent_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'skip_same_opponent_label'), ''), 'Same-opponent paid win limit'),
    'skip_zero_amount_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'skip_zero_amount_label'), ''), 'Zero amount'),
    'skip_budget_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'skip_budget_label'), ''), 'Cup type budget used')
  )
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome';
