package rest

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"

	"dama/apps/api/internal/auth"
	"dama/apps/api/internal/store"

	"github.com/go-chi/chi/v5"
)

func officialPublicVisibility(enums store.ClientEnumsConfig) string {
	return strings.TrimSpace(enums.HostedEventPublicVisibility)
}

func officialPrivateVisibility(enums store.ClientEnumsConfig) string {
	return strings.TrimSpace(enums.HostedEventPrivateVisibility)
}

func tournamentVisibilityOrPublic(t *store.Tournament, enums store.ClientEnumsConfig) string {
	if t == nil {
		return officialPublicVisibility(enums)
	}
	vis := strings.TrimSpace(t.Visibility)
	if vis == "" {
		return officialPublicVisibility(enums)
	}
	return vis
}

func tournamentIsPrivate(t *store.Tournament, enums store.ClientEnumsConfig) bool {
	priv := officialPrivateVisibility(enums)
	if priv == "" || t == nil {
		return false
	}
	return strings.EqualFold(tournamentVisibilityOrPublic(t, enums), priv)
}

func requestJoinCode(r *http.Request) string {
	if r == nil {
		return ""
	}
	if code := strings.TrimSpace(r.URL.Query().Get("code")); code != "" {
		return code
	}
	return strings.TrimSpace(r.URL.Query().Get("join_code"))
}

func joinCodeMatches(t *store.Tournament, code string) bool {
	if t == nil {
		return false
	}
	want := strings.ToUpper(strings.TrimSpace(t.JoinCode))
	got := strings.ToUpper(strings.TrimSpace(code))
	return want != "" && got != "" && want == got
}

func (a *TournamentAPI) allocateOfficialJoinCode(r *http.Request) (string, error) {
	if a == nil || a.Settings == nil || a.Tournaments == nil {
		return "", errOfficialJoinCodeUnavailable
	}
	cat := a.Settings.EventsCatalog()
	if cat.Source != "database" {
		return "", errOfficialJoinCodeUnavailable
	}
	for i := 0; i < 24; i++ {
		code, err := generateJoinCode(cat.JoinCodeAlphabet, cat.JoinCodeLength)
		if err != nil {
			return "", err
		}
		exists, err := a.Tournaments.JoinCodeExists(r.Context(), code)
		if err != nil {
			return "", err
		}
		if !exists {
			return code, nil
		}
	}
	return "", errOfficialJoinCodeUnavailable
}

var errOfficialJoinCodeUnavailable = officialJoinCodeError("official join code unavailable")

type officialJoinCodeError string

func (e officialJoinCodeError) Error() string { return string(e) }

func (a *TournamentAPI) resolveOfficialVisibility(raw string) (string, bool) {
	if a == nil || a.Settings == nil {
		return "", false
	}
	enums := a.Settings.ClientEnums()
	if enums.Source != "database" {
		return "", false
	}
	vis := strings.TrimSpace(raw)
	if vis == "" {
		vis = officialPublicVisibility(enums)
	}
	if vis == "" || !a.Settings.IsAllowedHostedEventVisibility(vis) {
		return "", false
	}
	return vis, true
}

func (a *TournamentAPI) viewerIsTournamentConsole(r *http.Request) bool {
	if a == nil || a.RBAC == nil || r == nil {
		return false
	}
	claims := auth.ClaimsFromContext(r.Context())
	if claims == nil {
		return false
	}
	ok, err := a.RBAC.RoleHasPermission(r.Context(), claims.Role, "tournaments.write")
	return err == nil && ok
}

func (a *TournamentAPI) viewerEnrolledIn(r *http.Request, tournamentID string) bool {
	if a == nil || a.Entries == nil || r == nil {
		return false
	}
	userID := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if userID == "" {
		return false
	}
	ex, err := a.Entries.Exists(r.Context(), tournamentID, userID)
	return err == nil && ex
}

// requireCanViewOfficialTournament hides private cups unless the viewer is enrolled or presents the join code.
func (a *TournamentAPI) requireCanViewOfficialTournament(w http.ResponseWriter, r *http.Request, t *store.Tournament) bool {
	if t == nil {
		writeTournamentsPlayerErr(w, a.Settings, r.Context(), http.StatusNotFound, "err_tournament_not_found")
		return false
	}
	enums := store.ClientEnumsConfig{}
	if a.Settings != nil {
		enums = a.Settings.ClientEnums()
	}
	if !tournamentIsPrivate(t, enums) {
		return true
	}
	if a.viewerEnrolledIn(r, t.ID) {
		return true
	}
	if a.viewerIsTournamentConsole(r) {
		return true
	}
	if joinCodeMatches(t, requestJoinCode(r)) {
		return true
	}
	writeTournamentsPlayerErr(w, a.Settings, r.Context(), http.StatusNotFound, "err_tournament_not_found")
	return false
}

func (a *TournamentAPI) attachOfficialVisibility(out map[string]any, t *store.Tournament, includeJoinCode bool) {
	if out == nil || t == nil {
		return
	}
	enums := store.ClientEnumsConfig{}
	if a.Settings != nil {
		enums = a.Settings.ClientEnums()
	}
	vis := tournamentVisibilityOrPublic(t, enums)
	if vis != "" {
		out["visibility"] = vis
		if label := store.StatusLabel(enums.HostedEventVisibilityLabels, vis); label != "" {
			out["visibility_label"] = label
		}
	}
	if includeJoinCode {
		if code := strings.TrimSpace(t.JoinCode); code != "" {
			out["join_code"] = code
		}
	}
}

func (a *TournamentAPI) consoleTournament(ctxRequest *http.Request, t *store.Tournament) map[string]any {
	ctx := ctxRequest.Context()
	out := a.publicTournament(ctx, t, false)
	a.attachOfficialVisibility(out, t, true)
	a.stampTournamentCampaign(ctx, out, t.ID)
	return out
}

func (a *TournamentAPI) stampTournamentCampaign(ctx context.Context, row map[string]any, tournamentID string) {
	if a == nil || row == nil || a.CupCampaigns == nil || a.CupCampaigns.Campaigns == nil {
		return
	}
	if a.Flags != nil && !a.Flags.Get(ctx).CupCampaignEnabled {
		return
	}
	enabled, sponsor, unlocked, redeemed, err := a.CupCampaigns.Campaigns.EntityCampaignStamp(ctx, store.CompetitionEntityTournament, tournamentID)
	if err != nil {
		return
	}
	row["campaign_enabled"] = enabled
	if !enabled {
		return
	}
	if strings.TrimSpace(sponsor) != "" {
		row["campaign_sponsor_name"] = sponsor
		if _, exists := row["sponsor_name"]; !exists {
			row["sponsor_name"] = sponsor
		}
	}
	row["campaign_unlocked"] = unlocked
	row["campaign_redeemed"] = redeemed
}

func readEnrollJoinCode(r *http.Request) string {
	if r == nil || r.Body == nil {
		return requestJoinCode(r)
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	r.Body = io.NopCloser(bytes.NewReader(raw))
	if err != nil || len(strings.TrimSpace(string(raw))) == 0 {
		return requestJoinCode(r)
	}
	var body struct {
		JoinCode    string `json:"join_code"`
		Code        string `json:"code"`
		CountryCode string `json:"country_code"`
	}
	_ = json.Unmarshal(raw, &body)
	if code := strings.TrimSpace(body.JoinCode); code != "" {
		return code
	}
	if code := strings.TrimSpace(body.Code); code != "" {
		return code
	}
	return requestJoinCode(r)
}

// GetByCode opens an Official cup from its join code. Private cups stay hidden without that code.
func (a *TournamentAPI) GetByCode(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	_, _, ok := a.requireTournamentEnums(w, r)
	if !ok {
		return
	}
	code := strings.TrimSpace(chi.URLParam(r, "code"))
	if code == "" {
		writeTournamentsPlayerErr(w, a.Settings, r.Context(), http.StatusNotFound, "err_tournament_not_found")
		return
	}
	t, err := a.Tournaments.GetByJoinCode(r.Context(), code)
	if err != nil || t == nil {
		writeTournamentsPlayerErr(w, a.Settings, r.Context(), http.StatusNotFound, "err_tournament_not_found")
		return
	}
	enrolled := a.viewerEnrolledIn(r, t.ID)
	out := a.publicTournament(r.Context(), t, enrolled)
	a.attachOfficialVisibility(out, t, true)
	writeJSON(w, http.StatusOK, map[string]any{"tournament": out})
}
