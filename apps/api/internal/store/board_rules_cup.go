package store

import (
	"errors"
	"fmt"

	"dama/apps/api/internal/game/engine"
)

// AllowedCupBoardSizes is the FMJD allowlist used by create forms and cup boards.
func AllowedCupBoardSizes() []int {
	return []int{8, 10}
}

// CanonicalBoardSetup returns the FMJD setup for an allowlisted size:
// setup_rows = size/2 - 1, pieces_per_side = setup_rows * (size/2).
func CanonicalBoardSetup(size int) (setupRows, piecesPerSide int, ok bool) {
	if !engine.AllowedBoardSize(size) {
		return 0, 0, false
	}
	setupRows = size/2 - 1
	piecesPerSide = setupRows * (size / 2)
	return setupRows, piecesPerSide, true
}

// BoardRulesForCupSize keeps variant from the app-wide FMJD rules.
// When the cup size matches the global size, the live global setup is used.
// When the cup size differs, setup is derived for that size only.
func BoardRulesForCupSize(global BoardRulesConfig, cupSize int) (BoardRulesConfig, error) {
	if global.Source != "database" || !engine.AllowedBoardSize(global.Size) || global.SetupRows <= 0 || global.Variant == "" {
		return BoardRulesConfig{}, errors.New("board rules unavailable")
	}
	size := cupSize
	if size == 0 {
		size = global.Size
	}
	if !engine.AllowedBoardSize(size) {
		return BoardRulesConfig{}, fmt.Errorf("board size must be 8 or 10 (got %d)", size)
	}
	out := global
	out.Size = size
	if size != global.Size {
		setup, pieces, ok := CanonicalBoardSetup(size)
		if !ok {
			return BoardRulesConfig{}, fmt.Errorf("board size must be 8 or 10 (got %d)", size)
		}
		out.SetupRows = setup
		out.PiecesPerSide = pieces
	}
	if err := ValidateBoardRulesConfig(out); err != nil {
		return BoardRulesConfig{}, err
	}
	return out, nil
}

// ResolveCreateBoardSize uses the requested cup size, or the current global FMJD size when omitted.
func ResolveCreateBoardSize(global BoardRulesConfig, requested *int) (int, error) {
	if global.Source != "database" || !engine.AllowedBoardSize(global.Size) {
		return 0, errors.New("board rules unavailable")
	}
	if requested == nil {
		return global.Size, nil
	}
	if !engine.AllowedBoardSize(*requested) {
		return 0, fmt.Errorf("board size must be 8 or 10 (got %d)", *requested)
	}
	return *requested, nil
}

// BoardSizeOption is one selectable cup board derived from live FMJD rules.
type BoardSizeOption struct {
	Size          int `json:"size"`
	SetupRows     int `json:"setup_rows"`
	PiecesPerSide int `json:"pieces_per_side"`
}

// BoardSizeOptions lists allowlisted sizes. The current global size keeps live setup.
func BoardSizeOptions(global BoardRulesConfig) []BoardSizeOption {
	out := make([]BoardSizeOption, 0, 2)
	for _, size := range AllowedCupBoardSizes() {
		rules, err := BoardRulesForCupSize(global, size)
		if err != nil {
			continue
		}
		out = append(out, BoardSizeOption{
			Size:          rules.Size,
			SetupRows:     rules.SetupRows,
			PiecesPerSide: rules.PiecesPerSide,
		})
	}
	return out
}
