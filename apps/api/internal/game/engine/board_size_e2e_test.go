package engine

import (
	"fmt"
	"testing"
)

// End-to-end engine contract: allowlisted sizes produce playable opening states
// with exact piece counts from setup_rows*(size/2). No silent remap.
func TestBoardSizeAllowlistE2E(t *testing.T) {
	t.Parallel()
	cases := []struct {
		size, setup, pieces int
	}{
		{8, 3, 12},
		{10, 4, 20},
	}
	for _, tc := range cases {
		tc := tc
		t.Run(fmt.Sprintf("%dx%d", tc.size, tc.size), func(t *testing.T) {
			t.Parallel()
			st, err := InitialStateSized("ai", 2, tc.size, tc.setup, "fmjd_international")
			if err != nil {
				t.Fatalf("create: %v", err)
			}
			if st.Size != tc.size {
				t.Fatalf("state.size=%d want %d", st.Size, tc.size)
			}
			if len(st.Board) != tc.size {
				t.Fatalf("board len=%d want %d", len(st.Board), tc.size)
			}
			p1 := CountPieces(&st.Board, PlayerOne)
			p2 := CountPieces(&st.Board, PlayerTwo)
			if p1 != tc.pieces || p2 != tc.pieces {
				t.Fatalf("pieces p1=%d p2=%d want %d each", p1, p2, tc.pieces)
			}
			moves := LegalMoves(st)
			if len(moves) == 0 {
				t.Fatal("expected opening moves")
			}
			next, err := ApplyMove(st, moves[0])
			if err != nil {
				t.Fatalf("ApplyMove: %v", err)
			}
			if next.Size != tc.size {
				t.Fatalf("after move size=%d want %d", next.Size, tc.size)
			}
		})
	}
}
