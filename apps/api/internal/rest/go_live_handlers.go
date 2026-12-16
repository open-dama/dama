package rest

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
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

func goLiveJoinURL(origin, tpl, token string) string {
	path := strings.ReplaceAll(tpl, "{token}", token)
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	return origin + path
}

func (a *HostedEventsAPI) goLiveURLMap(ctx context.Context, sess *store.GoLiveSession, cfg store.GoLiveSettings) (map[string]string, error) {
	if a.Settings == nil || sess == nil {
		return nil, errors.New("settings unavailable")
	}
	origin, err := a.Settings.PlayRailWebAppOrigin(ctx)
	if err != nil || strings.TrimSpace(origin) == "" {
		return nil, errors.New("web_app_origin unavailable")
	}
	origin = strings.TrimRight(strings.TrimSpace(origin), "/")
	out := map[string]string{
		"board_url":   goLiveJoinURL(origin, cfg.BoardPathTemplate, sess.BoardToken),
		"overlay_url": goLiveJoinURL(origin, cfg.OverlayPathTemplate, sess.OverlayToken),
	}
	if strings.TrimSpace(sess.ChatToken) != "" {
		out["chat_url"] = goLiveJoinURL(origin, cfg.ChatPathTemplate, sess.ChatToken)
	}
	if strings.TrimSpace(sess.VoteToken) != "" {
		out["vote_url"] = goLiveJoinURL(origin, cfg.VotePathTemplate, sess.VoteToken)
	}
	if strings.TrimSpace(sess.TickerToken) != "" {
		out["ticker_url"] = goLiveJoinURL(origin, cfg.TickerPathTemplate, sess.TickerToken)
	}
	if strings.TrimSpace(sess.IntermissionToken) != "" {
		out["intermission_url"] = goLiveJoinURL(origin, cfg.IntermissionPathTemplate, sess.IntermissionToken)
	}
	if strings.TrimSpace(sess.DirectorToken) != "" {
		out["director_url"] = goLiveJoinURL(origin, cfg.DirectorPathTemplate, sess.DirectorToken)
	}
	return out, nil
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
	urls, err := a.goLiveURLMap(ctx, sess, cfg)
	if err != nil {
		return out
	}
	for k, v := range urls {
		out[k] = v
	}
	out["board_token"] = sess.BoardToken
	out["overlay_token"] = sess.OverlayToken
	if strings.TrimSpace(sess.ChatToken) != "" {
		out["chat_token"] = sess.ChatToken
	}
	if strings.TrimSpace(sess.VoteToken) != "" {
		out["vote_token"] = sess.VoteToken
	}
	if strings.TrimSpace(sess.TickerToken) != "" {
		out["ticker_token"] = sess.TickerToken
	}
	if strings.TrimSpace(sess.IntermissionToken) != "" {
		out["intermission_token"] = sess.IntermissionToken
	}
	if strings.TrimSpace(sess.DirectorToken) != "" {
		out["director_token"] = sess.DirectorToken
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

// CreateGoLive generates (or rotates) board + overlay + producer pack links. Verified hosts only.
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

func (a *HostedEventsAPI) goLiveResolvePinnedGame(
	ctx context.Context,
	ev *store.HostedEvent,
	sess *store.GoLiveSession,
) (gameID, playerA, playerB string) {
	if sess.GameID != nil {
		gameID = strings.TrimSpace(*sess.GameID)
	}
	matches, merr := a.Events.ListLiveBracketMatches(ctx, ev.ID)
	if gameID == "" {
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
		return gameID, playerA, playerB
	}
	if merr == nil {
		for _, m := range matches {
			if m.GameID != nil && strings.TrimSpace(*m.GameID) == gameID {
				playerA = strings.TrimSpace(m.PlayerAUsername)
				playerB = strings.TrimSpace(m.PlayerBUsername)
				break
			}
		}
	}
	return gameID, playerA, playerB
}

func (a *HostedEventsAPI) goLiveNextMatchLine(ctx context.Context, eventID, currentGameID string) (line string, next map[string]any) {
	bracket, err := a.Events.ListBracket(ctx, eventID)
	if err != nil {
		return "", nil
	}
	for _, m := range bracket {
		if m.IsBye {
			continue
		}
		st := strings.ToLower(strings.TrimSpace(m.Status))
		if st == "finished" || st == "complete" || st == "completed" {
			continue
		}
		if m.GameID != nil && strings.TrimSpace(*m.GameID) != "" {
			gid := strings.TrimSpace(*m.GameID)
			if currentGameID != "" && gid == currentGameID {
				continue
			}
			// Already live elsewhere; skip for "next".
			if st == "live" || st == "in_progress" || st == "playing" {
				continue
			}
		}
		aName := strings.TrimSpace(m.PlayerAUsername)
		bName := strings.TrimSpace(m.PlayerBUsername)
		if aName == "" {
			aName = "TBD"
		}
		if bName == "" {
			bName = "TBD"
		}
		round := m.RoundIndex
		phase := strings.TrimSpace(m.Phase)
		label := aName + " vs " + bName
		if phase != "" {
			label = phase + " R" + strconv.Itoa(round) + ": " + label
		} else {
			label = "R" + strconv.Itoa(round) + ": " + label
		}
		row := map[string]any{
			"match_id":          m.ID,
			"phase":             m.Phase,
			"round_index":       m.RoundIndex,
			"player_a_username": aName,
			"player_b_username": bName,
			"status":            m.Status,
			"label":             label,
		}
		return label, row
	}
	return "", nil
}

func (a *HostedEventsAPI) goLiveVotePayload(ctx context.Context, gameID, playerA, playerB string) map[string]any {
	out := map[string]any{
		"game_id": gameID,
		"total":   0,
		"players": []any{},
	}
	if a.Votes == nil || strings.TrimSpace(gameID) == "" {
		return out
	}
	tallies, err := a.Votes.Tallies(ctx, gameID)
	if err != nil {
		return out
	}
	total := 0
	for _, t := range tallies {
		total += t.Count
	}
	players := make([]map[string]any, 0, len(tallies))
	for _, t := range tallies {
		pct := 0.0
		if total > 0 {
			pct = float64(t.Count) * 100.0 / float64(total)
		}
		row := map[string]any{
			"player_id": t.PlayerID,
			"count":     t.Count,
			"percent":   pct,
		}
		name := ""
		if a.Users != nil {
			if u, uerr := a.Users.GetByID(ctx, t.PlayerID); uerr == nil && u != nil {
				name = u.Username
			}
		}
		if name == "" {
			// Prefer bracket seat labels when ids match seats poorly; fall back to usernames from resolve.
			name = t.PlayerID
		}
		row["username"] = name
		players = append(players, row)
	}
	// Attach seat labels when tallies empty so graphic can still show names.
	if len(players) == 0 && (playerA != "" || playerB != "") {
		if playerA != "" {
			players = append(players, map[string]any{"username": playerA, "count": 0, "percent": 0.0})
		}
		if playerB != "" {
			players = append(players, map[string]any{"username": playerB, "count": 0, "percent": 0.0})
		}
	}
	out["total"] = total
	out["players"] = players
	return out
}

func (a *HostedEventsAPI) goLiveChatPayload(ctx context.Context, gameID string) map[string]any {
	out := map[string]any{
		"game_id":       gameID,
		"chat_enabled":  true,
		"messages":      []any{},
		"message_count": 0,
	}
	if a.Chat == nil || strings.TrimSpace(gameID) == "" {
		return out
	}
	enabled, err := a.Chat.IsEnabled(ctx, gameID)
	if err == nil {
		out["chat_enabled"] = enabled
	}
	if err == nil && !enabled {
		return out
	}
	preview := store.DMPreviewOpts{MaxChars: 120, Suffix: "...", ImageLabel: "[image]"}
	msgs, err := a.Chat.List(ctx, gameID, 24, preview)
	if err != nil {
		return out
	}
	rows := make([]map[string]any, 0, len(msgs))
	for _, m := range msgs {
		row := map[string]any{
			"id":         m.ID,
			"username":   m.Username,
			"created_at": m.CreatedAt.UTC().Format(time.RFC3339),
		}
		if m.Body != nil && strings.TrimSpace(*m.Body) != "" {
			row["body"] = strings.TrimSpace(*m.Body)
		}
		if m.ImageURL != nil && strings.TrimSpace(*m.ImageURL) != "" {
			row["image_url"] = strings.TrimSpace(*m.ImageURL)
			if _, ok := row["body"]; !ok {
				row["body"] = "[image]"
			}
		}
		rows = append(rows, row)
	}
	out["messages"] = rows
	out["message_count"] = len(rows)
	return out
}

// PublicGoLiveSnapshot resolves a pack bearer token to live broadcast state.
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

	gameID, playerA, playerB := a.goLiveResolvePinnedGame(r.Context(), ev, sess)

	out := map[string]any{
		"kind":             string(kind),
		"event_id":         ev.ID,
		"event_title":      ev.Title,
		"poll_interval_ms": pollMs,
		"expires_at":       sess.ExpiresAt.UTC().Format(time.RFC3339),
		"has_live_match":   gameID != "",
	}
	if gameID != "" {
		out["game_id"] = gameID
	}

	nextLine, nextRow := a.goLiveNextMatchLine(r.Context(), ev.ID, gameID)
	if nextLine != "" {
		out["next_match_label"] = nextLine
	}
	if nextRow != nil {
		out["next_match"] = nextRow
	}

	statusLine := strings.TrimSpace(ev.Title)
	if gameID != "" {
		pair := strings.TrimSpace(playerA)
		if pair != "" && strings.TrimSpace(playerB) != "" {
			pair = pair + " vs " + strings.TrimSpace(playerB)
		} else if strings.TrimSpace(playerB) != "" {
			pair = strings.TrimSpace(playerB)
		}
		if pair != "" {
			statusLine = statusLine + " | LIVE | " + pair
		} else {
			statusLine = statusLine + " | LIVE"
		}
	} else if nextLine != "" {
		statusLine = statusLine + " | Next: " + nextLine
	} else {
		statusLine = statusLine + " | Waiting for next match"
	}
	out["ticker_text"] = statusLine
	out["intermission"] = map[string]any{
		"active":           gameID == "",
		"title":            ev.Title,
		"subtitle":         "Intermission",
		"next_match_label": nextLine,
		"waiting_blurb":    "Break / next round",
	}

	needGame := kind == store.GoLiveKindBoard || kind == store.GoLiveKindOverlay || kind == store.GoLiveKindDirector
	needChat := kind == store.GoLiveKindChat || kind == store.GoLiveKindDirector
	needVote := kind == store.GoLiveKindVote || kind == store.GoLiveKindDirector

	if gameID != "" && a.Games != nil && needGame {
		rec, ok := a.Games.GetAuthoritative(gameID)
		if ok && rec.State != nil {
			out["game"] = buildGamePayload(rec.ID, rec.State)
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
		}
	}
	if playerA != "" {
		out["player_a_username"] = playerA
	}
	if playerB != "" {
		out["player_b_username"] = playerB
	}

	if needChat {
		out["chat"] = a.goLiveChatPayload(r.Context(), gameID)
	}
	if needVote {
		out["votes"] = a.goLiveVotePayload(r.Context(), gameID, playerA, playerB)
	}

	writeJSON(w, http.StatusOK, out)
}
