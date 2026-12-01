package engine

import "testing"

func TestInitialStateSized8x8(t *testing.T) {
	t.Parallel()
	st, err := InitialStateSized("pvp", 0, 8, 3, "fmjd_international")
	if err != nil {
		t.Fatalf("InitialStateSized 8x8: %v", err)
	}
	if st.Size != 8 {
		t.Fatalf("size=%d want 8", st.Size)
	}
	if len(st.Board) != 8 || len(st.Board[0]) != 8 {
		t.Fatalf("board dims %dx%d want 8x8", len(st.Board), len(st.Board[0]))
	}
	p1 := CountPieces(&st.Board, PlayerOne)
	p2 := CountPieces(&st.Board, PlayerTwo)
	if p1 != 12 || p2 != 12 {
		t.Fatalf("piece counts p1=%d p2=%d want 12/12", p1, p2)
	}
	moves := LegalMoves(st)
	if len(moves) == 0 {
		t.Fatal("expected opening legal moves on 8x8")
	}
}

func TestInitialStateSizedRejectsOddSize(t *testing.T) {
	t.Parallel()
	if _, err := InitialStateSized("pvp", 0, 9, 3, "fmjd_international"); err == nil {
		t.Fatal("expected size 9 to be rejected")
	}
}
