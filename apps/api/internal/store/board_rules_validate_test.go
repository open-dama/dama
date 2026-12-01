package store

import "testing"

func TestValidateBoardRulesConfigAllowlist(t *testing.T) {
	t.Parallel()
	ok10 := BoardRulesConfig{
		Size:          10,
		PiecesPerSide: 20,
		SetupRows:     4,
		Variant:       "fmjd_international",
	}
	if err := ValidateBoardRulesConfig(ok10); err != nil {
		t.Fatalf("valid 10x10 rules rejected: %v", err)
	}

	ok8 := BoardRulesConfig{
		Size:          8,
		PiecesPerSide: 12,
		SetupRows:     3,
		Variant:       "fmjd_international",
	}
	if err := ValidateBoardRulesConfig(ok8); err != nil {
		t.Fatalf("valid 8x8 rules rejected: %v", err)
	}

	badSize := ok10
	badSize.Size = 12
	badSize.PiecesPerSide = 30
	badSize.SetupRows = 5
	if err := ValidateBoardRulesConfig(badSize); err == nil {
		t.Fatal("expected size=12 rules to be rejected")
	}

	badPieces := ok10
	badPieces.PiecesPerSide = 12
	if err := ValidateBoardRulesConfig(badPieces); err == nil {
		t.Fatal("expected mismatched pieces_per_side to be rejected")
	}

	badRows := ok10
	badRows.SetupRows = 5
	badRows.PiecesPerSide = 25
	if err := ValidateBoardRulesConfig(badRows); err == nil {
		t.Fatal("expected setup_rows=5 to be rejected")
	}

	noVariant := ok10
	noVariant.Variant = "  "
	if err := ValidateBoardRulesConfig(noVariant); err == nil {
		t.Fatal("expected empty variant to be rejected")
	}
}
