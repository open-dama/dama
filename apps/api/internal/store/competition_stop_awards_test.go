package store

import (
	"testing"
	"time"
)

func TestUnplayedStopAndStandingsSkipResign(t *testing.T) {
	if !UnplayedStop("resign", 0) {
		t.Fatal("stop with no moves must be an abort")
	}
	if !UnplayedStop("abort", 0) || !StopAbort("abort") {
		t.Fatal("abort end reason must count as an unplayed stop")
	}
	if UnplayedStop("resign", 1) {
		t.Fatal("stop after a move is a resign, not an unplayed abort")
	}
	if UnplayedStop("clock_flag", 0) {
		t.Fatal("clock flag is not a stop abort")
	}
	if !StopResign("resign") || StopResign("") {
		t.Fatal("resign detection")
	}

	a, b := "a", "b"
	winner := a
	rows := computeStandingsFromMatches([]HostedBracketMatch{
		{PlayerAID: &a, PlayerBID: &b, WinnerID: &winner, EndReason: StopEndReasonResign},
		{PlayerAID: &a, PlayerBID: &b, WinnerID: &winner},
	}, map[string]string{a: "A", b: "B"}, 1, 0)
	points := map[string]int{}
	for _, row := range rows {
		points[row.UserID] = row.Points
	}
	if points[a] != 1 || points[b] != 0 {
		t.Fatalf("resign must not add standings points, played win must: %+v", rows)
	}

	now := time.Now().UTC()
	finished := computeStandingsFromMatches([]HostedBracketMatch{
		{PlayerAID: &a, PlayerBID: &b, FinishedAt: &now},
	}, map[string]string{a: "A", b: "B"}, 1, 1)
	if len(finished) != 2 {
		t.Fatalf("no-winner pairing must keep both seats without scoring a draw: %+v", finished)
	}
	for _, row := range finished {
		if row.Points != 0 || row.Played != 0 || row.Placement != nil {
			t.Fatalf("no-winner pairing must not mint points or a place: %+v", row)
		}
	}

	drawn := computeStandingsFromMatches([]HostedBracketMatch{
		{PlayerAID: &a, PlayerBID: &b, FinishedAt: &now, IsDraw: true},
	}, map[string]string{a: "A", b: "B"}, 1, 1)
	drawPoints := map[string]int{}
	for _, row := range drawn {
		drawPoints[row.UserID] = row.Points
	}
	if drawPoints[a] != 1 || drawPoints[b] != 1 {
		t.Fatalf("a recorded draw must still score draw points: %+v", drawn)
	}
}
