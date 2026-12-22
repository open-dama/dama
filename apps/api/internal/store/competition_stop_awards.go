package store

import (
	"context"
	"strings"

	"dama/apps/api/internal/db"
)

// StopEndReasonResign is the board end_reason written when a seat uses Stop.
const StopEndReasonResign = "resign"

// StopResign reports a player Stop / resign finish.
func StopResign(endReason string) bool {
	return strings.TrimSpace(endReason) == StopEndReasonResign
}

// UnplayedStop reports Stop before any legal move. That finish is an abort, not a result.
func UnplayedStop(endReason string, moveCount int) bool {
	return StopResign(endReason) && moveCount <= 0
}

// annotateResignEndReasons marks bracket rows whose recorded board finish was Stop.
// Standings and cup ranking then skip those rows so a Stop cannot mint points.
func annotateResignEndReasons(ctx context.Context, h *db.Handle, matches []HostedBracketMatch) error {
	if h == nil || !h.Ready() || len(matches) == 0 {
		return nil
	}
	ids := make([]string, 0, len(matches))
	seen := map[string]struct{}{}
	for _, m := range matches {
		if m.GameID == nil {
			continue
		}
		id := strings.TrimSpace(*m.GameID)
		if id == "" {
			continue
		}
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		ids = append(ids, id)
	}
	if len(ids) == 0 {
		return nil
	}
	rows, err := h.Pool.Query(ctx, `
		SELECT game_id::text
		FROM match_history
		WHERE end_reason = $1
		  AND game_id = ANY($2::uuid[])`, StopEndReasonResign, ids)
	if err != nil {
		return err
	}
	defer rows.Close()
	stopped := map[string]struct{}{}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return err
		}
		stopped[id] = struct{}{}
	}
	if err := rows.Err(); err != nil {
		return err
	}
	for i := range matches {
		if matches[i].GameID == nil {
			continue
		}
		if _, ok := stopped[strings.TrimSpace(*matches[i].GameID)]; ok {
			matches[i].EndReason = StopEndReasonResign
		}
	}
	return nil
}
