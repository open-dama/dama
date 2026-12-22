package store

import "testing"

func TestUnplayedStopAndStandingsSkipResign(t *testing.T) {
	if !UnplayedStop("resign", 0) {
		t.Fatal("stop with no moves must be an abort")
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
}
