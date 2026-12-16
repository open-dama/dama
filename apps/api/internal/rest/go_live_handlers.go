package rest

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"dama/apps/api/internal/auth"
	"dama/apps/api/internal/store"

	"github.com/go-chi/chi/v5"
)

type goLivePinBody struct {
	GameID *string `json:"game_id"`
}

func (a *HostedEventsAPI) goLiveEnabled(ctx context.Context) bool {
	return a.Flags != nil && a.Flags.Get(ctx).GoLiveEnabled
}

func (a *HostedEventsAPI) requireGoLiveEnabled(w http.ResponseWriter, r *http.Request) bool {
	if a.goLiveEnabled(r.Context()) {
		return true
	}
	msg := eventsOrganizerChromeString(a.Settings, r.Context(), "err_go_live_disabled")
	if msg == "" {
		msg = eventsOrganizerChromeString(a.Settings, r.Context(), "go_live_disabled_blurb")
	}
	if msg == "" {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "Go Live tools are unavailable"})
		return false
	}
	writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": msg})
	return false
}

func (a *HostedEventsAPI) requireGoLiveVerifiedHost(w http.ResponseWriter, r *http.Request, userID string) bool {
	if a.Users == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "users unavailable"})
		return false
	}
	u, err := a.Users.GetByID(r.Context(), userID)
	if err != nil || u == nil {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "forbidden"})
		return false
	}
	phoneOK := u.PhoneKycVerifiedAt != nil
	docOK := u.DocumentKycVerifiedAt != nil
	if phoneOK || docOK {
		return true
	}
	msg := eventsOrganizerChromeString(a.Settings, r.Context(), "err_go_live_verify_required")
	if msg == "" {
		msg = eventsOrganizerChromeString(a.Settings, r.Context(), "go_live_verify_required_blurb")
	}
	if msg == "" {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Phone verification required to generate Go Live links"})
		return false
	}
	writeJSON(w, http.StatusForbidden, map[string]string{"error": msg})
	return false
}

func (a *HostedEventsAPI) goLiveURLPair(ctx context.Context, sess *store.GoLiveSession, cfg store.GoLiveSettings) (boardURL, overlayURL string, err error) {
	if a.Settings == nil || sess == nil {
		return "", "", errors.New("settings unavailable")
	}
	origin, err := a.Settings.PlayRailWebAppOrigin(ctx)
	if err != nil || strings.TrimSpace(origin) == "" {
		return "", "", errors.New("web_app_origin unavailable")
	}
	origin = strings.TrimRight(strings.TrimSpace(origin), "/")
	boardPath := strings.ReplaceAll(cfg.BoardPathTemplate, "{token}", sess.BoardToken)
	overlayPath := strings.ReplaceAll(cfg.OverlayPathTemplate, "{token}", sess.OverlayToken)
	if !strings.HasPrefix(boardPath, "/") {
		boardPath = "/" + boardPath
	}
	if !strings.HasPrefix(overlayPath, "/") {
		overlayPath = "/" + overlayPath
	}
	return origin + boardPath, origin + overlayPath, nil
}

func (a *HostedEventsAPI) goLiveSessionPayload(ctx context.Context, sess *store.GoLiveSession, cfg store.GoLiveSettings) map[string]any {
	now := time.Now().UTC()
	out := map[string]any{
		"id":         sess.ID,
		"event_id":   sess.EventID,
		"expires_at": sess.ExpiresAt.UTC().Format(time.RFC3339),
		"active":     sess.Active(now),
		"created_at": sess.CreatedAt.UTC().Format(time.RFC3339),
	}
	if sess.GameID != nil && strings.TrimSpace(*sess.GameID) != "" {
		out["game_id"] = strings.TrimSpace(*sess.GameID)
	}
	if sess.RevokedAt != nil {
		out["revoked_at"] = sess.RevokedAt.UTC().Format(time.RFC3339)
	}
	if boardURL, overlayURL, err := a.goLiveURLPair(ctx, sess, cfg); err == nil {
		out["board_url"] = boardURL
		out["overlay_url"] = overlayURL
		out["board_token"] = sess.BoardToken
		out["overlay_token"] = sess.OverlayToken
	}
	return out
}

// GetGoLive returns active session + settings for the organizer.
func (a *HostedEventsAPI) GetGoLive(w http.ResponseWriter, r *http.Request) {
	if !a.requireEventsEnabled(w, r) {
		return
	}
	if a.GoLive == nil || !a.GoLive.Ready() {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "go live unavailable"})
		return
	}
	ev, err := a.Events.Get(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		writeEventsOrgErr(w, a.Settings, r.Context(), http.StatusNotFound, "err_event_not_found")
		return
	}
	if !a.requireOrganizer(w, r, ev) {
		return
	}
	cfg, cfgErr := a.Settings.GoLiveSettings(r.Context())
	enabled := a.goLiveEnabled(r.Context())
	out := map[string]any{
		"enabled":           enabled,
		"verified_required": true,
	}
	if cfgErr == nil {
		out["settings"] = map[string]any{
			"default_expiry_hours": cfg.DefaultExpiryHours,
			"max_expiry_hours":     cfg.MaxExpiryHours,
			"poll_interval_ms":     cfg.PollIntervalMs,
		}
	}
	userID := auth.UserIDFromContext(r.Context())
	verified := false
	if a.Users != nil {
		if u, uerr := a.Users.GetByID(r.Context(), userID); uerr == nil && u != nil {
			verified = u.PhoneKycVerifiedAt != nil || u.DocumentKycVerifiedAt != nil
		}
	}
	out["host_verified"] = verified

	sess, err := a.GoLive.GetActiveByEvent(r.Context(), ev.ID)
	if err == nil && sess != nil && cfgErr == nil {
		out["session"] = a.goLiveSessionPayload(r.Context(), sess, cfg)
	} else {
		out["session"] = nil
	}
	writeJSON(w, http.StatusOK, out)
}

// CreateGoLive generates (or rotates) board + overlay links. Verified hosts only.
func (a *HostedEventsAPI) CreateGoLive(w http.ResponseWriter, r *http.Request) {
	if !a.requireEventsEnabled(w, r) {
		return
	}
	if !a.requireGoLiveEnabled(w, r) {
		return
	}
	if a.GoLive == nil || !a.GoLive.Ready() || a.Settings == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "go live unavailable"})
		return
	}
	ev, err := a.Events.Get(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		writeEventsOrgErr(w, a.Settings, r.Context(), http.StatusNotFound, "err_event_not_found")
		return
	}
	if !a.requireOrganizer(w, r, ev) {
		return
	}
	userID := auth.UserIDFromContext(r.Context())
	if !a.requireGoLiveVerifiedHost(w, r, userID) {
		return
	}
	cfg, err := a.Settings.GoLiveSettings(r.Context())
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "go live settings unavailable"})
		return
	}
	// Fail closed before minting tokens if public web origin is missing (OBS links would be useless).
	if origin, oerr := a.Settings.PlayRailWebAppOrigin(r.Context()); oerr != nil || strings.TrimSpace(origin) == "" {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "web_app_origin unavailable"})
		return
	}
	var body goLivePinBody
	_ = json.NewDecoder(r.Body).Decode(&body)
	var gameID *string
	if body.GameID != nil {
		g := strings.TrimSpace(*body.GameID)
		if g != "" {
			if !a.goLiveGameBelongsToEvent(r.Context(), ev.ID, g) {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "game not in this cup"})
				return
			}
			gameID = &g
		}
	}
	expires := time.Now().UTC().Add(time.Duration(cfg.DefaultExpiryHours) * time.Hour)
	sess, err := a.GoLive.CreateSession(r.Context(), ev.ID, userID, gameID, expires)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not create go live session"})
		return
	}
	payload := a.goLiveSessionPayload(r.Context(), sess, cfg)
	if _, ok := payload["board_url"].(string); !ok {
		_, _ = a.GoLive.RevokeActive(r.Context(), ev.ID)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "web_app_origin unavailable"})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"session": payload,
		"settings": map[string]any{
			"default_expiry_hours": cfg.DefaultExpiryHours,
			"max_expiry_hours":     cfg.MaxExpiryHours,
			"poll_interval_ms":     cfg.PollIntervalMs,
		},
	})
}

// RevokeGoLive revokes active links for the cup.
func (a *HostedEventsAPI) RevokeGoLive(w http.ResponseWriter, r *http.Request) {
	if !a.requireEventsEnabled(w, r) {
		return
	}
	if !a.requireGoLiveEnabled(w, r) {
		return
	}
	if a.GoLive == nil || !a.GoLive.Ready() {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "go live unavailable"})
		return
	}
	ev, err := a.Events.Get(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		writeEventsOrgErr(w, a.Settings, r.Context(), http.StatusNotFound, "err_event_not_found")
		return
	}
	if !a.requireOrganizer(w, r, ev) {
		return
	}
	ok, err := a.GoLive.RevokeActive(r.Context(), ev.ID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not revoke"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"revoked": ok})
}

// PinGoLiveGame pins or clears the match shown by board/overlay links.
func (a *HostedEventsAPI) PinGoLiveGame(w http.ResponseWriter, r *http.Request) {
	if !a.requireEventsEnabled(w, r) {
		return
	}
	if !a.requireGoLiveEnabled(w, r) {
		return
	}
	if a.GoLive == nil || !a.GoLive.Ready() || a.Settings == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "go live unavailable"})
		return
	}
	ev, err := a.Events.Get(r.Context(), chi.URLParam(r, "id"))
	if err != nil {
		writeEventsOrgErr(w, a.Settings, r.Context(), http.StatusNotFound, "err_event_not_found")
		return
	}
	if !a.requireOrganizer(w, r, ev) {
		return
	}
	var body goLivePinBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}
	var gameID *string
	if body.GameID != nil {
		g := strings.TrimSpace(*body.GameID)
		if g != "" {
			if !a.goLiveGameBelongsToEvent(r.Context(), ev.ID, g) {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "game not in this cup"})
				return
			}
			gameID = &g
		}
	}
	cfg, err := a.Settings.GoLiveSettings(r.Context())
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "go live settings unavailable"})
		return
	}
	sess, err := a.GoLive.PinGame(r.Context(), ev.ID, gameID)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no active go live session"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"session": a.goLiveSessionPayload(r.Context(), sess, cfg),
	})
}

func (a *HostedEventsAPI) goLiveGameBelongsToEvent(ctx context.Context, eventID, gameID string) bool {
	if a.Events == nil || strings.TrimSpace(gameID) == "" {
		return false
	}
	ev, err := a.Events.GetByBracketGameID(ctx, gameID)
	if err != nil || ev == nil {
		return false
	}
	return ev.ID == eventID
}

// PublicGoLiveSnapshot resolves a board/overlay bearer token to live match state.
// Token auth replaces normal spectate membership checks (organizer shared the link).
func (a *HostedEventsAPI) PublicGoLiveSnapshot(w http.ResponseWriter, r *http.Request) {
	if a.GoLive == nil || !a.GoLive.Ready() || a.Flags == nil || a.Settings == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "go live unavailable"})
		return
	}
	if !a.goLiveEnabled(r.Context()) {
		msg := eventsOrganizerChromeString(a.Settings, r.Context(), "err_go_live_disabled")
		if msg == "" {
			msg = "Go Live tools are unavailable"
		}
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": msg})
		return
	}
	token := strings.TrimSpace(chi.URLParam(r, "token"))
	sess, kind, err := a.GoLive.ResolveToken(r.Context(), token)
	if err != nil || sess == nil {
		msg := eventsOrganizerChromeString(a.Settings, r.Context(), "err_go_live_token_invalid")
		if msg == "" {
			msg = "Invalid Go Live link"
		}
		writeJSON(w, http.StatusNotFound, map[string]string{"error": msg})
		return
	}
	if sess.RevokedAt != nil {
		msg := eventsOrganizerChromeString(a.Settings, r.Context(), "err_go_live_token_revoked")
		if msg == "" {
			msg = "This Go Live link was revoked"
		}
		writeJSON(w, http.StatusGone, map[string]string{"error": msg})
		return
	}
	if !sess.Active(time.Now().UTC()) {
		msg := eventsOrganizerChromeString(a.Settings, r.Context(), "err_go_live_token_expired")
		if msg == "" {
			msg = "This Go Live link has expired"
		}
		writeJSON(w, http.StatusGone, map[string]string{"error": msg})
		return
	}
	cfg, cfgErr := a.Settings.GoLiveSettings(r.Context())
	pollMs := 1000
	if cfgErr == nil {
		pollMs = cfg.PollIntervalMs
	}

	ev, err := a.Events.Get(r.Context(), sess.EventID)
	if err != nil || ev == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "event not found"})
		return
	}

	gameID := ""
	playerA := ""
	playerB := ""
	if sess.GameID != nil {
		gameID = strings.TrimSpace(*sess.GameID)
	}
	if gameID == "" {
		matches, merr := a.Events.ListLiveBracketMatches(r.Context(), ev.ID)
		if merr == nil {
			for _, m := range matches {
				if m.GameID != nil && strings.TrimSpace(*m.GameID) != "" {
					gameID = strings.TrimSpace(*m.GameID)
					playerA = strings.TrimSpace(m.PlayerAUsername)
					playerB = strings.TrimSpace(m.PlayerBUsername)
					break
				}
			}
		}
	} else {
		// Prefer usernames from bracket row when pinned.
		matches, merr := a.Events.ListLiveBracketMatches(r.Context(), ev.ID)
		if merr == nil {
			for _, m := range matches {
				if m.GameID != nil && strings.TrimSpace(*m.GameID) == gameID {
					playerA = strings.TrimSpace(m.PlayerAUsername)
					playerB = strings.TrimSpace(m.PlayerBUsername)
					break
				}
			}
		}
	}

	out := map[string]any{
		"kind":             string(kind),
		"event_id":         ev.ID,
		"event_title":      ev.Title,
		"poll_interval_ms": pollMs,
		"expires_at":       sess.ExpiresAt.UTC().Format(time.RFC3339),
		"has_live_match":   gameID != "",
	}
	if gameID == "" {
		writeJSON(w, http.StatusOK, out)
		return
	}
	out["game_id"] = gameID

	if a.Games == nil {
		writeJSON(w, http.StatusOK, out)
		return
	}
	rec, ok := a.Games.GetAuthoritative(gameID)
	if !ok || rec.State == nil {
		writeJSON(w, http.StatusOK, out)
		return
	}
	// Token grants viewer access for this broadcast (organizer shared the OBS link).
	out["game"] = buildGamePayload(rec.ID, rec.State)

	// Fallback usernames from user store when bracket labels empty.
	if playerA == "" && rec.State.Player1ID != nil && a.Users != nil {
		if u, uerr := a.Users.GetByID(r.Context(), strings.TrimSpace(*rec.State.Player1ID)); uerr == nil && u != nil {
			playerA = u.Username
		}
	}
	if playerB == "" && rec.State.Player2ID != nil && a.Users != nil {
		if u, uerr := a.Users.GetByID(r.Context(), strings.TrimSpace(*rec.State.Player2ID)); uerr == nil && u != nil {
			playerB = u.Username
		}
	}
	if playerA != "" {
		out["player_a_username"] = playerA
	}
	if playerB != "" {
		out["player_b_username"] = playerB
	}
	writeJSON(w, http.StatusOK, out)
}
