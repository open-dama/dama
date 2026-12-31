package rest

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"

	"dama/apps/api/internal/auth"
	"dama/apps/api/internal/db"
	"dama/apps/api/internal/media"
	"dama/apps/api/internal/pagination"
	"dama/apps/api/internal/payments"
	"dama/apps/api/internal/store"

	"github.com/go-chi/chi/v5"
)

type CupCampaignAPI struct {
	Campaigns *store.CupCampaignStore
	Events    *store.HostedEventStore
	Tourneys  *store.TournamentStore
	Flags     *store.FlagStore
	Settings  *store.SettingsStore
	Payments  *payments.Service
	RBAC      *store.RBACStore
	Users     *store.UserStore
	Avatars   *media.AvatarService
	DB        *db.Handle
}

func (a *CupCampaignAPI) chrome(r *http.Request) map[string]any {
	if a == nil || a.Campaigns == nil {
		return map[string]any{}
	}
	raw, err := a.Campaigns.ChromeJSON(r.Context())
	if err != nil {
		return map[string]any{}
	}
	return chromeMap(raw)
}

func (a *CupCampaignAPI) chromeReady(m map[string]any) bool {
	for _, key := range []string{
		"unavailable", "card_title", "claim_action", "show_qr", "redeem_confirm", "setup_title",
		"redeem_verify", "redeem_verifying", "redeem_scan", "redeem_nav",
		"redeem_closeout_title", "redeem_closeout_blurb", "redeem_code_label",
		"redeem_scan_title", "redeem_scan_blurb", "redeem_scan_start", "redeem_scan_cancel",
		"redeem_scan_switch", "redeem_scan_starting", "redeem_scan_invalid", "redeem_scan_camera",
		"player_offers_title", "player_cups_title", "empty_player_cups", "empty_player_passes",
		"list_page_size",
	} {
		if chromeText(m, key) == "" {
			return false
		}
	}
	return true
}

func (a *CupCampaignAPI) platformOn(r *http.Request) bool {
	return a != nil && a.Flags != nil && a.Flags.Get(r.Context()).CupCampaignEnabled
}

func (a *CupCampaignAPI) writeChromeErr(w http.ResponseWriter, r *http.Request, status int, key string) {
	msg := chromeText(a.chrome(r), key)
	if msg == "" {
		writeJSON(w, status, map[string]string{"error_key": key})
		return
	}
	writeJSON(w, status, map[string]string{"error": msg, "error_key": key})
}

func (a *CupCampaignAPI) PublicChrome(w http.ResponseWriter, r *http.Request) {
	m := a.chrome(r)
	if !a.chromeReady(m) {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error_key": "unavailable"})
		return
	}
	writeJSON(w, http.StatusOK, m)
}

func (a *CupCampaignAPI) canManage(r *http.Request, kind, entityID string) bool {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" {
		return false
	}
	if a.RBAC != nil && a.Users != nil {
		if u, err := a.Users.GetByID(r.Context(), uid); err == nil && u != nil {
			if ok, _ := a.RBAC.RoleHasPermission(r.Context(), u.Role, "tournaments.write"); ok {
				return true
			}
			if ok, _ := a.RBAC.RoleHasPermission(r.Context(), u.Role, "events.manage_catalog"); ok {
				return true
			}
		}
	}
	if kind == store.CompetitionEntityEvent && a.Events != nil {
		ev, err := a.Events.Get(r.Context(), entityID)
		return err == nil && ev != nil && ev.OrganizerID == uid
	}
	return false
}

func officialCupStarted(ctx context.Context, api *CupCampaignAPI, entityID string) (bool, error) {
	if api == nil || api.Tourneys == nil {
		return false, nil
	}
	t, err := api.Tourneys.Get(ctx, entityID)
	if err != nil {
		return false, err
	}
	if t == nil {
		return false, nil
	}
	return t.StartedAt != nil || t.FinishedAt != nil, nil
}

func officialSponsorHoldRequired(ctx context.Context, api *CupCampaignAPI, entityID string) (bool, error) {
	if api == nil || api.Campaigns == nil || api.Tourneys == nil {
		return false, nil
	}
	if api.Flags == nil || !api.Flags.Get(ctx).CupCampaignEnabled {
		return false, nil
	}
	camp, err := api.Campaigns.GetByEntity(ctx, store.CompetitionEntityTournament, entityID)
	if errors.Is(err, store.ErrCupCampaignNotFound) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	if camp == nil || !camp.Enabled || strings.TrimSpace(camp.SponsorUserID) == "" {
		return false, nil
	}
	t, getErr := api.Tourneys.Get(ctx, entityID)
	if getErr != nil {
		return false, getErr
	}
	prize, cur := officialTournamentPrize(t)
	return prize > 0 && strings.TrimSpace(cur) != "", nil
}

func officialUncapturedHoldLive(ctx context.Context, api *CupCampaignAPI, entityID string) (bool, error) {
	if api == nil || api.Campaigns == nil {
		return false, nil
	}
	cycle, cycleErr := api.Campaigns.NextOfficialHoldCycle(ctx, entityID)
	if cycleErr != nil {
		return false, cycleErr
	}
	_, heldPrize, _, _, held, captured, released, holdErr := api.Campaigns.CommissionHold(ctx, store.CompetitionEntityTournament, entityID, cycle)
	if holdErr != nil {
		return false, holdErr
	}
	return held && !captured && !released && heldPrize > 0, nil
}

func (a *CupCampaignAPI) PlayerGame(w http.ResponseWriter, r *http.Request) {
	gameID := strings.TrimSpace(chi.URLParam(r, "gameId"))
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	chrome := a.chrome(r)
	if !a.chromeReady(chrome) {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error_key": "unavailable"})
		return
	}
	if !a.platformOn(r) || gameID == "" {
		writeJSON(w, http.StatusOK, map[string]any{"enabled": false, "chrome": chrome})
		return
	}
	kind, entityID := "", ""
	finished := false
	if a.Tourneys != nil {
		m, err := a.Tourneys.GetBracketMatchByGameID(r.Context(), gameID)
		if err != nil && !errors.Is(err, store.ErrTournamentBracketNotFound) {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		if err == nil && m != nil {
			kind, entityID = store.CompetitionEntityTournament, strings.TrimSpace(m.TournamentID)
			finished = m.FinishedAt != nil
		}
	}
	if entityID == "" && a.Events != nil {
		m, err := a.Events.GetBracketMatchByGameID(r.Context(), gameID)
		if err != nil && !errors.Is(err, store.ErrHostedBracketNotFound) {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		if err == nil && m != nil {
			kind, entityID = store.CompetitionEntityEvent, strings.TrimSpace(m.EventID)
			finished = m.FinishedAt != nil
		}
	}
	if entityID == "" || !finished {
		writeJSON(w, http.StatusOK, map[string]any{"enabled": false, "chrome": chrome})
		return
	}
	sum, err := a.Campaigns.PlayerSummary(r.Context(), kind, entityID, uid)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	sum["chrome"] = chrome
	sum["entity_kind"] = kind
	sum["entity_id"] = entityID
	writeJSON(w, http.StatusOK, sum)
}

func (a *CupCampaignAPI) PlayerCup(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	chrome := a.chrome(r)
	if !a.chromeReady(chrome) {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error_key": "unavailable"})
		return
	}
	if !a.platformOn(r) {
		writeJSON(w, http.StatusOK, map[string]any{"enabled": false, "chrome": chrome})
		return
	}
	sum, err := a.Campaigns.PlayerSummary(r.Context(), kind, id, uid)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	sum["chrome"] = chrome
	sum["entity_kind"] = kind
	sum["entity_id"] = id
	if title, titleErr := a.Campaigns.EntityTitle(r.Context(), kind, id); titleErr == nil {
		sum["entity_title"] = title
	}
	if camp, campErr := a.Campaigns.GetByEntity(r.Context(), kind, id); campErr == nil && camp != nil {
		if links, linkErr := a.Campaigns.ListSocialLinks(r.Context(), camp.ID, true); linkErr == nil {
			claimed, _ := a.Campaigns.ClaimedSocialKeys(r.Context(), camp.ID, uid)
			for i := range links {
				links[i].Claimed = claimed[links[i].PlatformKey]
			}
			sum["social"] = links
		}
	}
	writeJSON(w, http.StatusOK, sum)
}

func (a *CupCampaignAPI) PlayerPasses(w http.ResponseWriter, r *http.Request) {
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	chrome := a.chrome(r)
	if !a.chromeReady(chrome) {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error_key": "unavailable"})
		return
	}
	if !a.platformOn(r) {
		writeJSON(w, http.StatusOK, map[string]any{"enabled": false, "passes": []store.CupCampaignPass{}, "chrome": chrome})
		return
	}
	skipRaw := strings.TrimSpace(r.URL.Query().Get("skip"))
	limitRaw := strings.TrimSpace(r.URL.Query().Get("limit"))
	if skipRaw == "" && limitRaw == "" {
		passes, err := a.Campaigns.ListPassesForUser(r.Context(), uid, true)
		if err != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"enabled": true, "passes": passes, "chrome": chrome})
		return
	}
	params, labels, skipCap, ok := parseListPagination(w, r, a.Settings)
	if !ok {
		return
	}
	status := strings.TrimSpace(r.URL.Query().Get("status"))
	if status == "" {
		status = "all"
	}
	kind := strings.TrimSpace(r.URL.Query().Get("kind"))
	entityID := strings.TrimSpace(r.URL.Query().Get("id"))
	if (kind == "") != (entityID == "") {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error_key": "unavailable"})
		return
	}
	if kind != "" && kind != "event" && kind != "tournament" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error_key": "unavailable"})
		return
	}
	passes, total, err := a.Campaigns.ListPassesForUserPaged(
		r.Context(),
		uid,
		status,
		kind,
		entityID,
		strings.TrimSpace(r.URL.Query().Get("q")),
		params.Skip,
		params.Limit,
	)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"enabled": true,
		"passes":  passes,
		"chrome":  chrome,
		"meta":    paginationMeta(params, total, skipCap, labels),
	})
}

func (a *CupCampaignAPI) Claim(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	var body struct {
		OfferID string `json:"offer_id"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	pass, err := a.Campaigns.Claim(r.Context(), kind, id, uid, strings.TrimSpace(body.OfferID))
	if err != nil {
		switch {
		case errors.Is(err, store.ErrCupCampaignLocked):
			a.writeChromeErr(w, r, http.StatusConflict, "err_claim_locked")
		case errors.Is(err, store.ErrCupCampaignCap):
			a.writeChromeErr(w, r, http.StatusConflict, "err_claim_cap")
		case errors.Is(err, store.ErrCupCampaignOnce):
			a.writeChromeErr(w, r, http.StatusConflict, "err_claim_once")
		case errors.Is(err, store.ErrCupCampaignPoints):
			a.writeChromeErr(w, r, http.StatusConflict, "err_points")
		case errors.Is(err, store.ErrCupCampaignForbidden):
			a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		default:
			a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
		}
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"pass": pass})
}

func (a *CupCampaignAPI) ManageGet(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	camp, err := a.Campaigns.EnsureDraft(r.Context(), kind, id)
	if errors.Is(err, store.ErrCupCampaignNotFound) || errors.Is(err, store.ErrCupCampaignInvalid) {
		a.writeChromeErr(w, r, http.StatusNotFound, "unavailable")
		return
	}
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	out := map[string]any{"chrome": a.chrome(r), "campaign": camp, "platform_enabled": a.platformOn(r), "entity_kind": kind, "entity_id": id, "can_set_sponsor_payer": kind == store.CompetitionEntityTournament}
	if title, titleErr := a.Campaigns.EntityTitle(r.Context(), kind, id); titleErr == nil {
		out["entity_title"] = title
	}
	if camp != nil && strings.TrimSpace(camp.SponsorUserID) != "" && a.Users != nil {
		if u, userErr := a.Users.GetByID(r.Context(), camp.SponsorUserID); userErr == nil && u != nil {
			out["sponsor_user_name"] = strings.TrimSpace(u.Username)
		}
	}
	if camp != nil {
		offers, err := a.Campaigns.ListOffers(r.Context(), camp.ID, false)
		if err != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		passes, err := a.Campaigns.ListPassesForCampaign(r.Context(), camp.ID)
		if err != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		flash, err := a.Campaigns.ListFlash(r.Context(), camp.ID)
		if err != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		insights, err := a.Campaigns.Insights(r.Context(), camp)
		if err != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		members, err := a.Campaigns.ListMembers(r.Context(), camp.ID)
		if err != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		invites, err := a.Campaigns.ListInvites(r.Context(), camp.ID)
		if err != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		ledger, err := a.Campaigns.ListLedger(r.Context(), camp.ID)
		if err != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		out["offers"] = offers
		out["passes"] = passes
		out["flash"] = flash
		out["insights"] = insights
		out["members"] = members
		out["invites"] = invites
		out["ledger"] = ledger
		if links, linkErr := a.Campaigns.ListSocialLinks(r.Context(), camp.ID, false); linkErr == nil {
			out["social"] = links
		}
	}
	cfg, err := a.Campaigns.Settings(r.Context())
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	out["settings"] = cfg
	writeJSON(w, http.StatusOK, out)
}

func (a *CupCampaignAPI) ManageSetEnabled(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	var body struct {
		Enabled bool `json:"enabled"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	camp, err := a.Campaigns.SetEnabled(r.Context(), kind, id, body.Enabled)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"campaign": camp})
}

func (a *CupCampaignAPI) ManageDelete(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	if err := a.Campaigns.DeleteCampaign(r.Context(), kind, id); err != nil {
		if errors.Is(err, store.ErrCupCampaignInUse) {
			a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_in_use")
			return
		}
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (a *CupCampaignAPI) ManagePut(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	var body store.CupCampaign
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	body.EntityKind = kind
	body.EntityID = id
	var prev *store.CupCampaign
	if kind == store.CompetitionEntityTournament {
		prevCamp, prevErr := a.Campaigns.GetByEntity(r.Context(), kind, id)
		if prevErr != nil && !errors.Is(prevErr, store.ErrCupCampaignNotFound) {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		prev = prevCamp
		if prev != nil {
			cycle, cycleErr := a.Campaigns.NextOfficialHoldCycle(r.Context(), id)
			if cycleErr != nil {
				a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
				return
			}
			_, _, _, _, held, captured, released, holdErr := a.Campaigns.CommissionHold(r.Context(), kind, id, cycle)
			if holdErr != nil {
				a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
				return
			}
			if held && !captured && !released && strings.TrimSpace(prev.SponsorUserID) != strings.TrimSpace(body.SponsorUserID) {
				a.writeChromeErr(w, r, http.StatusConflict, "err_prize_hold")
				return
			}
		}
	}
	camp, err := a.Campaigns.Upsert(r.Context(), body)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
		return
	}
	if kind == store.CompetitionEntityTournament {
		if camp != nil && camp.Enabled {
			if err := a.maybeHoldOfficialCommission(r, camp); err != nil {
				started, startErr := officialCupStarted(r.Context(), a, id)
				if startErr != nil {
					a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
					return
				}
				if !started {
					body.Enabled = false
					if _, restoreErr := a.Campaigns.Upsert(r.Context(), body); restoreErr != nil {
						a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
						return
					}
					if relErr := releaseCampaignCommission(r.Context(), a, kind, id, 0); relErr != nil {
						a.writeChromeErr(w, r, http.StatusConflict, "err_prize_hold")
						return
					}
				} else if prev != nil {
					if _, restoreErr := a.Campaigns.Upsert(r.Context(), *prev); restoreErr != nil {
						a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
						return
					}
				} else {
					body.Enabled = false
					if _, restoreErr := a.Campaigns.Upsert(r.Context(), body); restoreErr != nil {
						a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
						return
					}
				}
				a.writeChromeErr(w, r, http.StatusPaymentRequired, "err_prize_hold")
				return
			}
		} else {
			started, startErr := officialCupStarted(r.Context(), a, id)
			if startErr != nil {
				a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
				return
			}
			if !started {
				if err := releaseCampaignCommission(r.Context(), a, kind, id, 0); err != nil {
					a.writeChromeErr(w, r, http.StatusConflict, "err_prize_hold")
					return
				}
			}
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"campaign": camp})
}

func officialTournamentPrize(t *store.Tournament) (prize float64, cur string) {
	if t == nil {
		return 0, ""
	}
	cur = store.TournamentCashCurrency(t)
	if t.PrizePool != nil {
		switch v := t.PrizePool["total"].(type) {
		case float64:
			prize = payments.RoundMoney2(v)
		case int:
			prize = payments.RoundMoney2(float64(v))
		}
		if c, ok := t.PrizePool["currency"].(string); ok && strings.TrimSpace(c) != "" {
			cur = strings.ToUpper(strings.TrimSpace(c))
		}
	}
	return prize, cur
}

func (a *CupCampaignAPI) maybeHoldOfficialCommission(r *http.Request, camp *store.CupCampaign) error {
	return a.maybeHoldOfficialCommissionCtx(r.Context(), camp)
}

func (a *CupCampaignAPI) maybeHoldOfficialCommissionCtx(ctx context.Context, camp *store.CupCampaign) error {
	if camp == nil || !camp.Enabled || strings.TrimSpace(camp.SponsorUserID) == "" || a.Tourneys == nil {
		return nil
	}
	if a.Flags == nil || !a.Flags.Get(ctx).CupCampaignEnabled {
		return nil
	}
	t, err := a.Tourneys.Get(ctx, camp.EntityID)
	if err != nil || t == nil {
		return err
	}
	prize, cur := officialTournamentPrize(t)
	if prize <= 0 || cur == "" {
		return nil
	}
	if a.Payments == nil || a.DB == nil || !a.DB.Ready() {
		return fmt.Errorf("payments unavailable for official sponsor prize hold")
	}
	cfg, err := a.Campaigns.Settings(ctx)
	if err != nil {
		return err
	}
	commissionOn := a.Flags.Get(ctx).OfficialSponsorPrizeCommissionEnabled
	commission, _ := payments.SplitPrizeCommission(prize, cfg.OfficialPrizeCommissionPercent)
	if !commissionOn {
		commission = 0
	}
	tx, err := a.DB.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	cycle, cycleErr := a.Campaigns.NextOfficialHoldCycle(ctx, camp.EntityID)
	if cycleErr != nil {
		return cycleErr
	}
	_, _, _, _, held, captured, released, holdErr := a.Campaigns.CommissionHold(ctx, store.CompetitionEntityTournament, camp.EntityID, cycle)
	if holdErr != nil {
		return holdErr
	}
	if captured {
		return nil
	}
	if held && !released {
		return nil
	}
	if err := a.Payments.HoldOfficialSponsorPrizeTx(ctx, tx, camp.SponsorUserID, camp.EntityID, prize, cur, cycle); err != nil {
		return err
	}
	if commission > 0 {
		if err := a.Payments.HoldPrizeCommissionTx(ctx, tx, camp.SponsorUserID, store.CompetitionEntityTournament, camp.EntityID, commission, cur, cycle); err != nil {
			return err
		}
	}
	pct := 0.0
	if commission > 0 {
		pct = cfg.OfficialPrizeCommissionPercent
	}
	if err := a.Campaigns.RecordCommissionTx(ctx, tx, store.CompetitionEntityTournament, camp.EntityID, camp.SponsorUserID, prize, pct, commission, cur, cycle); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (a *CupCampaignAPI) HoldOfficialCampaignPrize(ctx context.Context, entityID string) error {
	if a == nil || a.Campaigns == nil {
		return nil
	}
	camp, err := a.Campaigns.GetByEntity(ctx, store.CompetitionEntityTournament, entityID)
	if errors.Is(err, store.ErrCupCampaignNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	return a.maybeHoldOfficialCommissionCtx(ctx, camp)
}

func (a *CupCampaignAPI) ManageOffer(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	camp, err := a.Campaigns.EnsureDraft(r.Context(), kind, id)
	if err != nil || camp == nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	raw, err := io.ReadAll(r.Body)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
		return
	}
	var present map[string]json.RawMessage
	if err := json.Unmarshal(raw, &present); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
		return
	}
	if _, ok := present["one_per_player"]; !ok {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
		return
	}
	if _, ok := present["active"]; !ok {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
		return
	}
	var body store.CupCampaignOffer
	if err := json.Unmarshal(raw, &body); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
		return
	}
	body.CampaignID = camp.ID
	offer, err := a.Campaigns.UpsertOffer(r.Context(), body)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"offer": offer})
}

func (a *CupCampaignAPI) ManageFlash(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	camp, err := a.Campaigns.EnsureDraft(r.Context(), kind, id)
	if err != nil || camp == nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	raw, err := io.ReadAll(r.Body)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	var present map[string]json.RawMessage
	if err := json.Unmarshal(raw, &present); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	if _, ok := present["active"]; !ok {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	var body store.CupCampaignFlash
	if err := json.Unmarshal(raw, &body); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	body.CampaignID = camp.ID
	if err := a.Campaigns.UpsertFlash(r.Context(), body); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	flash, err := a.Campaigns.ListFlash(r.Context(), camp.ID)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"flash": flash})
}

func (a *CupCampaignAPI) DeleteOffer(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	offerID := strings.TrimSpace(chi.URLParam(r, "offerId"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	camp, err := a.Campaigns.EnsureDraft(r.Context(), kind, id)
	if err != nil || camp == nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	if err := a.Campaigns.DeleteOffer(r.Context(), camp.ID, offerID); err != nil {
		if errors.Is(err, store.ErrCupCampaignInUse) {
			a.writeChromeErr(w, r, http.StatusConflict, "err_offer_in_use")
			return
		}
		if errors.Is(err, store.ErrCupCampaignNotFound) {
			a.writeChromeErr(w, r, http.StatusNotFound, "err_offer_invalid")
			return
		}
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (a *CupCampaignAPI) DeleteFlash(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	flashID := strings.TrimSpace(chi.URLParam(r, "flashId"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	camp, err := a.Campaigns.EnsureDraft(r.Context(), kind, id)
	if err != nil || camp == nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	if err := a.Campaigns.DeleteFlash(r.Context(), camp.ID, flashID); err != nil {
		if errors.Is(err, store.ErrCupCampaignNotFound) {
			a.writeChromeErr(w, r, http.StatusNotFound, "save_failed")
			return
		}
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	flash, err := a.Campaigns.ListFlash(r.Context(), camp.ID)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"flash": flash})
}

func (a *CupCampaignAPI) UploadSponsorLogo(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	userID := auth.UserIDFromContext(r.Context())
	if strings.TrimSpace(userID) == "" {
		a.writeChromeErr(w, r, http.StatusUnauthorized, "err_forbidden")
		return
	}
	if a.Avatars == nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	if err := r.ParseMultipartForm(8 << 20); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	defer file.Close()
	data, err := io.ReadAll(file)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	url, err := a.Avatars.UploadTournamentPrizeImage(userID, header.Filename, header.Header.Get("Content-Type"), data)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	camp, err := a.Campaigns.SetSponsorLogoURL(r.Context(), kind, id, url)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusInternalServerError, "save_failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"campaign": camp})
}

func (a *CupCampaignAPI) ClearSponsorLogo(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	camp, err := a.Campaigns.SetSponsorLogoURL(r.Context(), kind, id, "")
	if err != nil {
		a.writeChromeErr(w, r, http.StatusInternalServerError, "save_failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"campaign": camp})
}

func (a *CupCampaignAPI) ManageAdjust(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(chi.URLParam(r, "kind"))
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if !a.canManage(r, kind, id) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	camp, err := a.Campaigns.GetByEntity(r.Context(), kind, id)
	if err != nil || camp == nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "unavailable")
		return
	}
	var body struct {
		UserID string `json:"user_id"`
		Delta  int    `json:"delta"`
		Reason string `json:"reason"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	if err := a.Campaigns.AdjustPoints(r.Context(), camp.ID, strings.TrimSpace(body.UserID), body.Delta, body.Reason); err != nil {
		if errors.Is(err, store.ErrCupCampaignPoints) {
			a.writeChromeErr(w, r, http.StatusConflict, "err_points")
			return
		}
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (a *CupCampaignAPI) Lookup(w http.ResponseWriter, r *http.Request) {
	code := strings.TrimSpace(r.URL.Query().Get("code"))
	if code == "" {
		var body struct {
			Code string `json:"code"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		code = body.Code
	}
	if strings.TrimSpace(code) == "" {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_code")
		return
	}
	pass, err := a.Campaigns.GetPassByCode(r.Context(), code)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "redeem_missing")
		return
	}
	if !a.canManage(r, pass.EntityKind, pass.EntityID) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"pass": pass})
}

func (a *CupCampaignAPI) Redeem(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Code string `json:"code"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	if strings.TrimSpace(body.Code) == "" {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_code")
		return
	}
	pass, err := a.Campaigns.GetPassByCode(r.Context(), body.Code)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "redeem_missing")
		return
	}
	if !a.canManage(r, pass.EntityKind, pass.EntityID) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	used, err := a.Campaigns.MarkUsed(r.Context(), body.Code, auth.UserIDFromContext(r.Context()))
	if errors.Is(err, store.ErrCupPassUsed) {
		a.writeChromeErr(w, r, http.StatusConflict, "redeem_used")
		return
	}
	if errors.Is(err, store.ErrCupPassExpired) {
		a.writeChromeErr(w, r, http.StatusConflict, "redeem_expired")
		return
	}
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"pass": used})
}

func (a *CupCampaignAPI) Expire(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Code string `json:"code"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	if strings.TrimSpace(body.Code) == "" {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_code")
		return
	}
	pass, err := a.Campaigns.GetPassByCode(r.Context(), body.Code)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "redeem_missing")
		return
	}
	if !a.canManage(r, pass.EntityKind, pass.EntityID) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	expired, err := a.Campaigns.ExpirePass(r.Context(), body.Code, auth.UserIDFromContext(r.Context()))
	if errors.Is(err, store.ErrCupPassUsed) {
		a.writeChromeErr(w, r, http.StatusConflict, "redeem_used")
		return
	}
	if errors.Is(err, store.ErrCupPassExpired) {
		a.writeChromeErr(w, r, http.StatusConflict, "redeem_expired")
		return
	}
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"pass": expired})
}

func (a *CupCampaignAPI) Reverse(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Code   string `json:"code"`
		Reason string `json:"reason"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	if strings.TrimSpace(body.Code) == "" {
		a.writeChromeErr(w, r, http.StatusBadRequest, "err_code")
		return
	}
	if strings.TrimSpace(body.Reason) == "" {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	pass, err := a.Campaigns.GetPassByCode(r.Context(), body.Code)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "redeem_missing")
		return
	}
	if !a.canManage(r, pass.EntityKind, pass.EntityID) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	restored, err := a.Campaigns.ReversePass(r.Context(), body.Code, auth.UserIDFromContext(r.Context()), body.Reason)
	if errors.Is(err, store.ErrCupPassExpired) {
		a.writeChromeErr(w, r, http.StatusConflict, "redeem_expired")
		return
	}
	if err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"pass": restored})
}

func (a *CupCampaignAPI) PlayerPass(w http.ResponseWriter, r *http.Request) {
	code := strings.TrimSpace(chi.URLParam(r, "code"))
	pass, err := a.Campaigns.GetPassByCode(r.Context(), code)
	if err != nil {
		a.writeChromeErr(w, r, http.StatusNotFound, "redeem_missing")
		return
	}
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" || (uid != pass.UserID && !a.canManage(r, pass.EntityKind, pass.EntityID)) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"pass": pass, "chrome": a.chrome(r)})
}

func (a *CupCampaignAPI) PassQR(w http.ResponseWriter, r *http.Request) {
	code := strings.TrimSpace(chi.URLParam(r, "code"))
	pass, err := a.Campaigns.GetPassByCode(r.Context(), code)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	uid := strings.TrimSpace(auth.UserIDFromContext(r.Context()))
	if uid == "" || (uid != pass.UserID && !a.canManage(r, pass.EntityKind, pass.EntityID)) {
		a.writeChromeErr(w, r, http.StatusForbidden, "err_forbidden")
		return
	}
	if !a.platformOn(r) {
		a.writeChromeErr(w, r, http.StatusConflict, "err_campaign_off")
		return
	}
	cfg, err := a.Campaigns.Settings(r.Context())
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	pngBytes, err := encodeJoinQRPNGLogo(pass.Code, 512, a.Campaigns.CampaignSponsorLogo(r.Context(), pass.EntityKind, pass.EntityID))
	if err != nil {
		a.writeChromeErr(w, r, http.StatusInternalServerError, "unavailable")
		return
	}
	w.Header().Set("Content-Type", "image/png")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`inline; filename="%s%s.png"`, cfg.QRFilenamePrefix, pass.Code))
	_, _ = w.Write(pngBytes)
}

func paginationMeta(params pagination.Params, total, skipCap int, labels pagination.Labels) pagination.Meta {
	return pagination.BuildMeta(params, total, skipCap, labels)
}

func (a *CupCampaignAPI) ConsoleList(w http.ResponseWriter, r *http.Request) {
	cfg, err := a.Campaigns.Settings(r.Context())
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	skipRaw := strings.TrimSpace(r.URL.Query().Get("skip"))
	limitRaw := strings.TrimSpace(r.URL.Query().Get("limit"))
	if skipRaw == "" && limitRaw == "" {
		list, listErr := a.Campaigns.ListCampaigns(r.Context())
		if listErr != nil {
			a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{
			"campaigns":        list,
			"settings":         cfg,
			"chrome":           a.chrome(r),
			"platform_enabled": a.platformOn(r),
		})
		return
	}
	params, labels, skipCap, ok := parseListPagination(w, r, a.Settings)
	if !ok {
		return
	}
	list, total, listErr := a.Campaigns.ListCampaignsPaged(r.Context(), store.CupCampaignListFilter{
		Q:       strings.TrimSpace(r.URL.Query().Get("q")),
		Kind:    strings.TrimSpace(r.URL.Query().Get("kind")),
		Enabled: parseEnabledFilter(r.URL.Query().Get("enabled")),
		Skip:    params.Skip,
		Limit:   params.Limit,
	})
	if listErr != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"campaigns":        list,
		"settings":         cfg,
		"chrome":           a.chrome(r),
		"platform_enabled": a.platformOn(r),
		"meta":             pagination.BuildMeta(params, total, skipCap, labels),
	})
}

func (a *CupCampaignAPI) ConsolePutSettings(w http.ResponseWriter, r *http.Request) {
	var body store.CupCampaignSettings
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	if err := a.Campaigns.SaveSettings(r.Context(), body); err != nil {
		a.writeChromeErr(w, r, http.StatusBadRequest, "save_failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"settings": body})
}

func (a *CupCampaignAPI) PrizeQuote(w http.ResponseWriter, r *http.Request) {
	kind := strings.TrimSpace(r.URL.Query().Get("kind"))
	prize := 0.0
	if raw := strings.TrimSpace(r.URL.Query().Get("prize")); raw != "" {
		parsed, parseErr := strconv.ParseFloat(raw, 64)
		if parseErr != nil || parsed < 0 {
			a.writeChromeErr(w, r, http.StatusBadRequest, "err_offer_invalid")
			return
		}
		prize = parsed
	} else if kind == store.CompetitionEntityTournament && a.Tourneys != nil {
		if id := strings.TrimSpace(r.URL.Query().Get("id")); id != "" {
			t, getErr := a.Tourneys.Get(r.Context(), id)
			if getErr != nil || t == nil {
				a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
				return
			}
			prize, _ = officialTournamentPrize(t)
		}
	}
	cfg, err := a.Campaigns.Settings(r.Context())
	if err != nil {
		a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
		return
	}
	on := false
	pct := 0.0
	if kind == store.CompetitionEntityTournament {
		on = a.platformOn(r) && a.Flags != nil && a.Flags.Get(r.Context()).OfficialSponsorPrizeCommissionEnabled
		pct = cfg.OfficialPrizeCommissionPercent
	} else {
		on = a.Flags != nil && a.Flags.Get(r.Context()).CommunityHostPrizeCommissionEnabled
		pct = cfg.CommunityPrizeCommissionPercent
	}
	commission, total := 0.0, payments.RoundMoney2(prize)
	sponsorFunds := false
	if kind == store.CompetitionEntityTournament {
		campaignOn := strings.EqualFold(strings.TrimSpace(r.URL.Query().Get("enabled")), "true")
		sponsor := strings.TrimSpace(r.URL.Query().Get("sponsor"))
		if id := strings.TrimSpace(r.URL.Query().Get("id")); id != "" {
			camp, campErr := a.Campaigns.GetByEntity(r.Context(), store.CompetitionEntityTournament, id)
			if campErr != nil && !errors.Is(campErr, store.ErrCupCampaignNotFound) {
				a.writeChromeErr(w, r, http.StatusServiceUnavailable, "unavailable")
				return
			}
			if campErr == nil && camp != nil && camp.Enabled {
				campaignOn = true
				if sponsor == "" {
					sponsor = strings.TrimSpace(camp.SponsorUserID)
				}
			}
		}
		sponsorFunds = a.platformOn(r) && campaignOn && sponsor != ""
		if !sponsorFunds {
			on = false
		}
	} else {
		sponsorFunds = prize > 0
	}
	if on && prize > 0 && sponsorFunds {
		commission, total = payments.SplitPrizeCommission(prize, pct)
	}
	if !on {
		total = payments.RoundMoney2(prize)
		commission = 0
		pct = 0
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"enabled":            on,
		"sponsor_funds":      sponsorFunds,
		"prize":              payments.RoundMoney2(prize),
		"commission_percent": pct,
		"commission":         commission,
		"you_pay":            total,
		"players_receive":    payments.RoundMoney2(prize),
		"chrome":             a.chrome(r),
	})
}

func recordCampaignWinFromGame(ctx context.Context, api *CupCampaignAPI, kind, entityID, gameID, winnerID, playerA, playerB string, isDraw, resign, forfeit bool, moveCount int) {
	if api == nil || api.Campaigns == nil || api.Flags == nil {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if !api.Flags.Get(ctx).CupCampaignEnabled {
		return
	}
	if strings.TrimSpace(winnerID) == "" || isDraw {
		return
	}
	opp := playerB
	if winnerID == playerB {
		opp = playerA
	}
	_ = api.Campaigns.RecordWin(ctx, store.CampaignWinInput{
		GameID: gameID, EntityKind: kind, EntityID: entityID, UserID: winnerID, OpponentID: opp,
		MoveCount: moveCount, Resign: resign, Draw: isDraw, Forfeit: forfeit,
	})
}

func finishCampaignCup(ctx context.Context, api *CupCampaignAPI, kind, entityID string, userIDs []string) {
	if api == nil || api.Campaigns == nil || api.Flags == nil || !api.Flags.Get(ctx).CupCampaignEnabled {
		return
	}
	for _, uid := range userIDs {
		uid = strings.TrimSpace(uid)
		if uid == "" {
			continue
		}
		_ = api.Campaigns.RecordFinish(ctx, kind, entityID, uid)
	}
}

func resolveHoldCycle(ctx context.Context, api *CupCampaignAPI, kind, entityID string, cycle int) (int, error) {
	if api == nil || api.Campaigns == nil {
		return cycle, nil
	}
	if kind == store.CompetitionEntityTournament {
		latest, held, captured, released, err := api.Campaigns.LatestCommissionCycle(ctx, kind, entityID)
		if err != nil {
			return 0, err
		}
		if latest < 1 || !held || captured || released {
			return 0, nil
		}
		return latest, nil
	}
	if cycle < 1 {
		return 1, nil
	}
	return cycle, nil
}

func captureCampaignCommission(ctx context.Context, api *CupCampaignAPI, kind, entityID string, cycle int) {
	if api == nil || api.Campaigns == nil || api.Payments == nil || api.DB == nil || !api.DB.Ready() {
		return
	}
	resolved, cycleErr := resolveHoldCycle(ctx, api, kind, entityID, cycle)
	if cycleErr != nil || resolved < 1 {
		return
	}
	cycle = resolved
	if err := captureOfficialSponsorPrize(ctx, api, kind, entityID, cycle); err != nil {
		return
	}
	payer, amount, currency, held, captured, released, err := api.Campaigns.CommissionRow(ctx, kind, entityID, cycle)
	if err != nil || !held || captured || released || payer == "" {
		return
	}
	if amount > 0 {
		tx, beginErr := api.DB.Pool.Begin(ctx)
		if beginErr != nil {
			return
		}
		defer tx.Rollback(ctx)
		if err := api.Payments.CapturePrizeCommissionTx(ctx, tx, payer, kind, entityID, amount, currency, cycle); err != nil {
			return
		}
		if err := tx.Commit(ctx); err != nil {
			return
		}
	}
	_ = api.Campaigns.MarkCommission(ctx, kind, entityID, cycle, true, false)
}

func captureOfficialSponsorPrize(ctx context.Context, api *CupCampaignAPI, kind, entityID string, cycle int) error {
	if kind != store.CompetitionEntityTournament {
		return nil
	}
	if api == nil || api.Payments == nil || api.DB == nil || !api.DB.Ready() {
		return fmt.Errorf("payments unavailable for official sponsor prize capture")
	}
	payer, prize, currency, holdErr := officialSponsorPrizeHold(ctx, api, entityID)
	if holdErr != nil {
		return holdErr
	}
	if payer == "" || prize <= 0 || currency == "" {
		return nil
	}
	tx, err := api.DB.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := api.Payments.CaptureOfficialSponsorPrizeTx(ctx, tx, payer, entityID, prize, currency, cycle); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func officialSponsorPrizeHold(ctx context.Context, api *CupCampaignAPI, entityID string) (payer string, prize float64, currency string, err error) {
	if api == nil || api.Campaigns == nil {
		return "", 0, "", nil
	}
	cycle, cycleErr := resolveHoldCycle(ctx, api, store.CompetitionEntityTournament, entityID, 0)
	if cycleErr != nil {
		return "", 0, "", cycleErr
	}
	if cycle < 1 {
		return "", 0, "", nil
	}
	payer, prize, _, currency, held, captured, released, holdErr := api.Campaigns.CommissionHold(ctx, store.CompetitionEntityTournament, entityID, cycle)
	if holdErr != nil {
		return "", 0, "", holdErr
	}
	if !held || captured || released || strings.TrimSpace(payer) == "" || prize <= 0 || strings.TrimSpace(currency) == "" {
		return "", 0, "", nil
	}
	return strings.TrimSpace(payer), prize, strings.ToUpper(strings.TrimSpace(currency)), nil
}

func ReleaseCampaignCommission(ctx context.Context, api *CupCampaignAPI, kind, entityID string, cycle int) error {
	return releaseCampaignCommission(ctx, api, kind, entityID, cycle)
}

func releaseCampaignCommission(ctx context.Context, api *CupCampaignAPI, kind, entityID string, cycle int) error {
	if api == nil || api.Campaigns == nil {
		return nil
	}
	resolved, cycleErr := resolveHoldCycle(ctx, api, kind, entityID, cycle)
	if cycleErr != nil {
		return cycleErr
	}
	if resolved < 1 {
		return nil
	}
	cycle = resolved
	if api.Payments == nil || api.DB == nil || !api.DB.Ready() {
		payer, prize, amount, _, held, captured, released, holdErr := api.Campaigns.CommissionHold(ctx, kind, entityID, cycle)
		if holdErr != nil {
			return holdErr
		}
		if held && !captured && !released && (prize > 0 || amount > 0) && strings.TrimSpace(payer) != "" {
			return fmt.Errorf("payments unavailable for prize hold release")
		}
		return nil
	}
	if err := releaseOfficialSponsorPrize(ctx, api, kind, entityID, cycle); err != nil {
		return err
	}
	payer, amount, currency, held, captured, released, err := api.Campaigns.CommissionRow(ctx, kind, entityID, cycle)
	if err != nil || !held || captured || released || payer == "" {
		return err
	}
	if amount > 0 {
		tx, beginErr := api.DB.Pool.Begin(ctx)
		if beginErr != nil {
			return beginErr
		}
		defer tx.Rollback(ctx)
		if err := api.Payments.ReleasePrizeCommissionTx(ctx, tx, payer, kind, entityID, amount, currency, cycle); err != nil {
			return err
		}
		if err := tx.Commit(ctx); err != nil {
			return err
		}
	}
	return api.Campaigns.MarkCommission(ctx, kind, entityID, cycle, false, true)
}

func releaseOfficialSponsorPrize(ctx context.Context, api *CupCampaignAPI, kind, entityID string, cycle int) error {
	if api == nil || api.Payments == nil || api.DB == nil || !api.DB.Ready() || kind != store.CompetitionEntityTournament {
		return nil
	}
	resolved, cycleErr := resolveHoldCycle(ctx, api, kind, entityID, cycle)
	if cycleErr != nil {
		return cycleErr
	}
	if resolved < 1 {
		return nil
	}
	cycle = resolved
	payer, prize, currency, holdErr := officialSponsorPrizeHold(ctx, api, entityID)
	if holdErr != nil {
		return holdErr
	}
	if payer == "" || prize <= 0 || currency == "" {
		return nil
	}
	tx, err := api.DB.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := api.Payments.ReleaseOfficialSponsorPrizeTx(ctx, tx, payer, entityID, prize, currency, cycle); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
