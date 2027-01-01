package rest

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"dama/apps/api/internal/auth"
	"dama/apps/api/internal/geo"
	"dama/apps/api/internal/store"

	"github.com/go-chi/chi/v5"
)

type socialLinkBody struct {
	ID          string `json:"id"`
	PlatformKey string `json:"platform_key"`
	Name        string `json:"name"`
	URL         string `json:"url"`
	Icon        string `json:"icon"`
	Points      int    `json:"points"`
	Active      *bool  `json:"active"`
	SortOrder   int    `json:"sort_order"`
}

type socialSessionBody struct {
	PlatformKey string   `json:"platform_key"`
	Fingerprint string   `json:"fingerprint"`
	VisitorID   string   `json:"visitor_id"`
	UserAgent   string   `json:"user_agent"`
	Latitude    *float64 `json:"latitude"`
	Longitude   *float64 `json:"longitude"`
	SessionID   string   `json:"session_id"`
}

func identityFromRequest(r *http.Request, fingerprint, visitorID, userAgent string, lat, lng *float64) store.CupIdentitySignal {
	if strings.TrimSpace(userAgent) == "" && r != nil {
		userAgent = r.UserAgent()
	}
	if strings.TrimSpace(visitorID) == "" && r != nil {
		visitorID = strings.TrimSpace(r.Header.Get("X-Visitor-Id"))
	}
	ip := ""
	if r != nil {
		ip = geo.ClientIP(r)
	}
	return store.CupIdentitySignal{
		Fingerprint: strings.TrimSpace(fingerprint),
		VisitorID:   strings.TrimSpace(visitorID),
		UserAgent:   strings.TrimSpace(userAgent),
		IPHint:      strings.TrimSpace(ip),
		Latitude:    lat,
		Longitude:   lng,
	}
}

func (a *CupCampaignAPI) rememberIdentity(r *http.Request, userID string, ident store.CupIdentitySignal) {
	if a == nil || a.Campaigns == nil || strings.TrimSpace(userID) == "" {
		return
	}
	ident.UserID = userID
	_ = a.Campaigns.UpsertIdentity(r.Context(), ident)
}

func (a *CupCampaignAPI) ManageSocialList(w http.ResponseWriter, r *http.Request) {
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
		a.writePaged(w, "social", []store.CupCampaignSocialLink{}, params, 0, skipCap, labels, map[string]any{
			"chrome": a.chrome(r),
		})
		return
	}
	links, total, listErr := a.Campaigns.ListSocialLinksPaged(r.Context(), camp.ID, params.Skip, params.Limit)
	if listErr != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	a.writePaged(w, "social", links, params, total, skipCap, labels, map[string]any{
		"chrome": a.chrome(r),
	})
}

func (a *CupCampaignAPI) ManageSocialPut(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	camp, err := a.Campaigns.EnsureDraft(r.Context(), kind, id)
	if err != nil || camp == nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "unavailable")
		return
	}
	var body socialLinkBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_social_invalid")
		return
	}
	active := true
	if body.Active != nil {
		active = *body.Active
	}
	rec, err := a.Campaigns.UpsertSocialLink(r.Context(), camp.ID, store.CupCampaignSocialLink{
		ID: body.ID, PlatformKey: body.PlatformKey, Name: body.Name, URL: body.URL,
		Icon: body.Icon, Points: body.Points, Active: active, SortOrder: body.SortOrder,
	})
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_social_invalid")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"link": rec, "chrome": a.chrome(r)})
}

func (a *CupCampaignAPI) ManageSocialDelete(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	camp, err := a.Campaigns.GetByEntity(r.Context(), kind, id)
	if err != nil || camp == nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "unavailable")
		return
	}
	if err := a.Campaigns.DeleteSocialLink(r.Context(), camp.ID, chi.URLParam(r, "linkId")); err != nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (a *CupCampaignAPI) StartSocial(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" {
		auth.WriteUnauthorized(w)
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	camp, err := a.Campaigns.GetByEntity(r.Context(), kind, id)
	if err != nil || camp == nil || !camp.Enabled {
		a.writeChromeErr(w, r, http.StatusNotFound, "unavailable")
		return
	}
	var body socialSessionBody
	_ = json.NewDecoder(r.Body).Decode(&body)
	ident := identityFromRequest(r, body.Fingerprint, body.VisitorID, body.UserAgent, body.Latitude, body.Longitude)
	a.rememberIdentity(r, uid, ident)
	sess, err := a.Campaigns.StartSocialSession(r.Context(), camp.ID, uid, body.PlatformKey)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_social_invalid")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"session": sess, "chrome": a.chrome(r)})
}

func (a *CupCampaignAPI) SocialSession(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" {
		auth.WriteUnauthorized(w)
		return
	}
	sess, err := a.Campaigns.GetSocialSession(r.Context(), chi.URLParam(r, "sessionId"), uid)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"session": sess, "chrome": a.chrome(r)})
}

func (a *CupCampaignAPI) ClaimSocial(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" {
		auth.WriteUnauthorized(w)
		return
	}
	camp, err := a.Campaigns.GetByEntity(r.Context(), kind, id)
	if err != nil || camp == nil || !camp.Enabled {
		a.writeChromeErr(w, r, http.StatusNotFound, "unavailable")
		return
	}
	var body socialSessionBody
	_ = json.NewDecoder(r.Body).Decode(&body)
	ident := identityFromRequest(r, body.Fingerprint, body.VisitorID, body.UserAgent, body.Latitude, body.Longitude)
	ident.UserID = uid
	if ident.Fingerprint == "" || ident.IPHint == "" {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_social_identity")
		return
	}
	a.rememberIdentity(r, uid, ident)
	owner := ""
	if kind == store.CompetitionEntityEvent && a.Events != nil {
		if ev, eerr := a.Events.Get(r.Context(), id); eerr == nil && ev != nil {
			owner = ev.OrganizerID
		}
	}
	if kind == store.CompetitionEntityTournament && strings.TrimSpace(camp.SponsorUserID) != "" {
		owner = camp.SponsorUserID
	}
	email, phone := "", ""
	if a.Users != nil {
		if u, uerr := a.Users.GetByID(r.Context(), uid); uerr == nil && u != nil {
			if u.Email != nil {
				email = *u.Email
			}
			if u.PrimaryPhone != nil {
				phone = *u.PrimaryPhone
			}
		}
	}
	points, err := a.Campaigns.ClaimSocial(r.Context(), camp, uid, body.SessionID, ident, owner, email, phone, nil, nil)
	if errors.Is(err, store.ErrCupCampaignForbidden) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_social_owner")
		return
	}
	if errors.Is(err, store.ErrCupCampaignOnce) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_social_claimed")
		return
	}
	if errors.Is(err, store.ErrCupCampaignLocked) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_social_wait")
		return
	}
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_social_invalid")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"points": points, "chrome": a.chrome(r)})
}
