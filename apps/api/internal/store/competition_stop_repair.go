package store

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"dama/apps/api/internal/db"
)

// BackfillEmptyMatchEndReasons copies a known board end reason onto history rows
// that were recorded before end_reason existed. Empty lookups stay unchanged.
func BackfillEmptyMatchEndReasons(ctx context.Context, h *db.Handle, lookup func(gameID string) string) (int, error) {
	if h == nil || !h.Ready() || lookup == nil {
		return 0, nil
	}
	rows, err := h.Pool.Query(ctx, `
		SELECT game_id::text
		FROM match_history
		WHERE COALESCE(end_reason, '') = ''
		  AND game_id IS NOT NULL`)
	if err != nil {
		return 0, err
	}
	defer rows.Close()
	ids := make([]string, 0)
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return 0, err
		}
		id = strings.TrimSpace(id)
		if id != "" {
			ids = append(ids, id)
		}
	}
	if err := rows.Err(); err != nil {
		return 0, err
	}
	updated := 0
	for _, id := range ids {
		reason := strings.TrimSpace(lookup(id))
		if reason == "" {
			continue
		}
		tag, err := h.Pool.Exec(ctx, `
			UPDATE match_history
			SET end_reason = $2
			WHERE game_id = $1::uuid
			  AND COALESCE(end_reason, '') = ''`, id, reason)
		if err != nil {
			return updated, err
		}
		updated += int(tag.RowsAffected())
	}
	return updated, nil
}

// DropResignCompetitionPointNotifications removes point awards that came from Stop.
// A Stop is not an earned result, so the award must not stay visible or toast.
func DropResignCompetitionPointNotifications(ctx context.Context, h *db.Handle) (int, error) {
	if h == nil || !h.Ready() {
		return 0, nil
	}
	tag, err := h.Pool.Exec(ctx, `
		DELETE FROM app_notifications n
		USING match_history mh
		WHERE n.kind_code = 'player.competition_points_awarded'
		  AND mh.end_reason IN ($1, $2)
		  AND n.dedupe_key = 'competition_points:' || mh.game_id::text || ':' || n.recipient_id::text`,
		StopEndReasonResign, StopEndReasonAbort)
	if err != nil {
		return 0, err
	}
	return int(tag.RowsAffected()), nil
}

type arenaReplayMatch struct {
	playerA    string
	playerB    string
	winnerID   string
	finishedAt time.Time
	endReason  string
	isDraw     bool
}

// RebuildUnsettledArenaScoresSkippingResign recomputes arena points for cups whose
// prizes are not settled. Confirmed Stop games are left out of the score.
func RebuildUnsettledArenaScoresSkippingResign(
	ctx context.Context,
	h *db.Handle,
	arenaFormat, eventDoneStatus, tournamentDoneStatus, arenaPhase string,
	score ArenaScoreConfig,
) (int, error) {
	if h == nil || !h.Ready() {
		return 0, nil
	}
	arenaFormat = strings.TrimSpace(arenaFormat)
	eventDoneStatus = strings.TrimSpace(eventDoneStatus)
	tournamentDoneStatus = strings.TrimSpace(tournamentDoneStatus)
	arenaPhase = strings.TrimSpace(arenaPhase)
	if arenaFormat == "" || eventDoneStatus == "" || tournamentDoneStatus == "" || arenaPhase == "" {
		return 0, fmt.Errorf("arena repair enums required")
	}
	rebuilt := 0
	eventIDs, err := listUnsettledArenaIDs(ctx, h, `
		SELECT id::text FROM hosted_events
		WHERE format_id = $1 AND prize_settled_at IS NULL`, arenaFormat)
	if err != nil {
		return 0, err
	}
	events := NewHostedEventStore(h)
	for _, id := range eventIDs {
		changed, err := rebuildOneArena(ctx, h, events, nil, id, "hosted_event_bracket_matches", "event_id", "hosted_event_entries", eventDoneStatus, arenaPhase, score)
		if err != nil {
			return rebuilt, err
		}
		if changed {
			rebuilt++
		}
	}
	tourIDs, err := listUnsettledArenaIDs(ctx, h, `
		SELECT id::text FROM tournaments
		WHERE format_id = $1 AND prize_settled_at IS NULL`, arenaFormat)
	if err != nil {
		return rebuilt, err
	}
	tours := NewTournamentStore(h)
	for _, id := range tourIDs {
		changed, err := rebuildOneArena(ctx, h, nil, tours, id, "tournament_bracket_matches", "tournament_id", "tournament_entries", tournamentDoneStatus, arenaPhase, score)
		if err != nil {
			return rebuilt, err
		}
		if changed {
			rebuilt++
		}
	}
	return rebuilt, nil
}

func listUnsettledArenaIDs(ctx context.Context, h *db.Handle, q, arenaFormat string) ([]string, error) {
	rows, err := h.Pool.Query(ctx, q, arenaFormat)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]string, 0)
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, id)
	}
	return out, rows.Err()
}

func rebuildOneArena(
	ctx context.Context,
	h *db.Handle,
	events *HostedEventStore,
	tours *TournamentStore,
	entityID, matchTable, entityCol, entryTable, doneStatus, arenaPhase string,
	score ArenaScoreConfig,
) (bool, error) {
	rows, err := h.Pool.Query(ctx, fmt.Sprintf(`
		SELECT COALESCE(m.player_a_id::text, ''), COALESCE(m.player_b_id::text, ''),
		       COALESCE(m.winner_id::text, ''), COALESCE(m.finished_at, m.updated_at),
		       COALESCE(mh.end_reason, ''), COALESCE(mh.is_draw, false)
		FROM %s m
		LEFT JOIN match_history mh ON mh.game_id = m.game_id
		WHERE m.%s = $1::uuid
		  AND m.phase = $2
		  AND m.status = $3
		  AND m.player_a_id IS NOT NULL
		  AND m.player_b_id IS NOT NULL
		  AND COALESCE(m.is_bye, false) = false`, matchTable, entityCol), entityID, arenaPhase, doneStatus)
	if err != nil {
		return false, err
	}
	defer rows.Close()
	matches := make([]arenaReplayMatch, 0)
	hasResign := false
	for rows.Next() {
		var m arenaReplayMatch
		if err := rows.Scan(&m.playerA, &m.playerB, &m.winnerID, &m.finishedAt, &m.endReason, &m.isDraw); err != nil {
			return false, err
		}
		if StopResign(m.endReason) || StopAbort(m.endReason) {
			hasResign = true
		}
		matches = append(matches, m)
	}
	if err := rows.Err(); err != nil {
		return false, err
	}
	if !hasResign {
		return false, nil
	}
	sort.SliceStable(matches, func(i, j int) bool {
		return matches[i].finishedAt.Before(matches[j].finishedAt)
	})

	tx, err := h.Pool.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, fmt.Sprintf(`
		UPDATE %s SET
			arena_points = 0,
			arena_streak = 0,
			arena_best_streak = 0,
			arena_wins = 0,
			arena_losses = 0,
			arena_draws = 0
		WHERE %s = $1::uuid`, entryTable, entityCol), entityID); err != nil {
		return false, err
	}
	for _, m := range matches {
		if StopResign(m.endReason) || StopAbort(m.endReason) {
			continue
		}
		winner := strings.TrimSpace(m.winnerID)
		if winner == "" {
			if !m.isDraw {
				continue
			}
			if events != nil {
				if _, err := events.applyArenaEntryScoresTx(ctx, tx, entryTable, entityCol, entityID, m.playerA, false, false, true, score); err != nil {
					return false, err
				}
				if _, err := events.applyArenaEntryScoresTx(ctx, tx, entryTable, entityCol, entityID, m.playerB, false, false, true, score); err != nil {
					return false, err
				}
			} else if tours != nil {
				if _, err := tours.applyArenaEntryScoresTx(ctx, tx, entryTable, entityCol, entityID, m.playerA, false, false, true, score); err != nil {
					return false, err
				}
				if _, err := tours.applyArenaEntryScoresTx(ctx, tx, entryTable, entityCol, entityID, m.playerB, false, false, true, score); err != nil {
					return false, err
				}
			}
			continue
		}
		loser := m.playerB
		if winner == m.playerB {
			loser = m.playerA
		} else if winner != m.playerA {
			continue
		}
		if events != nil {
			if _, err := events.applyArenaEntryScoresTx(ctx, tx, entryTable, entityCol, entityID, winner, true, false, false, score); err != nil {
				return false, err
			}
			if _, err := events.applyArenaEntryScoresTx(ctx, tx, entryTable, entityCol, entityID, loser, false, true, false, score); err != nil {
				return false, err
			}
		} else if tours != nil {
			if _, err := tours.applyArenaEntryScoresTx(ctx, tx, entryTable, entityCol, entityID, winner, true, false, false, score); err != nil {
				return false, err
			}
			if _, err := tours.applyArenaEntryScoresTx(ctx, tx, entryTable, entityCol, entityID, loser, false, true, false, score); err != nil {
				return false, err
			}
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return false, err
	}
	return true, nil
}
