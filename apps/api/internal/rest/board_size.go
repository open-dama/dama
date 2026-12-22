package rest

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"dama/apps/api/internal/store"
)

func boardSizeChromeLabel(size int, label8, label10 string) string {
	switch size {
	case 8:
		return strings.TrimSpace(label8)
	case 10:
		return strings.TrimSpace(label10)
	default:
		return ""
	}
}

func attachHostedEventBoardSize(ctx context.Context, settings *store.SettingsStore, out map[string]any, size int) {
	if out == nil || size == 0 {
		return
	}
	out["board_size"] = size
	label := boardSizeChromeLabel(
		size,
		eventsOrganizerChromeString(settings, ctx, "board_size_8_label"),
		eventsOrganizerChromeString(settings, ctx, "board_size_10_label"),
	)
	if label != "" {
		out["board_size_label"] = label
	}
}

func tournamentBoardChromeString(settings *store.SettingsStore, ctx context.Context, key string) string {
	if settings == nil || strings.TrimSpace(key) == "" {
		return ""
	}
	raw, err := settings.TournamentChromeJSON(ctx)
	if err != nil || len(raw) == 0 {
		return ""
	}
	var doc map[string]any
	if err := json.Unmarshal(raw, &doc); err != nil {
		return ""
	}
	v, _ := doc[key].(string)
	return strings.TrimSpace(v)
}

func attachTournamentBoardSize(ctx context.Context, settings *store.SettingsStore, out map[string]any, size int) {
	if out == nil || size == 0 {
		return
	}
	out["board_size"] = size
	label := boardSizeChromeLabel(
		size,
		tournamentBoardChromeString(settings, ctx, "board_size_8_label"),
		tournamentBoardChromeString(settings, ctx, "board_size_10_label"),
	)
	if label != "" {
		out["board_size_label"] = label
	}
}

func competitionBoardRules(settings *store.SettingsStore, cupSize int) (store.BoardRulesConfig, error) {
	if settings == nil {
		return store.BoardRulesConfig{}, errors.New("board rules unavailable")
	}
	return store.BoardRulesForCupSize(settings.BoardRules(), cupSize)
}

func writePlayBoardSizeErr(w http.ResponseWriter, settings *store.SettingsStore, r *http.Request, status int) {
	msg := playRailChromeString(settings, r.Context(), "err_board_size_invalid")
	if msg == "" {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "", "error_key": "play_rail_chrome_unavailable"})
		return
	}
	writeJSON(w, status, map[string]string{"error": msg, "error_key": "err_board_size_invalid"})
}

func resolvePlayBoardRules(settings *store.SettingsStore, requested *int) (store.BoardRulesConfig, error) {
	if settings == nil {
		return store.BoardRulesConfig{}, errors.New("board rules unavailable")
	}
	global := settings.BoardRules()
	size, err := store.ResolveCreateBoardSize(global, requested)
	if err != nil {
		return store.BoardRulesConfig{}, err
	}
	return store.BoardRulesForCupSize(global, size)
}
