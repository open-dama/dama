-- Arena win rewards completeness: per cup-type rates, marketing seeds, chrome fill.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value
  || CASE
       WHEN COALESCE(value->>'enabled', 'false') = 'false'
        AND COALESCE(value->>'rate_usd', '') = '0.10'
        AND COALESCE(value->>'rate_etb', '') = '0.10'
        AND COALESCE(value->>'withdrawal_threshold_usd', '') = '10.00'
        AND COALESCE(value->>'withdrawal_threshold_etb', '') = '10.00'
        AND COALESCE(value->>'budget_paid', '') = '0.00'
        AND COALESCE(value->>'budget_funded_free', '') = '0.00'
        AND COALESCE(value->>'budget_showcase_free', '') = '0.00'
        AND COALESCE(value->>'max_reward_per_player_cup', '') = '0.00'
       THEN '{
         "rate_etb": "1.00",
         "budget_paid": "250.00",
         "budget_funded_free": "100.00",
         "budget_showcase_free": "0.00",
         "max_reward_usd": "5.00",
         "max_reward_etb": "50.00",
         "max_reward_per_player_cup": "5.00"
       }'::jsonb
       ELSE '{}'::jsonb
     END,
    updated_at = NOW()
WHERE key = 'arena_win_rewards';

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'rate_paid_usd', COALESCE(NULLIF(trim(value->>'rate_paid_usd'), ''), NULLIF(trim(value->>'rate_usd'), '')),
  'rate_paid_etb', COALESCE(NULLIF(trim(value->>'rate_paid_etb'), ''), NULLIF(trim(value->>'rate_etb'), '')),
  'rate_funded_usd', COALESCE(NULLIF(trim(value->>'rate_funded_usd'), ''), NULLIF(trim(value->>'rate_usd'), '')),
  'rate_funded_etb', COALESCE(NULLIF(trim(value->>'rate_funded_etb'), ''), NULLIF(trim(value->>'rate_etb'), '')),
  'rate_showcase_usd', COALESCE(NULLIF(trim(value->>'rate_showcase_usd'), ''), NULLIF(trim(value->>'rate_usd'), '')),
  'rate_showcase_etb', COALESCE(NULLIF(trim(value->>'rate_showcase_etb'), ''), NULLIF(trim(value->>'rate_etb'), '')),
  'podium_paid', COALESCE(NULLIF(trim(value->>'podium_paid'), ''), NULLIF(trim(value->>'podium_rule'), '')),
  'podium_funded_free', COALESCE(NULLIF(trim(value->>'podium_funded_free'), ''), NULLIF(trim(value->>'podium_rule'), '')),
  'podium_showcase_free', COALESCE(NULLIF(trim(value->>'podium_showcase_free'), ''), NULLIF(trim(value->>'podium_rule'), '')),
  'max_reward_usd', COALESCE(NULLIF(trim(value->>'max_reward_usd'), ''), NULLIF(trim(value->>'max_reward_per_player_cup'), '')),
  'max_reward_etb', COALESCE(NULLIF(trim(value->>'max_reward_etb'), ''), NULLIF(trim(value->>'max_reward_per_player_cup'), ''))
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards';

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'toast_locked_fmt',
    CASE
      WHEN COALESCE(value->>'toast_locked_fmt', '') IN (
        '',
        'Arena win recorded. {left} wins left to unlock money rewards.'
      ) THEN 'Arena win recorded. Unlock progress {done} of {need}. {left} wins left to unlock money rewards.'
      ELSE value->>'toast_locked_fmt'
    END,
  'toast_cup_progress_fmt',
    CASE
      WHEN COALESCE(value->>'toast_cup_progress_fmt', '') IN (
        '',
        'Arena win recorded. {left} wins left in this cup to start money rewards.'
      ) THEN 'Arena win recorded. This cup progress {done} of {need}. {left} wins left in this cup to start money rewards.'
      ELSE value->>'toast_cup_progress_fmt'
    END,
  'toast_pending_fmt',
    COALESCE(NULLIF(trim(value->>'toast_pending_fmt'), ''), 'This Arena finished. Win reward {amount} {currency} is waiting through the dispute window.'),
  'status_empty',
    COALESCE(NULLIF(trim(value->>'status_empty'), ''), value->>'empty_state'),
  'status_off',
    COALESCE(NULLIF(trim(value->>'status_off'), ''), value->>'program_off')
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || '{
    "rate_paid_usd_label": "Paid Arena rate USD",
    "rate_paid_etb_label": "Paid Arena rate ETB",
    "rate_funded_usd_label": "Funded free Arena rate USD",
    "rate_funded_etb_label": "Funded free Arena rate ETB",
    "rate_showcase_usd_label": "Showcase free Arena rate USD",
    "rate_showcase_etb_label": "Showcase free Arena rate ETB",
    "podium_paid_label": "Paid Arena podium rule",
    "podium_funded_label": "Funded free Arena podium rule",
    "podium_showcase_label": "Showcase free Arena podium rule",
    "max_reward_usd_label": "Max reward per player USD",
    "max_reward_etb_label": "Max reward per player ETB",
    "disable_rate_hint": "Set a rate to 0 to stop paying that currency for the matching cup type.",
    "progress_load_action": "Load player progress",
    "progress_account_label": "Account unlock",
    "progress_cup_label": "Current Arena cup",
    "progress_pending_label": "Pending settle",
    "progress_settled_label": "Settled rewards"
  }'::jsonb
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome'
  AND COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'rate_paid_usd_label'), ''), '') = '';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || '{
    "copy_label_card_title": "Card title",
    "copy_label_card_blurb": "Card blurb",
    "copy_label_empty_state": "Empty state",
    "copy_label_toast_locked_fmt": "Locked win toast",
    "copy_label_toast_unlocked": "Unlock toast",
    "copy_label_toast_cup_progress_fmt": "Cup progress toast",
    "copy_label_toast_cup_cleared": "Cup gate cleared toast",
    "copy_label_toast_earned_fmt": "Eligible win toast",
    "copy_label_toast_cup_missed": "Cup gate missed toast",
    "copy_label_toast_pending_fmt": "Pending settle toast",
    "copy_label_toast_settled_fmt": "Settled toast",
    "copy_label_toast_threshold_fmt": "Threshold remaining toast",
    "copy_label_toast_withdraw_ready": "Withdrawal ready toast",
    "copy_label_unavailable": "Unavailable message",
    "copy_label_program_off": "Program off message",
    "copy_label_account_gate_label": "Account gate label",
    "copy_label_cup_gate_label": "Cup gate label",
    "copy_label_wins_progress_fmt": "Wins progress format",
    "copy_label_wins_left_fmt": "Wins left format",
    "copy_label_rate_fmt": "Rate format",
    "copy_label_pending_cup_label": "Pending this cup label",
    "copy_label_pending_settle_label": "Waiting to settle label",
    "copy_label_settled_label": "Settled rewards label",
    "copy_label_wallet_label": "Wallet balance label",
    "copy_label_threshold_label": "Withdrawal threshold label",
    "copy_label_threshold_left_fmt": "Threshold remaining format",
    "copy_label_withdrawal_ready": "Withdrawal ready message",
    "copy_label_action_join_arena": "Join Arena action",
    "copy_label_action_continue_arena": "Continue Arena action",
    "copy_label_action_open_wallet": "Open Wallet action",
    "copy_label_join_href": "Join Arena path",
    "copy_label_wallet_href": "Wallet path",
    "copy_label_lobby_title": "Lobby title",
    "copy_label_status_locked": "Locked status",
    "copy_label_status_cup_gate": "Cup gate status",
    "copy_label_status_cleared": "Cleared status",
    "copy_label_status_pending_settle": "Pending settle status",
    "copy_label_status_settled": "Settled status",
    "copy_label_status_empty": "Empty status",
    "copy_label_status_off": "Off status",
    "copy_label_notify_title": "Notification title"
  }'::jsonb
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome'
  AND COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_card_title'), ''), '') = '';
