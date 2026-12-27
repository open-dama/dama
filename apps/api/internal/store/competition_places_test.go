package store

import "testing"

func TestAssignCompetitionPlacesKeepsTiesAndBlankZeroScores(t *testing.T) {
	zero := []HostedStandingRow{
		{UserID: "a", Points: 0, Wins: 0},
		{UserID: "b", Points: 0, Wins: 0},
	}
	assignCompetitionPlaces(zero)
	if zero[0].Placement != nil || zero[1].Placement != nil {
		t.Fatalf("zero scores must stay unplaced: %+v", zero)
	}
	if uniquePlaceOneWinner(zero) != "" {
		t.Fatal("zero scores must not crown a winner")
	}

	tied := []HostedStandingRow{
		{UserID: "a", Points: 2, Wins: 2, Played: 2},
		{UserID: "b", Points: 2, Wins: 2, Played: 2},
		{UserID: "c", Points: 1, Wins: 1, Played: 2},
	}
	assignCompetitionPlaces(tied)
	if tied[0].Placement == nil || *tied[0].Placement != 1 {
		t.Fatalf("first tied seat place: %+v", tied[0].Placement)
	}
	if tied[1].Placement == nil || *tied[1].Placement != 1 {
		t.Fatalf("second tied seat place: %+v", tied[1].Placement)
	}
	if tied[2].Placement == nil || *tied[2].Placement != 3 {
		t.Fatalf("next place after a tie: %+v", tied[2].Placement)
	}
	if uniquePlaceOneWinner(tied) != "" {
		t.Fatal("tied place 1 must not crown a winner")
	}
}

func TestAssignArenaCompetitionPlacesIgnoresUserIDTie(t *testing.T) {
	rows := []ArenaStandingRow{
		{UserID: "a", Points: 0},
		{UserID: "b", Points: 0},
	}
	assignArenaCompetitionPlaces(rows)
	if rows[0].Placement != nil || rows[1].Placement != nil {
		t.Fatalf("unplayed arena must stay unplaced: %+v", rows)
	}

	played := []ArenaStandingRow{
		{UserID: "z", Points: 4, BestStreak: 2, Wins: 2, Losses: 0},
		{UserID: "a", Points: 4, BestStreak: 2, Wins: 2, Losses: 0},
		{UserID: "m", Points: 2, BestStreak: 1, Wins: 1, Losses: 1},
	}
	assignArenaCompetitionPlaces(played)
	if played[0].Placement == nil || *played[0].Placement != 1 || played[1].Placement == nil || *played[1].Placement != 1 {
		t.Fatalf("equal arena scores must share place 1: %+v", played)
	}
	if played[2].Placement == nil || *played[2].Placement != 3 {
		t.Fatalf("next arena place: %+v", played[2].Placement)
	}

	mixed := []ArenaStandingRow{
		{UserID: "a", Points: 2, Wins: 1},
		{UserID: "b", Points: 0, Losses: 1},
		{UserID: "c"},
	}
	assignArenaCompetitionPlaces(mixed)
	if mixed[2].Placement != nil {
		t.Fatalf("unplayed arena seat must stay blank after others scored: %+v", mixed[2])
	}
}

func TestGroupCutoffTiedDoesNotUseUserID(t *testing.T) {
	rows := []HostedStandingRow{
		{UserID: "a", Points: 2, Wins: 2, Played: 2},
		{UserID: "b", Points: 1, Wins: 1, Played: 2},
		{UserID: "c", Points: 1, Wins: 1, Played: 2},
	}
	assignCompetitionPlaces(rows)
	if !groupCutoffTied(rows, 2) {
		t.Fatal("cutoff tie must stay tied")
	}
	if groupCutoffTied(rows, 1) {
		t.Fatal("unique leader is not a cutoff tie")
	}
}
