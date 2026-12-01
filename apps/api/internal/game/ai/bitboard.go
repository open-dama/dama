package ai

import (
	"math/bits"

	"dama/apps/api/internal/game/engine"
)

// Bitboards pack dark squares of an allowlisted board (8→32, 10→50) into uint64 lanes.
// Used by the VS-AI evaluator (material counts) alongside alpha-beta search.
type Bitboards struct {
	Men   uint64
	Kings uint64
}

func packPlayer(state *engine.State, player int) Bitboards {
	var bb Bitboards
	var bit uint
	size := state.Size
	if size <= 0 {
		size = len(state.Board)
	}
	for r := 0; r < size; r++ {
		for c := 0; c < size; c++ {
			if (r+c)%2 != 1 {
				continue
			}
			p := state.Board[r][c]
			if p != nil && p.P == player {
				mask := uint64(1) << bit
				if p.K {
					bb.Kings |= mask
				} else {
					bb.Men |= mask
				}
			}
			bit++
			if bit >= 64 {
				return bb
			}
		}
	}
	return bb
}

func materialFromBits(bb Bitboards) float64 {
	return float64(bits.OnesCount64(bb.Men))*manValue + float64(bits.OnesCount64(bb.Kings))*kingValue
}
