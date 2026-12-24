-- Arena win rewards: blocked cash-out copy names the remaining amount.
-- Soft-replace only the original seed. Does not turn the program on.
-- Existing prize, wallet credit, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{payout_threshold_blocked_fmt}',
  to_jsonb('{amount} {currency} left to unlock withdrawal. Keep playing until your wallet reaches the Arena win reward threshold.'::text)
),
    updated_at = NOW()
WHERE key = 'wallet_chrome'
  AND COALESCE(value->>'payout_threshold_blocked_fmt', '') = 'Withdrawal opens at {amount} {currency}. Keep playing until your wallet reaches that amount.';
