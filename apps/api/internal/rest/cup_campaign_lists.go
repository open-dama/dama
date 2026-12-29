package rest

import (
	"errors"
	"net/http"
	"strings"

	"dama/apps/api/internal/auth"
	"dama/apps/api/internal/pagination"
	"dama/apps/api/internal/store"

	"github.com/go-chi/chi/v5"
)

func parseEnabledFilter(raw string) *bool {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "1", "true", "on":
		v := true
		return &v
	case "0", "false", "off":
		v := false
		return &v
	default:
		return nil
	}
}

func (a *CupCampaignAPI) isCampaignAdmin(r *http.Request) bool {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" || a.RBAC == nil || a.Users == nil {
		return false
	}
	u, err := a.Users.GetByID(r.Context(), uid)
	if err != nil || u == nil {
		return false
	}
	if ok, _ := a.RBAC.RoleHasPermission(r.Context(), u.Role, "tournaments.write"); ok {
		return true
	}
	if ok, _ := a.RBAC.RoleHasPermission(r.Context(), u.Role, "events.manage_catalog"); ok {
		return true
	}
	return false
}

func (a *CupCampaignAPI) writePaged(w http.ResponseWriter, key string, rows any, params pagination.Params, total, skipCap int, labels pagination.Labels, extra map[string]any) {
	out := map[string]any{
		key:    rows,
		"meta": pagination.BuildMeta(params, total, skipCap, labels),
	}
	for k, v := range extra {
		out[k] = v
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *CupCampaignAPI) ConsoleGetSettings(w http.ResponseWriter, r *http.Request) {
	cfg, err := a.Campaigns.Settings(r.Context())
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"settings": cfg, "chrome": a.chrome(r)})
}

func (a *CupCampaignAPI) PlayerCups(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	chrome := a.chrome(r)
	if !a.chromeReady(chrome) {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error_key": "unavailable"})
		return
	}
	if !a.platformOn(r) {
		writeJSON(w, http.StatusOK, map[string]any{"enabled": false, "cups": []store.PlayerCampaignCupRow{}, "chrome": chrome})
		return
	}
	params, labels, skipCap, ok := parseListPagination(w, r, a.Settings)
	if !ok {
		return
	}
	rows, total, err := a.Campaigns.ListPlayerCampaignCupsPaged(r.Context(), uid, strings.TrimSpace(r.URL.Query().Get("q")), params.Skip, params.Limit)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	a.writePaged(w, "cups", rows, params, total, skipCap, labels, map[string]any{
		"enabled": true, "chrome": chrome,
	})
}

func (a *CupCampaignAPI) HostList(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	chrome := a.chrome(r)
	if !a.chromeReady(chrome) {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error_key": "unavailable"})
		return
	}
	params, labels, skipCap, ok := parseListPagination(w, r, a.Settings)
	if !ok {
		return
	}
	filter := store.CupCampaignListFilter{
		Q:       strings.TrimSpace(r.URL.Query().Get("q")),
		Enabled: parseEnabledFilter(r.URL.Query().Get("enabled")),
		Skip:    params.Skip,
		Limit:   params.Limit,
	}
	rows, total, err := a.Campaigns.ListHostCampaignsPaged(r.Context(), uid, filter)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	a.writePaged(w, "campaigns", rows, params, total, skipCap, labels, map[string]any{
		"chrome": chrome, "platform_enabled": a.platformOn(r),
	})
}

func (a *CupCampaignAPI) ManagePasses(w http.ResponseWriter, r *http.Request) {
	a.managePaged(w, r, "passes")
}

func (a *CupCampaignAPI) ManageMembers(w http.ResponseWriter, r *http.Request) {
	a.managePaged(w, r, "members")
}

func (a *CupCampaignAPI) ManageInvites(w http.ResponseWriter, r *http.Request) {
	a.managePaged(w, r, "invites")
}

func (a *CupCampaignAPI) ManageLedger(w http.ResponseWriter, r *http.Request) {
	a.managePaged(w, r, "ledger")
}

func (a *CupCampaignAPI) managePaged(w http.ResponseWriter, r *http.Request, kindList string) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	params, labels, skipCap, ok := parseListPagination(w, r, a.Settings)
	if !ok {
		return
	}
	camp, err := a.Campaigns.GetByEntity(r.Context(), kind, id)
	if err != nil && !errors.Is(err, store.ErrCupCampaignNotFound) {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	if camp == nil {
		switch kindList {
		case "passes":
			a.writePaged(w, "passes", []store.CupCampaignPassListRow{}, params, 0, skipCap, labels, nil)
		case "members":
			a.writePaged(w, "members", []map[string]any{}, params, 0, skipCap, labels, nil)
		case "invites":
			a.writePaged(w, "invites", []map[string]any{}, params, 0, skipCap, labels, nil)
		default:
			a.writePaged(w, "ledger", []map[string]any{}, params, 0, skipCap, labels, nil)
		}
		return
	}
	switch kindList {
	case "passes":
		rows, total, listErr := a.Campaigns.ListPassesForCampaignPaged(r.Context(), camp.ID, r.URL.Query().Get("status"), r.URL.Query().Get("q"), params.Skip, params.Limit)
		if listErr != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		a.writePaged(w, "passes", rows, params, total, skipCap, labels, nil)
	case "members":
		rows, total, listErr := a.Campaigns.ListMembersPaged(r.Context(), camp.ID, params.Skip, params.Limit)
		if listErr != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		a.writePaged(w, "members", rows, params, total, skipCap, labels, nil)
	case "invites":
		rows, total, listErr := a.Campaigns.ListInvitesPaged(r.Context(), camp.ID, params.Skip, params.Limit)
		if listErr != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		a.writePaged(w, "invites", rows, params, total, skipCap, labels, nil)
	default:
		rows, total, listErr := a.Campaigns.ListLedgerPaged(r.Context(), camp.ID, params.Skip, params.Limit)
		if listErr != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		a.writePaged(w, "ledger", rows, params, total, skipCap, labels, nil)
	}
}

func (a *CupCampaignAPI) RedeemedHistory(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" {
		a.writeChromeErr(w, r, http.StatusUnauthorized, "err_forbidden")
		return
	}
	admin := a.isCampaignAdmin(r)
	if !admin {
		// Community hosts can list redemptions for their cups.
		if a.Events == nil {
			a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
			return
		}
	}
	params, labels, skipCap, ok := parseListPagination(w, r, a.Settings)
	if !ok {
		return
	}
	rows, total, err := a.Campaigns.ListRedeemedPassesPaged(r.Context(), uid, admin, r.URL.Query().Get("q"), params.Skip, params.Limit)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	a.writePaged(w, "passes", rows, params, total, skipCap, labels, map[string]any{"chrome": a.chrome(r)})
}
