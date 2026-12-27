package store

import (
	"context"
	"strings"

	"dama/apps/api/internal/db"
)

// StopEndReasonResign is the board end_reason written when a seat uses Stop after play started.
const StopEndReasonResign = "resign"

// StopEndReasonAbort is the board end_reason written when a seat stops before any move.
const StopEndReasonAbort = "abort"

// StopResign reports a player Stop / resign finish.
func StopResign(endReason string) bool {
	return strings.TrimSpace(endReason) == StopEndReasonResign
}

// StopAbort reports an unplayed Stop. That finish is an abort, not a result.
func StopAbort(endReason string) bool {
	return strings.TrimSpace(endReason) == StopEndReasonAbort
}

// UnplayedStop reports Stop before any legal move. That finish is an abort, not a result.
func UnplayedStop(endReason string, moveCount int) bool {
	if StopAbort(endReason) {
		return true
	}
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
		SELECT game_id::text, COALESCE(end_reason, ''), COALESCE(is_draw, false)
		FROM match_history
		WHERE game_id = ANY($1::uuid[])`, ids)
	if err != nil {
		return err
	}
	defer rows.Close()
	type historyMark struct {
		reason string
		draw   bool
	}
	marks := map[string]historyMark{}
	for rows.Next() {
		var id, reason string
		var draw bool
		if err := rows.Scan(&id, &reason, &draw); err != nil {
			return err
		}
		marks[id] = historyMark{reason: strings.TrimSpace(reason), draw: draw}
	}
	if err := rows.Err(); err != nil {
		return err
	}
	for i := range matches {
		if matches[i].GameID == nil {
			continue
		}
		if mark, ok := marks[strings.TrimSpace(*matches[i].GameID)]; ok {
			matches[i].EndReason = mark.reason
			matches[i].IsDraw = mark.draw
		}
	}
	return nil
}

// HideStopPairingWinners clears a stored Stop winner from a bracket response.
// Official forfeit keeps its winner. The database row is left unchanged.
func HideStopPairingWinners(matches []HostedBracketMatch) {
	for i := range matches {
		if !StopResign(matches[i].EndReason) && !StopAbort(matches[i].EndReason) {
			continue
		}
		matches[i].WinnerID = nil
		matches[i].WinnerUsername = ""
	}
}
