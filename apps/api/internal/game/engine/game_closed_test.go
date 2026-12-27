package engine

import "testing"

func TestGameClosedAbortHasNoWinner(t *testing.T) {
	st, err := InitialState("pvp", 2, 4, "fmjd_international")
	if err != nil {
		t.Fatalf("InitialState: %v", err)
	}
	if GameClosed(st) {
		t.Fatal("fresh board must stay open")
	}
	st.Aborted = true
	st.EndReason = "abort"
	if !GameClosed(st) {
		t.Fatal("abort must close the board")
	}
	if GameOutcome(st) != nil {
		t.Fatal("abort must not produce a seat winner or a draw")
	}
	st.Aborted = false
	if !GameClosed(st) {
		t.Fatal("stored abort end_reason must close the board after reload")
	}
	if GameOutcome(st) != nil {
		t.Fatal("stored abort end_reason must not invent a winner")
	}
}
