//go:build local_e2e

package rest_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"dama/apps/api/internal/db"
	"dama/apps/api/internal/gamestore"
	"dama/apps/api/internal/rest"
	"dama/apps/api/internal/store"

	"github.com/go-chi/chi/v5"
)

// Local-only PublicGoLiveSnapshot E2E against dama_postgres (port 5434).
// Run from apps/api:
//
//	set DAMA_DATABASE_URL=... & set DAMA_SKIP_MIGRATE=1
//	go test -tags=local_e2e -count=1 ./internal/rest/ -run TestGoLiveSnapshotLocalE2E
func TestGoLiveSnapshotLocalE2E(t *testing.T) {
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
	t.Cleanup(func() { handle.Close() })

	settings := store.NewSettingsStore(handle)
	_ = settings.Reload(ctx)
	flags := store.NewFlagStore(handle)
	flags.AttachSettings(settings)
	_ = settings.ReloadFeatureFlagCatalog(ctx)
	if !flags.Get(ctx).GoLiveEnabled {
		t.Fatal("go_live_enabled must be ON")
	}

	gl := store.NewGoLiveStore(handle)
	events := store.NewHostedEventStore(handle)
	users := store.NewUserStore(handle)
	chat := store.NewGameChatStore(handle)
	votes := store.NewVoteStore(handle)
	gameStore := gamestore.New(nil)

	api := &rest.HostedEventsAPI{
		Events:   events,
		Settings: settings,
		Flags:    flags,
		Users:    users,
		Games:    gameStore,
		GoLive:   gl,
		Chat:     chat,
		Votes:    votes,
	}

	var verifiedID string
	if err := handle.Pool.QueryRow(ctx, `
		SELECT id::text FROM users WHERE phone_kyc_verified_at IS NOT NULL OR document_kyc_verified_at IS NOT NULL
		ORDER BY created_at LIMIT 1
	`).Scan(&verifiedID); err != nil {
		t.Fatalf("need verified user: %v", err)
	}

	var eventID string
	if err := handle.Pool.QueryRow(ctx, `
		INSERT INTO hosted_events (
			organizer_id, title, format_id, size_id, max_players,
			host_fee_amount, host_fee_currency, entry_fee_amount, entry_fee_currency,
			is_free_entry, join_code, status, meta, board_size
		) VALUES (
			$1::uuid, 'E2E_GO_LIVE_SNAP_TEMP_DELETE_ME', 'knockout', '8', 8,
			1.00, 'ETB', 0, 'ETB',
			TRUE, 'E2ESNP01', 'open', '{"e2e_go_live_snap": true}'::jsonb,
			COALESCE((SELECT (value->>'size')::int FROM platform_settings WHERE key = 'board_rules'), 10)
		)
		RETURNING id::text
	`, verifiedID).Scan(&eventID); err != nil {
		t.Fatalf("insert event: %v", err)
	}
	t.Cleanup(func() {
		_, _ = handle.Pool.Exec(context.Background(), `DELETE FROM go_live_sessions WHERE event_id = $1::uuid`, eventID)
		_, _ = handle.Pool.Exec(context.Background(), `
			DELETE FROM hosted_events WHERE id = $1::uuid AND title = 'E2E_GO_LIVE_SNAP_TEMP_DELETE_ME'
		`, eventID)
	})

	cfg, err := settings.GoLiveSettings(ctx)
	if err != nil {
		t.Fatalf("settings: %v", err)
	}
	expires := time.Now().UTC().Add(time.Duration(cfg.DefaultExpiryHours) * time.Hour)
	sess, err := gl.CreateSession(ctx, eventID, verifiedID, nil, expires)
	if err != nil {
		t.Fatalf("create: %v", err)
	}

	router := chi.NewRouter()
	router.Get("/public/go-live/{token}", api.PublicGoLiveSnapshot)

	getSnap := func(token string) (int, map[string]any) {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet, "/public/go-live/"+token, nil)
		rr := httptest.NewRecorder()
		router.ServeHTTP(rr, req)
		var body map[string]any
		_ = json.Unmarshal(rr.Body.Bytes(), &body)
		return rr.Code, body
	}

	cases := []struct {
		tok  string
		kind string
	}{
		{sess.BoardToken, "board"},
		{sess.OverlayToken, "overlay"},
		{sess.ChatToken, "chat"},
		{sess.VoteToken, "vote"},
		{sess.TickerToken, "ticker"},
		{sess.IntermissionToken, "intermission"},
		{sess.DirectorToken, "director"},
	}
	for _, c := range cases {
		code, body := getSnap(c.tok)
		if code != http.StatusOK {
			t.Fatalf("%s snapshot status=%d body=%v", c.kind, code, body)
		}
		if body["kind"] != c.kind {
			t.Fatalf("%s kind=%v", c.kind, body["kind"])
		}
		if body["event_id"] != eventID {
			t.Fatalf("%s event_id=%v", c.kind, body["event_id"])
		}
		if _, ok := body["ticker_text"].(string); !ok || strings.TrimSpace(body["ticker_text"].(string)) == "" {
			t.Fatalf("%s missing ticker_text", c.kind)
		}
		if _, ok := body["intermission"].(map[string]any); !ok {
			t.Fatalf("%s missing intermission object", c.kind)
		}
		if c.kind == "chat" || c.kind == "director" {
			if _, ok := body["chat"].(map[string]any); !ok {
				t.Fatalf("%s missing chat slice", c.kind)
			}
		}
		if c.kind == "vote" || c.kind == "director" {
			if _, ok := body["votes"].(map[string]any); !ok {
				t.Fatalf("%s missing votes slice", c.kind)
			}
		}
		t.Logf("PASS snapshot kind=%s", c.kind)
	}

	code, body := getSnap("glb_deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef")
	if code != http.StatusNotFound {
		t.Fatalf("invalid token status=%d body=%v", code, body)
	}
	t.Log("PASS invalid token 404")

	_, _ = gl.RevokeActive(ctx, eventID)
	code, body = getSnap(sess.BoardToken)
	if code != http.StatusGone {
		t.Fatalf("revoked token status=%d body=%v", code, body)
	}
	t.Log("PASS revoked token 410")
}
