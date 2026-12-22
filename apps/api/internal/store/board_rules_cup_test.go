package store

import "testing"

func TestBoardRulesForCupSizeKeepsGlobalSetupWhenSizeMatches(t *testing.T) {
	global := BoardRulesConfig{Size: 10, SetupRows: 4, PiecesPerSide: 20, Variant: "fmjd_international", Source: "database"}
	got, err := BoardRulesForCupSize(global, 10)
	if err != nil {
		t.Fatalf("same size: %v", err)
	}
	if got.Size != 10 || got.SetupRows != 4 || got.PiecesPerSide != 20 {
		t.Fatalf("got %+v", got)
	}
}

func TestBoardRulesForCupSizeDerivesSetupWhenSizeDiffers(t *testing.T) {
	global := BoardRulesConfig{Size: 10, SetupRows: 4, PiecesPerSide: 20, Variant: "fmjd_international", Source: "database"}
	got, err := BoardRulesForCupSize(global, 8)
	if err != nil {
		t.Fatalf("other size: %v", err)
	}
	if got.Size != 8 || got.SetupRows != 3 || got.PiecesPerSide != 12 || got.Variant != global.Variant {
		t.Fatalf("got %+v", got)
	}
}

func TestResolveCreateBoardSizeDefaultsToGlobal(t *testing.T) {
	global := BoardRulesConfig{Size: 8, SetupRows: 3, PiecesPerSide: 12, Variant: "fmjd_international", Source: "database"}
	got, err := ResolveCreateBoardSize(global, nil)
	if err != nil {
		t.Fatalf("default: %v", err)
	}
	if got != 8 {
		t.Fatalf("got %d", got)
	}
	bad := 9
	if _, err := ResolveCreateBoardSize(global, &bad); err == nil {
		t.Fatal("expected invalid size error")
	}
}
