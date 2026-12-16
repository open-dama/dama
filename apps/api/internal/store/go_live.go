package store

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"

	"dama/apps/api/internal/db"
)

// GoLiveSettings is platform_settings.go_live_settings (fail closed when incomplete).
type GoLiveSettings struct {
	DefaultExpiryHours  int    `json:"default_expiry_hours"`
	MaxExpiryHours      int    `json:"max_expiry_hours"`
	BoardPathTemplate   string `json:"board_path_template"`
	OverlayPathTemplate string `json:"overlay_path_template"`
	PollIntervalMs      int    `json:"poll_interval_ms"`
	Source              string `json:"source,omitempty"`
}

// GoLiveSession is one organizer-generated OBS link pair for a hosted event.
type GoLiveSession struct {
	ID               string     `json:"id"`
	EventID          string     `json:"event_id"`
	CreatedBy        string     `json:"created_by"`
	BoardToken       string     `json:"board_token,omitempty"`
	OverlayToken     string     `json:"overlay_token,omitempty"`
	BoardTokenHash   string     `json:"-"`
	OverlayTokenHash string     `json:"-"`
	GameID           *string    `json:"game_id,omitempty"`
	ExpiresAt        time.Time  `json:"expires_at"`
	RevokedAt        *time.Time `json:"revoked_at,omitempty"`
	CreatedAt        time.Time  `json:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"`
}

// GoLiveKind is board or overlay (which Browser Source URL was opened).
type GoLiveKind string

const (
	GoLiveKindBoard   GoLiveKind = "board"
	GoLiveKindOverlay GoLiveKind = "overlay"
)

type GoLiveStore struct {
	db *db.Handle
}

func NewGoLiveStore(handle *db.Handle) *GoLiveStore {
	return &GoLiveStore{db: handle}
}

func (s *GoLiveStore) Ready() bool {
	return s != nil && s.db != nil && s.db.Ready()
}

func hashGoLiveToken(raw string) string {
	sum := sha256.Sum256([]byte(strings.TrimSpace(raw)))
	return hex.EncodeToString(sum[:])
}

func newGoLiveToken(prefix string) (string, error) {
	var b [24]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	return prefix + hex.EncodeToString(b[:]), nil
}

// CreateSession revokes any prior active session for the event, then inserts a new pair.
func (s *GoLiveStore) CreateSession(ctx context.Context, eventID, createdBy string, gameID *string, expiresAt time.Time) (*GoLiveSession, error) {
	if !s.Ready() {
		return nil, errors.New("go live store unavailable")
	}
	eventID = strings.TrimSpace(eventID)
	createdBy = strings.TrimSpace(createdBy)
	if eventID == "" || createdBy == "" {
		return nil, errors.New("event and creator required")
	}
	if expiresAt.Before(time.Now().UTC()) {
		return nil, errors.New("expiry must be in the future")
	}
	boardTok, err := newGoLiveToken("glb_")
	if err != nil {
		return nil, err
	}
	overlayTok, err := newGoLiveToken("glo_")
	if err != nil {
		return nil, err
	}
	boardHash := hashGoLiveToken(boardTok)
	overlayHash := hashGoLiveToken(overlayTok)

	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	_, err = tx.Exec(ctx, `
		UPDATE go_live_sessions
		SET revoked_at = COALESCE(revoked_at, NOW()), updated_at = NOW()
		WHERE event_id = $1::uuid AND revoked_at IS NULL
	`, eventID)
	if err != nil {
		return nil, err
	}

	var gid any
	if gameID != nil {
		g := strings.TrimSpace(*gameID)
		if g != "" {
			gid = g
		}
	}

	row := tx.QueryRow(ctx, `
		INSERT INTO go_live_sessions (
			event_id, created_by, board_token, overlay_token,
			board_token_hash, overlay_token_hash, game_id, expires_at
		) VALUES (
			$1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8
		)
		RETURNING id, event_id::text, created_by::text, board_token, overlay_token,
			board_token_hash, overlay_token_hash, game_id, expires_at, revoked_at, created_at, updated_at
	`, eventID, createdBy, boardTok, overlayTok, boardHash, overlayHash, gid, expiresAt.UTC())

	sess, err := scanGoLiveSession(row)
	if err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return sess, nil
}

// GetActiveByEvent returns the newest non-revoked session (may still be expired).
func (s *GoLiveStore) GetActiveByEvent(ctx context.Context, eventID string) (*GoLiveSession, error) {
	if !s.Ready() {
		return nil, errors.New("go live store unavailable")
	}
	row := s.db.Pool.QueryRow(ctx, `
		SELECT id, event_id::text, created_by::text, board_token, overlay_token,
			board_token_hash, overlay_token_hash, game_id, expires_at, revoked_at, created_at, updated_at
		FROM go_live_sessions
		WHERE event_id = $1::uuid AND revoked_at IS NULL
		ORDER BY created_at DESC
		LIMIT 1
	`, strings.TrimSpace(eventID))
	return scanGoLiveSession(row)
}

// RevokeActive marks the active session revoked.
func (s *GoLiveStore) RevokeActive(ctx context.Context, eventID string) (bool, error) {
	if !s.Ready() {
		return false, errors.New("go live store unavailable")
	}
	tag, err := s.db.Pool.Exec(ctx, `
		UPDATE go_live_sessions
		SET revoked_at = NOW(), updated_at = NOW()
		WHERE event_id = $1::uuid AND revoked_at IS NULL
	`, strings.TrimSpace(eventID))
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

// PinGame sets or clears the pinned game_id on the active session.
func (s *GoLiveStore) PinGame(ctx context.Context, eventID string, gameID *string) (*GoLiveSession, error) {
	if !s.Ready() {
		return nil, errors.New("go live store unavailable")
	}
	var gid any
	if gameID != nil {
		g := strings.TrimSpace(*gameID)
		if g != "" {
			gid = g
		}
	}
	row := s.db.Pool.QueryRow(ctx, `
		UPDATE go_live_sessions
		SET game_id = $2, updated_at = NOW()
		WHERE id = (
			SELECT id FROM go_live_sessions
			WHERE event_id = $1::uuid AND revoked_at IS NULL
			ORDER BY created_at DESC
			LIMIT 1
		)
		RETURNING id, event_id::text, created_by::text, board_token, overlay_token,
			board_token_hash, overlay_token_hash, game_id, expires_at, revoked_at, created_at, updated_at
	`, strings.TrimSpace(eventID), gid)
	return scanGoLiveSession(row)
}

// ResolveToken finds a session by board or overlay bearer token.
func (s *GoLiveStore) ResolveToken(ctx context.Context, rawToken string) (*GoLiveSession, GoLiveKind, error) {
	if !s.Ready() {
		return nil, "", errors.New("go live store unavailable")
	}
	raw := strings.TrimSpace(rawToken)
	if raw == "" {
		return nil, "", errors.New("token required")
	}
	h := hashGoLiveToken(raw)
	row := s.db.Pool.QueryRow(ctx, `
		SELECT id, event_id::text, created_by::text, board_token, overlay_token,
			board_token_hash, overlay_token_hash, game_id, expires_at, revoked_at, created_at, updated_at
		FROM go_live_sessions
		WHERE board_token_hash = $1 OR overlay_token_hash = $1
		LIMIT 1
	`, h)
	sess, err := scanGoLiveSession(row)
	if err != nil {
		return nil, "", err
	}
	kind := GoLiveKindBoard
	if hashGoLiveToken(sess.OverlayToken) == h || sess.OverlayTokenHash == h {
		kind = GoLiveKindOverlay
	}
	if sess.BoardTokenHash == h {
		kind = GoLiveKindBoard
	}
	if sess.OverlayTokenHash == h {
		kind = GoLiveKindOverlay
	}
	return sess, kind, nil
}

type goLiveScanner interface {
	Scan(dest ...any) error
}

func scanGoLiveSession(row goLiveScanner) (*GoLiveSession, error) {
	var sess GoLiveSession
	var gameID *string
	var revoked *time.Time
	err := row.Scan(
		&sess.ID, &sess.EventID, &sess.CreatedBy,
		&sess.BoardToken, &sess.OverlayToken,
		&sess.BoardTokenHash, &sess.OverlayTokenHash,
		&gameID, &sess.ExpiresAt, &revoked, &sess.CreatedAt, &sess.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	sess.GameID = gameID
	sess.RevokedAt = revoked
	return &sess, nil
}

// GoLiveSettingsFromDoc parses platform_settings value (fail closed).
func GoLiveSettingsFromDoc(doc map[string]any) (GoLiveSettings, error) {
	cfg := GoLiveSettings{Source: "unavailable"}
	if doc == nil {
		return cfg, errors.New("go_live_settings unavailable")
	}
	defH, ok1 := asPositiveInt(doc["default_expiry_hours"])
	maxH, ok2 := asPositiveInt(doc["max_expiry_hours"])
	boardTpl, ok3 := doc["board_path_template"].(string)
	overlayTpl, ok4 := doc["overlay_path_template"].(string)
	pollMs, ok5 := asPositiveInt(doc["poll_interval_ms"])
	boardTpl = strings.TrimSpace(boardTpl)
	overlayTpl = strings.TrimSpace(overlayTpl)
	if !ok1 || !ok2 || !ok3 || !ok4 || !ok5 ||
		defH < 1 || maxH < 1 || pollMs < 250 ||
		!strings.Contains(boardTpl, "{token}") ||
		!strings.Contains(overlayTpl, "{token}") {
		return cfg, fmt.Errorf("go_live_settings incomplete")
	}
	if defH > maxH {
		defH = maxH
	}
	cfg.DefaultExpiryHours = defH
	cfg.MaxExpiryHours = maxH
	cfg.BoardPathTemplate = boardTpl
	cfg.OverlayPathTemplate = overlayTpl
	cfg.PollIntervalMs = pollMs
	cfg.Source = "database"
	return cfg, nil
}

func asPositiveInt(v any) (int, bool) {
	switch t := v.(type) {
	case float64:
		if t >= 1 && t == float64(int(t)) {
			return int(t), true
		}
	case int:
		if t >= 1 {
			return t, true
		}
	case int32:
		if t >= 1 {
			return int(t), true
		}
	case int64:
		if t >= 1 {
			return int(t), true
		}
	}
	return 0, false
}

// (sess *GoLiveSession) Active reports not revoked and not expired.
func (sess *GoLiveSession) Active(now time.Time) bool {
	if sess == nil || sess.RevokedAt != nil {
		return false
	}
	return sess.ExpiresAt.After(now.UTC())
}
