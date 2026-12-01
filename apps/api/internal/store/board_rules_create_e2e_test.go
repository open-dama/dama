package store

import (
	"context"
	"encoding/json"
	"os"
	"testing"
	"time"

	"dama/apps/api/internal/db"
	"dama/apps/api/internal/game/engine"
)

// Integration: flip platform board_rules to 8×8, create an engine state via the
// same gate used by game-start handlers, then restore. Skips without DATABASE_URL.
func TestBoardRulesCreatePath8x8E2E(t *testing.T) {
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		raw, err := os.ReadFile("../../../.env")
		if err != nil {
			raw, err = os.ReadFile("../../../../.env")
		}
		if err == nil {
			for _, line := range splitLines(string(raw)) {
				if len(line) > 13 && line[:13] == "DATABASE_URL=" {
					url = line[13:]
					break
				}
			}
		}
	}
	if url == "" {
		t.Skip("DATABASE_URL not set")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	handle, err := db.Connect(url)
	if err != nil {
		t.Skipf("db connect: %v", err)
	}
	defer handle.Close()
	if !handle.Ready() {
		t.Fatal("db not ready")
	}

	var originalRaw []byte
	if err := handle.Pool.QueryRow(ctx, `SELECT value FROM platform_settings WHERE key = 'board_rules'`).Scan(&originalRaw); err != nil {
		t.Fatalf("read board_rules: %v", err)
	}
	var original BoardRulesConfig
	if err := json.Unmarshal(originalRaw, &original); err != nil {
		t.Fatalf("parse original: %v", err)
	}
	if err := ValidateBoardRulesConfig(original); err != nil {
		t.Fatalf("precondition: existing board_rules invalid (%v); refusing to mutate", err)
	}

	restore := func() {
		rctx, rcancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer rcancel()
		if _, err := handle.Pool.Exec(rctx, `
			UPDATE platform_settings SET value = $1::jsonb, updated_at = NOW() WHERE key = 'board_rules'
		`, string(originalRaw)); err != nil {
			t.Errorf("restore board_rules failed: %v", err)
			return
		}
		var got []byte
		if err := handle.Pool.QueryRow(rctx, `SELECT value FROM platform_settings WHERE key = 'board_rules'`).Scan(&got); err != nil {
			t.Errorf("verify restore read failed: %v", err)
			return
		}
		if string(got) != string(originalRaw) && !jsonEqual(got, originalRaw) {
			t.Errorf("restore mismatch got=%s want=%s", string(got), string(originalRaw))
		}
	}
	defer restore()

	eight := BoardRulesConfig{
		Size:          8,
		SetupRows:     3,
		PiecesPerSide: 12,
		Variant:       original.Variant,
	}
	if eight.Variant == "" {
		eight.Variant = "fmjd_international"
	}
	if err := ValidateBoardRulesConfig(eight); err != nil {
		t.Fatalf("validate 8x8: %v", err)
	}
	payload, _ := json.Marshal(map[string]any{
		"size":            eight.Size,
		"setup_rows":      eight.SetupRows,
		"pieces_per_side": eight.PiecesPerSide,
		"variant":         eight.Variant,
	})
	if _, err := handle.Pool.Exec(ctx, `
		UPDATE platform_settings SET value = $1::jsonb, updated_at = NOW() WHERE key = 'board_rules'
	`, string(payload)); err != nil {
		t.Fatalf("write 8x8: %v", err)
	}

	settings := NewSettingsStore(handle)
	if err := settings.ReloadBoardRules(ctx); err != nil {
		t.Fatalf("reload: %v", err)
	}
	rules := settings.BoardRules()
	if rules.Source != "database" || !engine.AllowedBoardSize(rules.Size) || rules.SetupRows <= 0 || rules.Variant == "" {
		t.Fatalf("gate failed: %+v", rules)
	}
	if rules.Size != 8 || rules.PiecesPerSide != 12 || rules.SetupRows != 3 {
		t.Fatalf("loaded rules mismatch: %+v", rules)
	}

	state, err := engine.InitialStateSized("ai", 2, rules.Size, rules.SetupRows, rules.Variant)
	if err != nil {
		t.Fatalf("InitialStateSized: %v", err)
	}
	if state.Size != 8 || len(state.Board) != 8 {
		t.Fatalf("state size=%d board=%d", state.Size, len(state.Board))
	}
	if engine.CountPieces(&state.Board, engine.PlayerOne) != 12 {
		t.Fatalf("want 12 pieces per side")
	}
}

func jsonEqual(a, b []byte) bool {
	var xa, xb any
	if err := json.Unmarshal(a, &xa); err != nil {
		return false
	}
	if err := json.Unmarshal(b, &xb); err != nil {
		return false
	}
	aa, _ := json.Marshal(xa)
	bb, _ := json.Marshal(xb)
	return string(aa) == string(bb)
}

func splitLines(s string) []string {
	var out []string
	start := 0
	for i := 0; i < len(s); i++ {
		if s[i] == '\n' {
			line := s[start:i]
			if len(line) > 0 && line[len(line)-1] == '\r' {
				line = line[:len(line)-1]
			}
			out = append(out, line)
			start = i + 1
		}
	}
	if start < len(s) {
		out = append(out, s[start:])
	}
	return out
}
