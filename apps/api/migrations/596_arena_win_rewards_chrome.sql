-- Arena win rewards: settings, chrome, nav, notifications, wallet labels.
-- Program starts off so live prize, wallet, and cash-out stay unchanged until admin enables it.
-- Soft-fill only. Idempotent. No em dashes.

UPDATE platform_settings
SET value = value || '{
  "my_tournaments_arena_reward_label": "Arena win reward"
}'::jsonb,
    updated_at = NOW()
WHERE key = 'tournaments_player_chrome'
  AND COALESCE(NULLIF(trim(value->>'my_tournaments_arena_reward_label'), ''), '') = '';

INSERT INTO platform_settings (key, value, updated_at)
VALUES (
  'arena_win_rewards',
  '{
    "enabled": false,
    "account_unlock_wins": 10,
    "cup_gate_wins": 10,
    "count_mode": "all_after_gate",
    "rate_usd": "0.10",
    "rate_etb": "0.10",
    "withdrawal_threshold_usd": "10.00",
    "withdrawal_threshold_etb": "10.00",
    "paid_enabled": true,
    "funded_free_enabled": true,
    "showcase_free_enabled": false,
    "budget_paid": "0.00",
    "budget_funded_free": "0.00",
    "budget_showcase_free": "0.00",
    "podium_rule": "no_share",
    "max_paid_wins_per_player_cup": 50,
    "max_reward_per_player_cup": "0.00",
    "same_opponent_paid_win_limit": 2,
    "min_moves": 8,
    "count_forfeit_wins": false
  }'::jsonb,
  NOW()
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO platform_settings (key, value, updated_at)
VALUES (
  'arena_win_rewards_chrome',
  '{
    "source": "database",
    "unavailable": "Arena win rewards are unavailable",
    "card_title": "Arena win rewards",
    "card_blurb": "Win Arena games to unlock money rewards. Cup points stay ranking points.",
    "program_off": "Arena win rewards are off",
    "empty_state": "Play an Arena cup to start win rewards.",
    "account_gate_label": "Account unlock",
    "cup_gate_label": "This Arena cup",
    "wins_progress_fmt": "{done} / {need} wins",
    "wins_left_fmt": "{left} wins left",
    "rate_fmt": "1 win = {rate} {currency}",
    "pending_cup_label": "Pending this cup",
    "pending_settle_label": "Waiting to settle",
    "settled_label": "Settled rewards",
    "wallet_label": "Wallet balance",
    "threshold_label": "Withdrawal opens at",
    "threshold_left_fmt": "{amount} {currency} left to unlock withdrawal",
    "withdrawal_ready": "Withdrawal is available",
    "action_join_arena": "Join an Arena cup",
    "action_continue_arena": "Continue this Arena",
    "action_open_wallet": "Open Wallet",
    "join_href": "/?view=tournaments",
    "wallet_href": "/wallet",
    "lobby_title": "Arena win reward progress",
    "status_locked": "Account unlock in progress",
    "status_cup_gate": "Cup win gate in progress",
    "status_cleared": "Cup win gate cleared",
    "status_pending_settle": "Reward waiting for settle",
    "status_settled": "Reward settled to wallet",
    "toast_locked_fmt": "Arena win recorded. {left} wins left to unlock money rewards.",
    "toast_unlocked": "Account unlocked for Arena win rewards. This cup still uses its own win gate.",
    "toast_cup_progress_fmt": "Arena win recorded. {left} wins left in this cup to start money rewards.",
    "toast_cup_cleared": "Cup win gate cleared. Eligible Arena wins can earn money rewards after this cup finishes.",
    "toast_earned_fmt": "Eligible Arena win recorded. Pending reward {amount} {currency} after this cup settles.",
    "toast_cup_missed": "This Arena ended before the cup win gate. No win reward from this cup.",
    "toast_settled_fmt": "Arena win reward {amount} {currency} credited to your wallet.",
    "toast_threshold_fmt": "Wallet updated. {amount} {currency} left to unlock withdrawal.",
    "toast_withdraw_ready": "Withdrawal is available. Open Wallet to request a payout.",
    "notify_title": "Arena win reward"
  }'::jsonb,
  NOW()
)
ON CONFLICT (key) DO NOTHING;

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'list_kind_arena_win_reward_payout',
  COALESCE(NULLIF(trim(value->>'list_kind_arena_win_reward_payout'), ''), 'Arena win reward'),
  'payout_threshold_blocked_fmt',
  COALESCE(NULLIF(trim(value->>'payout_threshold_blocked_fmt'), ''), '{amount} {currency} left to unlock withdrawal. Keep playing until your wallet reaches the Arena win reward threshold.'),
  'payout_threshold_blocked',
  COALESCE(NULLIF(trim(value->>'payout_threshold_blocked'), ''), 'Withdrawal is locked until your wallet reaches the Arena win reward threshold.')
),
updated_at = NOW()
WHERE key = 'wallet_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{payments}',
  COALESCE(value->'payments', '{}'::jsonb) || jsonb_build_object(
    'txn_kind_arena_win_reward_payout',
    COALESCE(NULLIF(trim(value->'payments'->>'txn_kind_arena_win_reward_payout'), ''), 'Arena win reward')
  )
),
updated_at = NOW()
WHERE key = 'admin_console_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || '{
    "page_title": "Arena win rewards",
    "page_blurb": "Control Arena win money rewards. Cup prize pots stay on Tournaments. Cash-out review stays on Payments.",
    "tab_program": "Program",
    "tab_rates": "Rates",
    "tab_gates": "Gates",
    "tab_safety": "Safety",
    "tab_cups": "Cup types",
    "tab_copy": "Player copy",
    "tab_progress": "Player progress",
    "tab_payouts": "Reward rows",
    "save_action": "Save",
    "save_pending": "Saving",
    "toast_saved": "Arena win rewards saved",
    "toast_failed": "Could not save Arena win rewards",
    "load_failed": "Could not load Arena win rewards",
    "search_label": "Search",
    "search_placeholder": "Search player or cup",
    "empty_label": "No rows",
    "settle_action": "Settle due rewards",
    "settle_pending": "Settling",
    "toast_settled": "Due Arena win rewards settled",
    "enabled_label": "Program on",
    "account_unlock_label": "Account unlock wins",
    "cup_gate_label": "Per-cup win gate",
    "count_mode_label": "Count mode",
    "count_mode_all": "All cup wins count after the gate",
    "count_mode_after": "Only wins after the gate count",
    "rate_usd_label": "Rate USD",
    "rate_etb_label": "Rate ETB",
    "threshold_usd_label": "Withdrawal threshold USD",
    "threshold_etb_label": "Withdrawal threshold ETB",
    "paid_label": "Paid Arena cups",
    "funded_label": "Funded free Arena cups",
    "showcase_label": "Showcase free Arena cups",
    "budget_paid_label": "Paid Arena budget",
    "budget_funded_label": "Funded free Arena budget",
    "budget_showcase_label": "Showcase free Arena budget",
    "podium_label": "Podium rule",
    "podium_also": "Podium also gets win rewards",
    "podium_prize_only": "Podium gets prize money only",
    "podium_no_share": "Skip anyone who already gets a cup prize share",
    "max_wins_label": "Max paid wins per player per Arena",
    "max_reward_label": "Max reward per player per Arena",
    "same_opponent_label": "Same opponent paid win limit",
    "min_moves_label": "Minimum moves for a counted win",
    "forfeit_label": "Count forfeit wins",
    "copy_save_action": "Save player copy",
    "progress_user_label": "Player id",
    "col_user": "Player",
    "col_cup": "Cup",
    "col_wins": "Wins",
    "col_amount": "Amount",
    "col_status": "Status",
    "col_currency": "Currency",
    "yes": "Yes",
    "no": "No",
    "budget_hint": "Budget 0 means no platform cap for that cup type."
  }'::jsonb
),
updated_at = NOW()
WHERE key = 'admin_console_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{wallet_ledger_kinds}',
  (
    SELECT COALESCE(jsonb_agg(DISTINCT x), '[]'::jsonb)
    FROM (
      SELECT jsonb_array_elements_text(COALESCE(value->'wallet_ledger_kinds', '[]'::jsonb)) AS x
      UNION ALL
      SELECT 'arena_win_reward_payout'
    ) s
  )
),
updated_at = NOW()
WHERE key = 'client_enums';

INSERT INTO notification_kinds (code, audience, title_template, body_template, href_path, href_query_key)
VALUES
  (
    'player.arena_win_reward',
    'player',
    'Arena win reward',
    '%s',
    '/dashboard',
    ''
  ),
  (
    'player.arena_win_reward_settled',
    'player',
    'Arena win reward settled',
    '%s',
    '/transactions',
    'id'
  )
ON CONFLICT (code) DO UPDATE SET
  audience = EXCLUDED.audience,
  title_template = COALESCE(NULLIF(trim(notification_kinds.title_template), ''), EXCLUDED.title_template),
  body_template = COALESCE(NULLIF(trim(notification_kinds.body_template), ''), EXCLUDED.body_template),
  href_path = EXCLUDED.href_path,
  href_query_key = EXCLUDED.href_query_key;

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{sections}',
  (
    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN EXISTS (
          SELECT 1
          FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) AS it
          WHERE it->>'href' IN ('/tournaments', '/events', '/progression')
             OR it->>'id' IN ('tournaments', 'events', 'progression')
        ) THEN
          jsonb_set(
            sec,
            '{items}',
            (
              SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
              FROM (
                SELECT item
                FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) AS item
                WHERE item->>'id' IS DISTINCT FROM 'arena-win-rewards'
                  AND item->>'href' IS DISTINCT FROM '/arena-win-rewards'
                UNION ALL
                SELECT jsonb_build_object(
                  'id', 'arena-win-rewards',
                  'label', 'Arena win rewards',
                  'href', '/arena-win-rewards'
                )
              ) merged(item)
            )
          )
        ELSE sec
      END
    ), '[]'::jsonb)
    FROM jsonb_array_elements(COALESCE(value->'sections', '[]'::jsonb)) AS sec
  )
),
updated_at = NOW()
WHERE key = 'console_nav';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{modules}',
  (
    SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
    FROM (
      SELECT elem
      FROM jsonb_array_elements(COALESCE(value->'modules', '[]'::jsonb)) AS elem
      WHERE elem->>'href' IS DISTINCT FROM '/arena-win-rewards'
      UNION ALL
      SELECT jsonb_build_object(
        'title', 'Arena win rewards',
        'href', '/arena-win-rewards',
        'body', 'Rates, win gates, cup types, player copy, progress, and settle rows.'
      )
    ) t(elem)
  )
),
updated_at = NOW()
WHERE key = 'console_nav';
