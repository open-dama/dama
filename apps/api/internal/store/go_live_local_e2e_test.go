//go:build local_e2e

package store_test

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"os"
	"strings"
	"testing"
	"time"

	"dama/apps/api/internal/db"
	"dama/apps/api/internal/store"
)

// Local-only Go Live store E2E against dama_postgres (port 5434).
// Run: set DAMA_DATABASE_URL then go test -tags=local_e2e -count=1 ./internal/store/ -run TestGoLiveLocalE2E
func TestGoLiveLocalE2E(t *testing.T) {
	dsn := strings.TrimSpace(os.Getenv("DAMA_DATABASE_URL"))
	if dsn == "" {
		dsn = strings.TrimSpace(os.Getenv("DATABASE_URL"))
	}
	if dsn == "" {
		t.Fatal("DAMA_DATABASE_URL required for local e2e")
	}
	if strings.Contains(strings.ToLower(dsn), "supabase") ||
		strings.Contains(strings.ToLower(dsn), "amazonaws") ||
		strings.Contains(strings.ToLower(dsn), "neon") {
		t.Fatal("refusing: URL looks remote; local e2e only")
	}

	ctx := context.Background()
	handle, err := db.Connect(dsn)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	// Close after t.Cleanup so temp rows can still be deleted.
	t.Cleanup(func() { handle.Close() })

	gl := store.NewGoLiveStore(handle)
	if !gl.Ready() {
		t.Fatal("go live store not ready")
	}

	settings := store.NewSettingsStore(handle)
	if err := settings.Reload(ctx); err != nil {
		t.Logf("settings reload warn: %v", err)
	}
	cfg, err := settings.GoLiveSettings(ctx)
	if err != nil {
		t.Fatalf("go_live_settings: %v", err)
	}
	if cfg.Source != "database" || cfg.DefaultExpiryHours < 1 || !strings.Contains(cfg.BoardPathTemplate, "{token}") {
		t.Fatalf("settings incomplete: %+v", cfg)
	}
	t.Logf("PASS settings default_expiry_hours=%d board_tpl=%s", cfg.DefaultExpiryHours, cfg.BoardPathTemplate)

	flags := store.NewFlagStore(handle)
	flags.AttachSettings(settings)
	_ = settings.ReloadFeatureFlagCatalog(ctx)
	f := flags.Get(ctx)
	if !f.GoLiveEnabled {
		t.Fatalf("expected go_live_enabled default ON, got OFF")
	}
	t.Log("PASS flag default ON")

	var verifiedID, unverifiedID string
	err = handle.Pool.QueryRow(ctx, `
		SELECT id::text FROM users WHERE phone_kyc_verified_at IS NOT NULL OR document_kyc_verified_at IS NOT NULL
		ORDER BY created_at LIMIT 1
	`).Scan(&verifiedID)
	if err != nil {
		t.Fatalf("need verified user: %v", err)
	}
	err = handle.Pool.QueryRow(ctx, `
		SELECT id::text FROM users
		WHERE phone_kyc_verified_at IS NULL AND document_kyc_verified_at IS NULL
		ORDER BY created_at LIMIT 1
	`).Scan(&unverifiedID)
	if err != nil {
		t.Fatalf("need unverified user: %v", err)
	}
	t.Logf("PASS verified=%s unverified=%s", verifiedID[:8], unverifiedID[:8])

	// Minimal cup owned by verified host (cleanup marker in title).
	var eventID string
	err = handle.Pool.QueryRow(ctx, `
		INSERT INTO hosted_events (
			organizer_id, title, format_id, size_id, max_players,
			host_fee_amount, host_fee_currency, entry_fee_amount, entry_fee_currency,
			is_free_entry, join_code, status, meta
		) VALUES (
			$1::uuid, 'E2E_GO_LIVE_TEMP_DELETE_ME', 'knockout', '8', 8,
			1.00, 'ETB', 0, 'ETB',
			TRUE, 'E2EGLV01', 'open', '{"e2e_go_live": true}'::jsonb
		)
		RETURNING id::text
	`, verifiedID).Scan(&eventID)
	if err != nil {
		t.Fatalf("insert event: %v", err)
	}
	t.Cleanup(func() {
		_, _ = handle.Pool.Exec(context.Background(), `
			DELETE FROM go_live_sessions WHERE event_id = $1::uuid
		`, eventID)
		_, _ = handle.Pool.Exec(context.Background(), `
			DELETE FROM hosted_events WHERE id = $1::uuid AND title = 'E2E_GO_LIVE_TEMP_DELETE_ME'
		`, eventID)
	})

	expires := time.Now().UTC().Add(time.Duration(cfg.DefaultExpiryHours) * time.Hour)
	sess, err := gl.CreateSession(ctx, eventID, verifiedID, nil, expires)
	if err != nil {
		t.Fatalf("create session: %v", err)
	}
	if sess.BoardToken == "" || sess.OverlayToken == "" || !strings.HasPrefix(sess.BoardToken, "glb_") || !strings.HasPrefix(sess.OverlayToken, "glo_") {
		t.Fatalf("bad tokens board=%q overlay=%q", sess.BoardToken, sess.OverlayToken)
	}
	if !sess.Active(time.Now().UTC()) {
		t.Fatal("session should be active")
	}
	t.Log("PASS create session tokens")

	boardSess, boardKind, err := gl.ResolveToken(ctx, sess.BoardToken)
	if err != nil || boardKind != store.GoLiveKindBoard || boardSess.ID != sess.ID {
		t.Fatalf("resolve board: err=%v kind=%s", err, boardKind)
	}
	overlaySess, overlayKind, err := gl.ResolveToken(ctx, sess.OverlayToken)
	if err != nil || overlayKind != store.GoLiveKindOverlay || overlaySess.ID != sess.ID {
		t.Fatalf("resolve overlay: err=%v kind=%s", err, overlayKind)
	}
	t.Log("PASS resolve board+overlay tokens")

	_, _, err = gl.ResolveToken(ctx, "glb_deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef")
	if err == nil {
		t.Fatal("expected invalid token error")
	}
	t.Log("PASS invalid token rejected")

	pinGame := "e2e-fake-game-id"
	pinned, err := gl.PinGame(ctx, eventID, &pinGame)
	if err != nil || pinned.GameID == nil || *pinned.GameID != pinGame {
		t.Fatalf("pin: err=%v game=%v", err, pinned)
	}
	cleared, err := gl.PinGame(ctx, eventID, nil)
	if err != nil || cleared.GameID != nil {
		t.Fatalf("unpin: err=%v game=%v", err, cleared.GameID)
	}
	t.Log("PASS pin/unpin")

	// Rotate: create again should revoke prior active.
	sess2, err := gl.CreateSession(ctx, eventID, verifiedID, nil, expires)
	if err != nil {
		t.Fatalf("rotate: %v", err)
	}
	old, _, err := gl.ResolveToken(ctx, sess.BoardToken)
	if err != nil {
		t.Fatalf("old token still resolvable by hash but should be revoked: %v", err)
	}
	if old.RevokedAt == nil {
		t.Fatal("prior session should be revoked after rotate")
	}
	if !sess2.Active(time.Now().UTC()) {
		t.Fatal("new session should be active")
	}
	t.Log("PASS rotate revokes prior")

	ok, err := gl.RevokeActive(ctx, eventID)
	if err != nil || !ok {
		t.Fatalf("revoke: ok=%v err=%v", ok, err)
	}
	active, err := gl.GetActiveByEvent(ctx, eventID)
	if err == nil && active != nil && active.RevokedAt == nil {
		t.Fatal("expected no active session after revoke")
	}
	t.Log("PASS revoke")

	// Hash columns present (lookup path).
	sum := sha256.Sum256([]byte(sess2.BoardToken))
	var hashCount int
	_ = handle.Pool.QueryRow(ctx, `
		SELECT count(*) FROM go_live_sessions WHERE board_token_hash = $1
	`, hex.EncodeToString(sum[:])).Scan(&hashCount)
	if hashCount < 1 {
		t.Fatal("board_token_hash missing")
	}
	t.Log("PASS token hash stored")

	// Schema: no youtube stream key column.
	var ytCols int
	_ = handle.Pool.QueryRow(ctx, `
		SELECT count(*) FROM information_schema.columns
		WHERE table_name = 'go_live_sessions'
		  AND column_name ILIKE '%youtube%' OR (table_name = 'go_live_sessions' AND column_name ILIKE '%stream_key%')
	`).Scan(&ytCols)
	// Fix operator precedence: only go_live_sessions
	_ = handle.Pool.QueryRow(ctx, `
		SELECT count(*) FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'go_live_sessions'
		  AND (column_name ILIKE '%youtube%' OR column_name ILIKE '%stream_key%')
	`).Scan(&ytCols)
	if ytCols != 0 {
		t.Fatalf("unexpected youtube/stream_key columns: %d", ytCols)
	}
	t.Log("PASS no YouTube stream key columns")

	// Chrome checklist strings present (soft-fill).
	var step1 string
	err = handle.Pool.QueryRow(ctx, `
		SELECT value->>'go_live_youtube_step_1' FROM platform_settings WHERE key = 'events_organizer_chrome'
	`).Scan(&step1)
	if err != nil || strings.TrimSpace(step1) == "" {
		t.Fatalf("youtube checklist chrome missing: %v", err)
	}
	if strings.Contains(step1, "-") || strings.Contains(step1, "–") {
		t.Fatal("em dash in chrome")
	}
	t.Log("PASS youtube checklist chrome (OBS only, no key storage)")

	_ = unverifiedID // gate is enforced in REST handlers; store is organizer-scoped
	t.Log("PASS go live local store e2e complete")
}
