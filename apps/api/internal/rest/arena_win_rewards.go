package rest

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"dama/apps/api/internal/auth"
	"dama/apps/api/internal/db"
	"dama/apps/api/internal/notifications"
	"dama/apps/api/internal/pagination"
	"dama/apps/api/internal/payments"
	"dama/apps/api/internal/store"
)

type ArenaWinRewardsAPI struct {
	Rewards  *store.ArenaWinRewardStore
	Payments *payments.Service
	Settings *store.SettingsStore
	DB       *db.Handle
}

func (a *ArenaWinRewardsAPI) playerCurrency(ctx context.Context, userID, hinted string) string {
	currency := strings.ToUpper(strings.TrimSpace(hinted))
	if currency != "" {
		return currency
	}
	if a == nil || a.DB == nil || !a.DB.Ready() || strings.TrimSpace(userID) == "" {
		return ""
	}
	_ = a.DB.Pool.QueryRow(ctx, `
		SELECT currency FROM wallets WHERE user_id = $1::uuid
		ORDER BY updated_at DESC LIMIT 1`, userID).Scan(&currency)
	return strings.ToUpper(strings.TrimSpace(currency))
}

func chromeMap(raw []byte) map[string]any {
	out := map[string]any{}
	if len(raw) == 0 {
		return out
	}
	_ = json.Unmarshal(raw, &out)
	return out
}

func chromeText(m map[string]any, key string) string {
	if m == nil {
		return ""
	}
	v, _ := m[key].(string)
	return strings.TrimSpace(v)
}

func playerRewardChromeReady(m map[string]any) bool {
	for _, key := range []string{
		"unavailable", "card_title", "card_blurb", "program_off", "empty_state",
		"account_gate_label", "cup_gate_label", "wins_progress_fmt", "wins_left_fmt", "rate_fmt",
		"eligible_wins_label", "pending_cup_label", "pending_settle_label", "settled_label", "wallet_label",
		"threshold_label", "threshold_left_fmt", "withdrawal_ready", "action_join_arena",
		"action_continue_arena", "action_open_wallet", "join_href", "wallet_href",
		"continue_official_href_fmt", "continue_community_href_fmt", "lobby_title",
		"status_locked", "status_cup_gate", "status_cleared", "status_pending_settle", "status_settled",
		"status_empty", "status_off", "status_no_reward", "toast_locked_fmt", "toast_unlocked", "toast_cup_progress_fmt",
		"toast_cup_cleared", "toast_earned_fmt", "toast_cup_missed", "toast_pending_fmt",
		"toast_prize_only", "toast_reward_only_fmt", "toast_prize_and_reward_fmt",
		"toast_account_locked_finish", "toast_cash_off", "toast_budget",
		"toast_same_opponent", "toast_zero_amount",
		"toast_settled_fmt", "toast_threshold_fmt", "toast_withdraw_ready", "notify_title",
	} {
		if chromeText(m, key) == "" {
			return false
		}
	}
	return true
}

func fillFmt(fmtStr string, pairs map[string]string) string {
	out := fmtStr
	for k, v := range pairs {
		out = strings.ReplaceAll(out, "{"+k+"}", v)
	}
	return strings.TrimSpace(out)
}

func (a *ArenaWinRewardsAPI) recordAndNotify(ctx context.Context, in store.ArenaWinRewardWinInput) {
	if a == nil || a.Rewards == nil {
		return
	}
	res, err := a.Rewards.RecordWin(ctx, in)
	if err != nil {
		log.Printf("arena win reward record: %v", err)
		return
	}
	if !res.Counted || !res.ProgramEnabled || a.DB == nil || !a.DB.Ready() {
		return
	}
	if res.LateLiveWin {
		defer a.notifyFinishedCup(ctx, in.EntityKind, in.EntityID)
	}
	raw, err := a.Rewards.ChromeJSON(ctx)
	if err != nil {
		return
	}
	chrome := chromeMap(raw)
	if !playerRewardChromeReady(chrome) {
		return
	}
	msg := ""
	switch res.MessageKey {
	case "locked":
		msg = fillFmt(chromeText(chrome, "toast_locked_fmt"), map[string]string{
			"left": fmt.Sprintf("%d", res.Left),
			"done": fmt.Sprintf("%d", res.AccountWins),
			"need": fmt.Sprintf("%d", res.AccountUnlock),
		})
	case "unlocked":
		msg = chromeText(chrome, "toast_unlocked")
	case "cup_progress":
		msg = fillFmt(chromeText(chrome, "toast_cup_progress_fmt"), map[string]string{
			"left": fmt.Sprintf("%d", res.Left),
			"done": fmt.Sprintf("%d", res.CupWins),
			"need": fmt.Sprintf("%d", res.CupGate),
		})
	case "cup_cleared":
		msg = chromeText(chrome, "toast_cup_cleared")
	case "earned":
		currency := a.playerCurrency(ctx, in.UserID, "")
		arenaFormat := ""
		if a.Settings != nil {
			arenaFormat = strings.TrimSpace(a.Settings.ClientEnums().HostedEventArenaFormat)
		}
		sum, _ := a.Rewards.PlayerSummary(ctx, in.UserID, currency, arenaFormat, in.EntityKind, in.EntityID)
		toastCurrency := strings.TrimSpace(sum.Currency)
		if toastCurrency == "" {
			toastCurrency = currency
		}
		if toastCurrency == "" {
			return
		}
		if sum.PendingCupAmount <= 0 {
			msg = chromeText(chrome, "toast_cup_cleared")
		} else {
			msg = fillFmt(chromeText(chrome, "toast_earned_fmt"), map[string]string{
				"amount":   fmt.Sprintf("%.2f", sum.PendingCupAmount),
				"currency": toastCurrency,
			})
		}
	}
	if msg == "" {
		return
	}
	notifications.EmitPlayer(ctx, a.DB.Pool, in.UserID, notifications.KindPlayerArenaWinReward,
		"arena_win_reward:"+in.GameID+":"+in.UserID, in.EntityID, msg)
}

func persistArenaBoardEnd(api *ArenaWinRewardsAPI, in store.ArenaWinRewardBoardEnd) {
	if api == nil || api.Rewards == nil {
		return
	}
	var last error
	for i := 0; i < 3; i++ {
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		last = api.Rewards.RememberBoardEnd(ctx, in)
		cancel()
		if last == nil {
			return
		}
	}
	if last != nil {
		log.Printf("arena win reward board end: game=%s err=%v", strings.TrimSpace(in.GameID), last)
	}
}

func recordArenaWinFromGame(
	ctx context.Context,
	api *ArenaWinRewardsAPI,
	kind, entityID, gameID, winnerID, playerA, playerB string,
	isDraw, resign, forfeit bool,
	moveCount int,
	boardEndedAt time.Time,
) {
	endReason := ""
	if resign {
		endReason = store.StopEndReasonResign
	} else if forfeit {
		endReason = "forfeit"
	}
	persistArenaBoardEnd(api, store.ArenaWinRewardBoardEnd{
		GameID: gameID, EndedAt: boardEndedAt, WinnerID: winnerID, IsDraw: isDraw,
		MoveCount: moveCount, EndReason: endReason, Forfeit: forfeit,
	})
	if api == nil || strings.TrimSpace(winnerID) == "" || isDraw {
		return
	}
	opp := playerB
	if winnerID == playerB {
		opp = playerA
	}
	api.recordAndNotify(ctx, store.ArenaWinRewardWinInput{
		GameID: gameID, EntityKind: kind, EntityID: entityID, UserID: winnerID, OpponentID: opp,
		MoveCount: moveCount, Forfeit: forfeit, Resign: resign, Draw: isDraw, BoardEndedAt: boardEndedAt.UTC(),
	})
}

func (a *ArenaWinRewardsAPI) finishCup(ctx context.Context, kind, id string) {
	if a == nil || a.Rewards == nil || a.Settings == nil {
		return
	}
	arenaFormat := strings.TrimSpace(a.Settings.ClientEnums().HostedEventArenaFormat)
	if arenaFormat == "" {
		return
	}
	if err := a.Rewards.EnsureCupRules(ctx, kind, id); err != nil {
		log.Printf("arena win reward cup rules: kind=%s id=%s err=%v", kind, id, err)
		return
	}
	if err := a.Rewards.CreatePendingForFinishedCup(ctx, kind, id, arenaFormat); err != nil {
		log.Printf("arena win reward pending: kind=%s id=%s err=%v", kind, id, err)
		return
	}
	a.notifyFinishedCup(ctx, kind, id)
}

func (a *ArenaWinRewardsAPI) notifyFinishedCup(ctx context.Context, kind, id string) {
	if a == nil || a.Rewards == nil || a.DB == nil || !a.DB.Ready() {
		return
	}
	cfg, err := a.Rewards.LoadSettings(ctx)
	if err != nil || !cfg.Enabled {
		return
	}
	if snap, serr := a.Rewards.LoadCupRules(ctx, kind, id); serr == nil {
		cfg = snap
	}
	raw, err := a.Rewards.ChromeJSON(ctx)
	if err != nil {
		return
	}
	chrome := chromeMap(raw)
	if !playerRewardChromeReady(chrome) {
		return
	}
	rows, err := a.Rewards.ListPayoutsForCup(ctx, kind, id)
	if err != nil {
		return
	}
	if len(rows) == 0 {
		ready, rerr := a.Rewards.CupRewardFinishReady(ctx, kind, id)
		if rerr != nil || !ready {
			return
		}
	}
	prizeUsers, _ := a.Rewards.PrizeShareUsers(ctx, kind, id)
	notified := map[string]struct{}{}
	for _, p := range rows {
		msg := ""
		if p.Status == store.ArenaWinRewardStatusSkipped && p.SkipReason == "cup_gate" {
			msg = chromeText(chrome, "toast_cup_missed")
		} else if p.Status == store.ArenaWinRewardStatusSkipped &&
			(p.SkipReason == "prize_share" || p.SkipReason == "podium_prize_only") {
			msg = chromeText(chrome, "toast_prize_only")
		} else if p.Status == store.ArenaWinRewardStatusSkipped && p.SkipReason == "account_locked" {
			msg = chromeText(chrome, "toast_account_locked_finish")
		} else if p.Status == store.ArenaWinRewardStatusSkipped && p.SkipReason == "cash_off" {
			msg = chromeText(chrome, "toast_cash_off")
		} else if p.Status == store.ArenaWinRewardStatusSkipped && p.SkipReason == "budget" {
			msg = chromeText(chrome, "toast_budget")
		} else if p.Status == store.ArenaWinRewardStatusSkipped && p.SkipReason == "same_opponent" {
			msg = chromeText(chrome, "toast_same_opponent")
		} else if p.Status == store.ArenaWinRewardStatusSkipped && p.SkipReason == "zero_amount" {
			msg = chromeText(chrome, "toast_zero_amount")
		} else if p.Status == store.ArenaWinRewardStatusPending && p.Amount > 0 {
			key := "toast_reward_only_fmt"
			if _, ok := prizeUsers[p.UserID]; ok {
				key = "toast_prize_and_reward_fmt"
			}
			msg = fillFmt(chromeText(chrome, key), map[string]string{
				"amount": fmt.Sprintf("%.2f", p.Amount), "currency": p.Currency,
			})
		}
		if msg == "" {
			continue
		}
		notified[p.UserID] = struct{}{}
		notifications.EmitPlayer(ctx, a.DB.Pool, p.UserID, notifications.KindPlayerArenaWinReward,
			"arena_win_reward_finish:"+kind+":"+id+":"+p.UserID, id, msg)
	}
	winsByUser := map[string]int{}
	if players, perr := a.Rewards.ListCupPlayers(ctx, kind, id); perr == nil {
		for _, p := range players {
			winsByUser[p.UserID] = p.Wins
		}
	}
	entrants, eerr := a.Rewards.ListCupEntrantIDs(ctx, kind, id)
	if eerr != nil {
		return
	}
	missed := chromeText(chrome, "toast_cup_missed")
	if missed == "" {
		return
	}
	for _, uid := range entrants {
		if _, ok := notified[uid]; ok {
			continue
		}
		if winsByUser[uid] >= cfg.CupGateWins {
			continue
		}
		notifications.EmitPlayer(ctx, a.DB.Pool, uid, notifications.KindPlayerArenaWinReward,
			"arena_win_reward_finish:"+kind+":"+id+":"+uid, id, missed)
	}
}

func (a *ArenaWinRewardsAPI) RepairMissingRewardRows(ctx context.Context) {
	if a == nil || a.Rewards == nil || a.Settings == nil {
		return
	}
	cfg, err := a.Rewards.LoadSettings(ctx)
	if err != nil {
		return
	}
	enums := a.Settings.ClientEnums()
	arenaFormat := strings.TrimSpace(enums.HostedEventArenaFormat)
	if missingWins, werr := a.Rewards.ListUnrecordedArenaWins(ctx, arenaFormat, enums.TournamentBracketDone, enums.HostedEventBracketDone); werr != nil {
		log.Printf("arena win reward missing wins: %v", werr)
	} else {
		for _, win := range missingWins {
			if _, err := a.Rewards.RecordWin(ctx, win); err != nil {
				log.Printf("arena win reward missing win record: game=%s err=%v", win.GameID, err)
			}
		}
	}
	if !cfg.Enabled {
		return
	}
	if missing, merr := a.Rewards.ListFinishedArenasMissingRewards(ctx, arenaFormat); merr != nil {
		log.Printf("arena win reward repair list: %v", merr)
	} else {
		for _, ref := range missing {
			a.finishCup(ctx, ref.Kind, ref.ID)
		}
	}
	if rewritable, rerr := a.Rewards.ListFinishedArenasRewritableRewards(ctx, arenaFormat); rerr != nil {
		log.Printf("arena win reward rewrite list: %v", rerr)
	} else {
		for _, ref := range rewritable {
			if err := a.Rewards.RecomputePendingForFinishedCup(ctx, ref.Kind, ref.ID, arenaFormat); err != nil {
				log.Printf("arena win reward rewrite: kind=%s id=%s err=%v", ref.Kind, ref.ID, err)
			}
		}
	}
}

func (a *ArenaWinRewardsAPI) settleDue(ctx context.Context) (due, settled, failed int) {
	if a == nil || a.Rewards == nil || a.Payments == nil || a.Settings == nil {
		return 0, 0, 0
	}
	cfg, err := a.Rewards.LoadSettings(ctx)
	if err != nil {
		return 0, 0, 0
	}
	if cfg.Enabled {
		a.RepairMissingRewardRows(ctx)
		arenaFormat := strings.TrimSpace(a.Settings.ClientEnums().HostedEventArenaFormat)
		rewritable, rerr := a.Rewards.ListFinishedArenasRewritableRewards(ctx, arenaFormat)
		if rerr != nil {
			log.Printf("arena win reward settle rewrite check: %v", rerr)
			return 0, 0, 0
		}
		if len(rewritable) > 0 {
			log.Printf("arena win reward settle held: rewritable=%d", len(rewritable))
			return 0, 0, 0
		}
		enums := a.Settings.ClientEnums()
		leftover, werr := a.Rewards.ListUnrecordedArenaWins(ctx, arenaFormat, enums.TournamentBracketDone, enums.HostedEventBracketDone)
		if werr != nil {
			log.Printf("arena win reward settle missing-win check: %v", werr)
			return 0, 0, 0
		}
		if len(leftover) > 0 {
			log.Printf("arena win reward settle held: unrecorded=%d", len(leftover))
			return 0, 0, 0
		}
	}
	openReport := strings.TrimSpace(a.Settings.ClientEnums().HostedEventReportOpenStatus)
	rows, err := a.Rewards.ListPendingDue(ctx, time.Now().UTC(), openReport)
	if err != nil {
		log.Printf("arena win reward settle list: %v", err)
		return 0, 0, 0
	}
	due = len(rows)
	raw, chromeErr := a.Rewards.ChromeJSON(ctx)
	chrome := chromeMap(raw)
	chromeReady := chromeErr == nil && playerRewardChromeReady(chrome)
	for _, p := range rows {
		live, ok, lerr := a.Rewards.LoadPendingPayout(ctx, p.ID)
		if lerr != nil {
			failed++
			continue
		}
		if !ok {
			continue
		}
		p = live
		ledgerID, creditErr := a.Payments.CreditArenaWinRewardPayout(ctx, p.UserID, p.Amount, p.Currency, p.ID)
		if creditErr != nil {
			if existing, eerr := a.Rewards.ExistingRewardLedgerID(ctx, p.ID); eerr == nil && existing != "" {
				ledgerID = existing
			} else {
				_ = a.Rewards.MarkFailed(ctx, p.ID)
				failed++
				continue
			}
		}
		if err := a.Rewards.MarkSettled(ctx, p.ID, ledgerID); err != nil {
			failed++
			continue
		}
		settled++
		msg := fillFmt(chromeText(chrome, "toast_settled_fmt"), map[string]string{
			"amount": fmt.Sprintf("%.2f", p.Amount), "currency": p.Currency,
		})
		if chromeReady && msg != "" && a.DB != nil && a.DB.Ready() && strings.TrimSpace(ledgerID) != "" {
			notifications.EmitPlayer(ctx, a.DB.Pool, p.UserID, notifications.KindPlayerArenaWinRewardSettled,
				"arena_win_reward_settled:"+p.ID, ledgerID, msg)
		}
		on, threshold, _ := a.Rewards.ThresholdForCurrency(ctx, p.Currency)
		if chromeReady && on && threshold > 0 && a.Payments != nil && a.DB != nil && a.DB.Ready() {
			bal := a.Payments.WalletBalance(ctx, p.UserID, p.Currency)
			follow := ""
			if bal < threshold {
				follow = fillFmt(chromeText(chrome, "toast_threshold_fmt"), map[string]string{
					"amount": fmt.Sprintf("%.2f", threshold-bal), "currency": p.Currency,
				})
			} else {
				follow = chromeText(chrome, "toast_withdraw_ready")
			}
			if follow != "" {
				notifications.EmitPlayer(ctx, a.DB.Pool, p.UserID, notifications.KindPlayerArenaWinRewardSettled,
					"arena_win_reward_threshold:"+p.ID, ledgerID, follow)
			}
		}
	}
	return due, settled, failed
}

func (a *ArenaWinRewardsAPI) PlayerSummary(w http.ResponseWriter, r *http.Request) {
	userID := auth.UserIDFromContext(r.Context())
	w.Header().Set("Cache-Control", "no-store")
	if userID == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}
	if a == nil || a.Rewards == nil || a.Settings == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	raw, err := a.Rewards.ChromeJSON(r.Context())
	if err != nil || len(raw) == 0 {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	if !playerRewardChromeReady(chromeMap(raw)) {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	currency := a.playerCurrency(r.Context(), userID, r.URL.Query().Get("currency"))
	sum, err := a.Rewards.PlayerSummary(
		r.Context(),
		userID,
		currency,
		a.Settings.ClientEnums().HostedEventArenaFormat,
		r.URL.Query().Get("entity_kind"),
		r.URL.Query().Get("entity_id"),
	)
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	wallet := 0.0
	if a.Payments != nil {
		walletCurrency := strings.TrimSpace(sum.Currency)
		if walletCurrency == "" {
			walletCurrency = currency
		}
		wallet = a.Payments.WalletBalance(r.Context(), userID, walletCurrency)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"chrome":         chromeMap(raw),
		"summary":        sum,
		"wallet_balance": wallet,
	})
}

func (a *ArenaWinRewardsAPI) ConsoleGet(w http.ResponseWriter, r *http.Request) {
	if a == nil || a.Rewards == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	cfg, err := a.Rewards.LoadSettings(r.Context())
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	settings, err := store.LiveArenaWinRewardSettingsMap(cfg)
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	if err := a.Rewards.AttachBudgetUsage(r.Context(), settings, cfg); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	chrome, _ := a.Rewards.ChromeJSON(r.Context())
	writeJSON(w, http.StatusOK, map[string]any{"settings": settings, "chrome": chromeMap(chrome)})
}

func (a *ArenaWinRewardsAPI) ConsolePut(w http.ResponseWriter, r *http.Request) {
	if a == nil || a.Rewards == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	raw, err := io.ReadAll(r.Body)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json"})
		return
	}
	saved, err := a.Rewards.SaveSettingsJSON(r.Context(), raw)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid settings"})
		return
	}
	settings, err := store.LiveArenaWinRewardSettingsMap(saved)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid settings"})
		return
	}
	if err := a.Rewards.AttachBudgetUsage(r.Context(), settings, saved); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid settings"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"settings": settings})
}

func (a *ArenaWinRewardsAPI) ConsolePutChrome(w http.ResponseWriter, r *http.Request) {
	if a == nil || a.Rewards == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json"})
		return
	}
	raw, err := a.Rewards.ChromeJSON(r.Context())
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	next := chromeMap(raw)
	for k, v := range body {
		k = strings.TrimSpace(k)
		if k == "" || k == "source" {
			continue
		}
		next[k] = v
	}
	if !playerRewardChromeReady(next) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid chrome"})
		return
	}
	if err := a.Rewards.SaveChrome(r.Context(), body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "save failed"})
		return
	}
	raw, _ = a.Rewards.ChromeJSON(r.Context())
	writeJSON(w, http.StatusOK, map[string]any{"chrome": chromeMap(raw)})
}

func (a *ArenaWinRewardsAPI) ConsolePayouts(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if a == nil || a.Rewards == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	status := strings.TrimSpace(r.URL.Query().Get("status"))
	if !store.ArenaWinRewardPayoutStatusOK(status) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "status invalid"})
		return
	}
	q := r.URL.Query().Get("q")
	skipRaw := strings.TrimSpace(r.URL.Query().Get("skip"))
	limitRaw := strings.TrimSpace(r.URL.Query().Get("limit"))
	// Older console clients listed the first page with q only. Keep that path working.
	if skipRaw == "" && limitRaw == "" {
		rows, _, err := a.Rewards.ListPayouts(r.Context(), q, status, 0, 100)
		if err != nil {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"items": rows})
		return
	}
	params, labels, skipCap, ok := parseListPagination(w, r, a.Settings)
	if !ok {
		return
	}
	rows, total, err := a.Rewards.ListPayouts(r.Context(), q, status, params.Skip, params.Limit)
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	if rows == nil {
		rows = []store.ArenaWinRewardPayout{}
	}
	meta := pagination.BuildMeta(params, total, skipCap, labels)
	writeJSON(w, http.StatusOK, map[string]any{"items": rows, "meta": meta})
}

func (a *ArenaWinRewardsAPI) ConsoleProgress(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if a == nil || a.Rewards == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	uid := strings.TrimSpace(r.URL.Query().Get("user_id"))
	if uid == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "user_id required"})
		return
	}
	arenaFormat := ""
	if a.Settings != nil {
		arenaFormat = strings.TrimSpace(a.Settings.ClientEnums().HostedEventArenaFormat)
	}
	out, err := a.Rewards.AccountProgress(r.Context(), uid, arenaFormat)
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "unavailable"})
		return
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *ArenaWinRewardsAPI) ConsoleSettle(w http.ResponseWriter, r *http.Request) {
	due, settled, failed := a.settleDue(r.Context())
	writeJSON(w, http.StatusOK, map[string]any{"due": due, "settled": settled, "failed": failed})
}
