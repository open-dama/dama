package rest

import (
	"net/http"
	"strings"

	"dama/apps/api/internal/auth"
	"dama/apps/api/internal/store"

	"github.com/go-chi/chi/v5"
)

func (a *CupCampaignAPI) doorShareURL(r *http.Request, token string) (string, error) {
	if a == nil || a.Settings == nil || a.Campaigns == nil {
		return "", store.ErrCupCampaignUnavailable
	}
	cfg, err := a.Campaigns.DoorSocialSettings(r.Context())
	if err != nil {
		return "", err
	}
	origin, err := a.Settings.PlayRailWebAppOrigin(r.Context())
	if err != nil || strings.TrimSpace(origin) == "" {
		return "", store.ErrCupCampaignUnavailable
	}
	token = strings.ToUpper(strings.TrimSpace(token))
	path := strings.ReplaceAll(strings.TrimSpace(cfg.DoorSharePathTemplate), "{token}", token)
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	if token == "" || !strings.Contains(strings.ToUpper(path), token) {
		return "", store.ErrCupCampaignInvalid
	}
	return strings.TrimRight(strings.TrimSpace(origin), "/") + path, nil
}

func (a *CupCampaignAPI) doorPayload(r *http.Request, door *store.CupHostDoor) (map[string]any, error) {
	url, err := a.doorShareURL(r, door.Token)
	if err != nil {
		return nil, err
	}
	return map[string]any{
		"owner_kind":  door.OwnerKind,
		"owner_id":    door.OwnerID,
		"token":       door.Token,
		"share_url":   url,
		"qr_path":     "/host-doors/" + door.Token + "/qr.png",
		"qr_svg_path": "/host-doors/" + door.Token + "/qr.svg",
		"chrome":      a.chrome(r),
	}, nil
}

func (a *CupCampaignAPI) HostDoorGet(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" {
		auth.WriteUnauthorized(w)
		return
	}
	door, err := a.Campaigns.EnsureDoor(r.Context(), store.CupDoorCommunity, uid)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	out, err := a.doorPayload(r, door)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *CupCampaignAPI) HostDoorRotate(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" {
		auth.WriteUnauthorized(w)
		return
	}
	door, err := a.Campaigns.RotateDoor(r.Context(), store.CupDoorCommunity, uid)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	out, err := a.doorPayload(r, door)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *CupCampaignAPI) OfficialDoorGet(w http.ResponseWriter, r *http.Request) {
	if !a.canManageOfficialDoor(r) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	door, err := a.Campaigns.EnsureDoor(r.Context(), store.CupDoorOfficial, store.CupDoorOfficialOwner)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	out, err := a.doorPayload(r, door)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *CupCampaignAPI) OfficialDoorRotate(w http.ResponseWriter, r *http.Request) {
	if !a.canManageOfficialDoor(r) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	door, err := a.Campaigns.RotateDoor(r.Context(), store.CupDoorOfficial, store.CupDoorOfficialOwner)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	out, err := a.doorPayload(r, door)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *CupCampaignAPI) canManageOfficialDoor(r *http.Request) bool {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" || a.RBAC == nil || a.Users == nil {
		return false
	}
	u, err := a.Users.GetByID(r.Context(), uid)
	if err != nil || u == nil {
		return false
	}
	ok, _ := a.RBAC.RoleHasPermission(r.Context(), u.Role, "tournaments.write")
	return ok
}

func (a *CupCampaignAPI) ResolveDoor(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimSpace(chi.URLParam(r, "token"))
	door, err := a.Campaigns.GetDoorByToken(r.Context(), token)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "door_invalid")
		return
	}
	if a.Settings == nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	enums := a.Settings.ClientEnums()
	if enums.Source != "database" {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	viewer := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	member := false
	if viewer != "" {
		member, _ = a.Campaigns.IsPrivateMember(r.Context(), door.OwnerKind, door.OwnerID, viewer)
	}
	cups, err := a.Campaigns.ListDoorCups(
		r.Context(), door, viewer,
		strings.TrimSpace(enums.HostedEventPublicVisibility),
		strings.TrimSpace(enums.HostedEventPrivateVisibility),
		enums.HostedEventJoinableStatuses,
		strings.TrimSpace(enums.EnrollableTournamentStatus),
		member,
	)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	result := "none"
	if len(cups) == 1 {
		result = "one"
	} else if len(cups) > 1 {
		result = "list"
	}
	hostName := ""
	if door.OwnerKind == store.CupDoorCommunity && a.Users != nil {
		if u, uerr := a.Users.GetByID(r.Context(), door.OwnerID); uerr == nil && u != nil {
			hostName = strings.TrimSpace(u.Username)
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"owner_kind":     door.OwnerKind,
		"owner_id":       door.OwnerID,
		"host_name":      hostName,
		"token":          door.Token,
		"signed_in":      viewer != "",
		"private_member": member,
		"result":         result,
		"cups":           cups,
		"logo_url":       a.Campaigns.LatestSponsorLogo(r.Context(), door.OwnerKind, door.OwnerID),
		"chrome":         a.chrome(r),
	})
}

func (a *CupCampaignAPI) DoorQR(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimSpace(chi.URLParam(r, "token"))
	door, err := a.Campaigns.GetDoorByToken(r.Context(), token)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	url, err := a.doorShareURL(r, door.Token)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	logo := a.Campaigns.LatestSponsorLogo(r.Context(), door.OwnerKind, door.OwnerID)
	pngBytes, err := encodeJoinQRPNGLogo(url, 512, logo)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusInternalServerError, "unavailable")
		return
	}
	cfg, _ := a.Campaigns.Settings(r.Context())
	prefix := "dama-door-"
	if strings.TrimSpace(cfg.QRFilenamePrefix) != "" {
		prefix = cfg.QRFilenamePrefix
	}
	w.Header().Set("Content-Type", "image/png")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Disposition", `inline; filename="`+prefix+door.Token+`.png"`)
	_, _ = w.Write(pngBytes)
}

func (a *CupCampaignAPI) DoorQRSVG(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimSpace(chi.URLParam(r, "token"))
	door, err := a.Campaigns.GetDoorByToken(r.Context(), token)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	url, err := a.doorShareURL(r, door.Token)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	logo := a.Campaigns.LatestSponsorLogo(r.Context(), door.OwnerKind, door.OwnerID)
	svgBytes, err := encodeJoinQRSVGLogo(url, 512, logo)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusInternalServerError, "unavailable")
		return
	}
	cfg, _ := a.Campaigns.Settings(r.Context())
	prefix := "dama-door-"
	if strings.TrimSpace(cfg.QRFilenamePrefix) != "" {
		prefix = cfg.QRFilenamePrefix
	}
	w.Header().Set("Content-Type", "image/svg+xml")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Disposition", `inline; filename="`+prefix+door.Token+`.svg"`)
	_, _ = w.Write(svgBytes)
}
