-- Unplayed Stop is an abort with no winner. Places stay blank until a real result.
-- Soft-fill chrome only. Repair unsettled no-play cups and unplayed Stop history.
-- Settled prize payouts stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'stop_game_confirm_unplayed_description',
    COALESCE(
      NULLIF(trim(value->>'stop_game_confirm_unplayed_description'), ''),
      'Stopping now ends this match with no winner. No rating, cup points, or prize place is awarded.'
    ),
  'match_aborted_message',
    COALESCE(
      NULLIF(trim(value->>'match_aborted_message'), ''),
      'This match ended with no winner.'
    ),
  'notif_result_aborted',
    COALESCE(
      NULLIF(trim(value->>'notif_result_aborted'), ''),
      'aborted'
    )
),
    updated_at = NOW()
WHERE key = 'play_chrome';

UPDATE match_history
SET winner_id = NULL,
    is_draw = false,
    end_reason = 'abort'
WHERE COALESCE(move_count, 0) = 0
  AND COALESCE(end_reason, '') IN ('resign', 'abort')
  AND (winner_id IS NOT NULL OR is_draw = true OR COALESCE(end_reason, '') = 'resign');

UPDATE tournament_bracket_matches m
SET winner_id = NULL,
    updated_at = NOW()
FROM match_history mh
WHERE mh.game_id = m.game_id
  AND COALESCE(mh.move_count, 0) = 0
  AND COALESCE(mh.end_reason, '') = 'abort'
  AND m.winner_id IS NOT NULL;

UPDATE hosted_event_bracket_matches m
SET winner_id = NULL,
    updated_at = NOW()
FROM match_history mh
WHERE mh.game_id = m.game_id
  AND COALESCE(mh.move_count, 0) = 0
  AND COALESCE(mh.end_reason, '') = 'abort'
  AND m.winner_id IS NOT NULL;

UPDATE tournaments t
SET winner_id = NULL,
    updated_at = NOW()
WHERE t.finished_at IS NOT NULL
  AND t.prize_settled_at IS NULL
  AND t.format_id = 'arena'
  AND t.winner_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM tournament_entries e
    WHERE e.tournament_id = t.id
      AND (
        COALESCE(e.arena_wins, 0)
        + COALESCE(e.arena_losses, 0)
        + COALESCE(e.arena_draws, 0)
      ) > 0
  );

UPDATE tournament_entries e
SET placement = NULL
FROM tournaments t
WHERE e.tournament_id = t.id
  AND t.finished_at IS NOT NULL
  AND t.prize_settled_at IS NULL
  AND t.format_id = 'arena'
  AND e.placement IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM tournament_entries x
    WHERE x.tournament_id = t.id
      AND (
        COALESCE(x.arena_wins, 0)
        + COALESCE(x.arena_losses, 0)
        + COALESCE(x.arena_draws, 0)
      ) > 0
  );

UPDATE hosted_events t
SET winner_id = NULL,
    updated_at = NOW()
WHERE t.finished_at IS NOT NULL
  AND t.prize_settled_at IS NULL
  AND t.format_id = 'arena'
  AND t.winner_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM hosted_event_entries e
    WHERE e.event_id = t.id
      AND (
        COALESCE(e.arena_wins, 0)
        + COALESCE(e.arena_losses, 0)
        + COALESCE(e.arena_draws, 0)
      ) > 0
  );

UPDATE hosted_event_entries e
SET placement = NULL
FROM hosted_events t
WHERE e.event_id = t.id
  AND t.finished_at IS NOT NULL
  AND t.prize_settled_at IS NULL
  AND t.format_id = 'arena'
  AND e.placement IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM hosted_event_entries x
    WHERE x.event_id = t.id
      AND (
        COALESCE(x.arena_wins, 0)
        + COALESCE(x.arena_losses, 0)
        + COALESCE(x.arena_draws, 0)
      ) > 0
  );
