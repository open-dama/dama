-- Arena win rewards: finish skip copy and admin skip-reason column.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'toast_account_locked_finish',
    COALESCE(NULLIF(trim(value->>'toast_account_locked_finish'), ''), 'This Arena finished. Your account unlock is not complete yet, so this cup paid no win reward.'),
  'toast_cash_off',
    COALESCE(NULLIF(trim(value->>'toast_cash_off'), ''), 'This Arena finished. Cash win rewards are off for this cup type, so no win reward was added.'),
  'toast_budget',
    COALESCE(NULLIF(trim(value->>'toast_budget'), ''), 'This Arena finished. The posted win-reward budget for this cup type is already used, so no win reward was added.'),
  'toast_same_opponent',
    COALESCE(NULLIF(trim(value->>'toast_same_opponent'), ''), 'This Arena finished. The same-opponent paid win limit left no eligible wins, so no win reward was added.'),
  'toast_zero_amount',
    COALESCE(NULLIF(trim(value->>'toast_zero_amount'), ''), 'This Arena finished. Eligible wins did not produce a wallet amount, so no win reward was added.')
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || '{
    "col_skip_reason": "Skip reason",
    "copy_label_toast_account_locked_finish": "Account locked finish toast",
    "copy_label_toast_cash_off": "Cash off finish toast",
    "copy_label_toast_budget": "Budget finish toast",
    "copy_label_toast_same_opponent": "Same opponent finish toast",
    "copy_label_toast_zero_amount": "Zero amount finish toast"
  }'::jsonb
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome'
  AND COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'col_skip_reason'), ''), '') = '';
