-- Stop is not a played result. Abort and resign must not keep a stored winner.
-- Official forfeit stays a separate end_reason and is left unchanged.
-- Settled prize payouts and career totals stay unchanged.
-- No em dashes.

UPDATE match_history
SET winner_id = NULL,
    is_draw = false
WHERE COALESCE(end_reason, '') IN ('abort', 'resign')
  AND (winner_id IS NOT NULL OR is_draw = true);

UPDATE tournament_bracket_matches m
SET winner_id = NULL,
    updated_at = NOW()
FROM match_history mh
WHERE mh.game_id = m.game_id
  AND COALESCE(mh.end_reason, '') IN ('abort', 'resign')
  AND m.winner_id IS NOT NULL;

UPDATE hosted_event_bracket_matches m
SET winner_id = NULL,
    updated_at = NOW()
FROM match_history mh
WHERE mh.game_id = m.game_id
  AND COALESCE(mh.end_reason, '') IN ('abort', 'resign')
  AND m.winner_id IS NOT NULL;

UPDATE arena_win_reward_board_ends
SET winner_id = NULL,
    is_draw = false
WHERE COALESCE(end_reason, '') IN ('abort', 'resign')
  AND (NULLIF(trim(winner_id), '') IS NOT NULL OR is_draw = true);
