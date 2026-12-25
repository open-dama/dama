package store

import (
	"encoding/json"
	"testing"
	"time"
)

func TestEligibleWinsAllAfterGate(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		CupGateWins:             10,
		CountMode:               ArenaWinRewardCountAllAfterGate,
		MaxPaidWinsPerPlayerCup: 50,
		MaxPaidWinsEnabled:      true,
		legacySafetyCaps:        true,
	}
	if got := eligibleWins(cfg, 9); got != 0 {
		t.Fatalf("below gate: got %d", got)
	}
	if got := eligibleWins(cfg, 10); got != 10 {
		t.Fatalf("all after gate: got %d", got)
	}
	if got := eligibleWins(cfg, 60); got != 50 {
		t.Fatalf("max paid wins: got %d", got)
	}
}

func TestEligibleWinsAfterGateOnly(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		CupGateWins:             10,
		CountMode:               ArenaWinRewardCountAfterGate,
		MaxPaidWinsPerPlayerCup: 50,
		MaxPaidWinsEnabled:      true,
		legacySafetyCaps:        true,
	}
	if got := eligibleWins(cfg, 10); got != 0 {
		t.Fatalf("gate win itself should not pay in after_gate: got %d", got)
	}
	if got := eligibleWins(cfg, 12); got != 2 {
		t.Fatalf("wins after gate: got %d", got)
	}
}

func TestCupGateClearedAfterGateCanHaveZeroEligible(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		CupGateWins:             10,
		CountMode:               ArenaWinRewardCountAfterGate,
		MaxPaidWinsPerPlayerCup: 50,
		MaxPaidWinsEnabled:      true,
		legacySafetyCaps:        true,
	}
	if cfg.CupGateWins > 10 {
		t.Fatal("gate should already be cleared at 10 wins")
	}
	if got := eligibleWins(cfg, 10); got != 0 {
		t.Fatalf("after_gate at the gate win must leave 0 eligible wins, got %d", got)
	}
}

func TestRateForCupTypeUsesSavedCurrencyRate(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		RateUSD:         "0.10",
		RateETB:         "1.00",
		RatePaidUSD:     "0.20",
		RatePaidETB:     "2.00",
		RateFundedUSD:   "0.10",
		RateFundedETB:   "1.00",
		RateShowcaseUSD: "0.00",
		RateShowcaseETB: "0.00",
	}
	if got := rateForCupType(cfg, "paid", "USD"); got != 0.20 {
		t.Fatalf("paid usd: got %v", got)
	}
	if got := rateForCupType(cfg, "paid", "ETB"); got != 2.00 {
		t.Fatalf("paid etb: got %v", got)
	}
	if got := rateForCupType(cfg, "showcase_free", "ETB"); got != 0 {
		t.Fatalf("showcase etb: got %v", got)
	}
}

func TestMaxRewardForCupTypeUsesSavedCurrencyCap(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		MaxRewardUSD:                "5.00",
		MaxRewardETB:                "50.00",
		MaxRewardPaidUSD:            "4.00",
		MaxRewardPaidETB:            "40.00",
		MaxRewardFundedUSD:          "3.00",
		MaxRewardFundedETB:          "30.00",
		MaxRewardShowcaseUSD:        "1.00",
		MaxRewardShowcaseETB:        "10.00",
		MaxWinsPaid:                 40,
		MaxWinsPaidEnabled:          true,
		MaxWinsFundedFree:           30,
		MaxWinsFundedEnabled:        true,
		MaxWinsShowcaseFree:         20,
		MaxWinsShowcaseEnabled:      true,
		MaxPaidWinsPerPlayerCup:     50,
		MaxPaidWinsEnabled:          true,
		legacySafetyCaps:            true,
		MaxRewardUSDEnabled:         true,
		MaxRewardETBEnabled:         true,
		MaxRewardPaidUSDEnabled:     true,
		MaxRewardPaidETBEnabled:     true,
		MaxRewardFundedUSDEnabled:   true,
		MaxRewardFundedETBEnabled:   true,
		MaxRewardShowcaseUSDEnabled: true,
		MaxRewardShowcaseETBEnabled: true,
		CupGateWins:                 10,
		CountMode:                   ArenaWinRewardCountAllAfterGate,
	}
	if got := maxRewardForCupType(cfg, "paid", "ETB"); got != 40 {
		t.Fatalf("paid etb cap: got %v", got)
	}
	if got := eligibleWinsForCupType(cfg, "funded_free", 40); got != 30 {
		t.Fatalf("funded max wins: got %d", got)
	}
}

func TestSafetyUnlimitedAndOffSkipCaps(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		CupGateWins:             10,
		CountMode:               ArenaWinRewardCountAllAfterGate,
		MaxPaidWinsPerPlayerCup: 50,
		MaxPaidWinsEnabled:      true,
		MaxPaidWinsUnlimited:    true,
		MaxWinsPaid:             40,
		MaxWinsPaidEnabled:      true,
		MaxRewardUSD:            "5.00",
		MaxRewardUSDEnabled:     true,
		MaxRewardUSDUnlimited:   true,
		MaxRewardPaidUSD:        "4.00",
		MaxRewardPaidUSDEnabled: true,
		legacySafetyCaps:        true,
	}
	if got := maxWinsForCupType(cfg, "paid"); got != 0 {
		t.Fatalf("unlimited max wins should not cap, got %d", got)
	}
	if got := maxRewardForCupType(cfg, "paid", "USD"); got != 0 {
		t.Fatalf("unlimited max reward should not cap, got %v", got)
	}
	cfg.MaxPaidWinsUnlimited = false
	cfg.MaxPaidWinsEnabled = false
	if got := maxWinsForCupType(cfg, "paid"); got != 0 {
		t.Fatalf("off max wins brake should not cap, got %d", got)
	}
	cfg.MaxPaidWinsEnabled = true
	cfg.MaxPaidWinsUnlimited = true
	if got := eligibleWins(cfg, 60); got != 60 {
		t.Fatalf("unlimited max wins should keep every counted win, got %d", got)
	}
}

func TestMissingSafetyFlagsKeepCurrentCaps(t *testing.T) {
	raw := []byte(`{
		"enabled": false,
		"account_unlock_wins": 10,
		"cup_gate_wins": 10,
		"count_mode": "all_after_gate",
		"rate_usd": "0.10",
		"rate_etb": "1.00",
		"rate_paid_usd": "0.10",
		"rate_paid_etb": "1.00",
		"rate_funded_usd": "0.10",
		"rate_funded_etb": "1.00",
		"rate_showcase_usd": "0.10",
		"rate_showcase_etb": "1.00",
		"withdrawal_threshold_usd": "10.00",
		"withdrawal_threshold_etb": "10.00",
		"budget_paid": "250.00",
		"budget_funded_free": "100.00",
		"budget_showcase_free": "0.00",
		"podium_rule": "no_share",
		"podium_paid": "no_share",
		"podium_funded_free": "no_share",
		"podium_showcase_free": "no_share",
		"max_paid_wins_per_player_cup": 50,
		"max_wins_paid": 50,
		"max_wins_funded_free": 50,
		"max_wins_showcase_free": 50,
		"max_reward_per_player_cup": "5.00",
		"max_reward_usd": "5.00",
		"max_reward_etb": "50.00",
		"max_reward_paid_usd": "5.00",
		"max_reward_paid_etb": "50.00",
		"max_reward_funded_usd": "5.00",
		"max_reward_funded_etb": "50.00",
		"max_reward_showcase_usd": "5.00",
		"max_reward_showcase_etb": "50.00",
		"same_opponent_paid_win_limit": 2,
		"min_moves": 8,
		"count_forfeit_wins": false
	}`)
	cfg, err := decodeArenaWinRewardSettings(raw)
	if err != nil {
		t.Fatal(err)
	}
	if !cfg.MaxPaidWinsEnabled || cfg.MaxPaidWinsUnlimited {
		t.Fatal("missing max wins flags must keep the current limited brake")
	}
	if got := maxWinsForCupType(cfg, "paid"); got != 50 {
		t.Fatalf("current paid max wins: got %d", got)
	}
	if got := maxRewardForCupType(cfg, "paid", "ETB"); got != 50 {
		t.Fatalf("current paid etb cap: got %v", got)
	}
	if !cfg.SameOpponentEnabled || cfg.SameOpponentUnlimited || cfg.SameOpponentPaidWinLimit != 2 {
		t.Fatal("missing same opponent flags must keep the current limit")
	}
	if !cfg.MinMovesEnabled || cfg.MinMovesUnlimited || cfg.MinMoves != 8 {
		t.Fatal("missing min moves flags must keep the current floor")
	}
	if !cfg.BudgetPaidEnabled || cfg.BudgetPaidUnlimited || cfg.BudgetPaid != "250.00" {
		t.Fatal("missing paid budget flags must keep the current limited budget")
	}
	if cupTypePaysCash(cfg, "showcase_free") {
		t.Fatal("missing showcase budget flags must keep a zero budget unpaid")
	}
	if !cfg.legacySafetyCaps {
		t.Fatal("old snapshots with Safety cap keys must keep the legacy payout shape")
	}
}

func TestValidateRejectsMissingMoney(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		AccountUnlockWins:      10,
		CupGateWins:            10,
		CountMode:              ArenaWinRewardCountAllAfterGate,
		PodiumRule:             ArenaWinRewardPodiumNoShare,
		PodiumPaid:             ArenaWinRewardPodiumNoShare,
		PodiumFundedFree:       ArenaWinRewardPodiumNoShare,
		PodiumShowcaseFree:     ArenaWinRewardPodiumNoShare,
		MaxWinsPaid:            50,
		MaxWinsPaidEnabled:     true,
		MaxWinsFundedFree:      50,
		MaxWinsFundedEnabled:   true,
		MaxWinsShowcaseFree:    50,
		MaxWinsShowcaseEnabled: true,
		RateUSD:                "0.10",
		RateETB:                "1.00",
		RatePaidUSD:            "0.10",
		RatePaidETB:            "1.00",
		RateFundedUSD:          "0.10",
		RateFundedETB:          "1.00",
		RateShowcaseUSD:        "0.10",
		RateShowcaseETB:        "1.00",
		WithdrawalThresholdUSD: "10.00",
		WithdrawalThresholdETB: "10.00",
		BudgetPaid:             "250.00",
		BudgetFundedFree:       "100.00",
		BudgetShowcaseFree:     "0.00",
		MaxRewardPaidUSD:       "5.00",
		MaxRewardPaidETB:       "",
		MaxRewardFundedUSD:     "5.00",
		MaxRewardFundedETB:     "50.00",
		MaxRewardShowcaseUSD:   "5.00",
		MaxRewardShowcaseETB:   "50.00",
	}
	if err := validateArenaWinRewardSettings(cfg); err == nil {
		t.Fatal("expected missing max_reward_paid_etb to fail")
	}
}

func TestRewardMustWaitForPrizeFreeze(t *testing.T) {
	if !rewardMustWaitForPrizeFreeze(true, false) {
		t.Fatal("a cash-prize Arena should wait until the prize pot is frozen")
	}
	if rewardMustWaitForPrizeFreeze(true, true) {
		t.Fatal("a frozen cash-prize Arena should not keep waiting for freeze")
	}
	if rewardMustWaitForPrizeFreeze(false, false) {
		t.Fatal("a paid Arena with no cash prize should write win rewards after finish")
	}
}

func TestRewardMustWaitForPrizeRows(t *testing.T) {
	if rewardMustWaitForPrizeRows(0, false, 100, true) != true {
		t.Fatal("should wait while prize escrow can still write rows")
	}
	if rewardMustWaitForPrizeRows(0, false, 100, false) {
		t.Fatal("should not wait forever when prize escrow cannot write rows")
	}
	if rewardMustWaitForPrizeRows(2, false, 100, true) {
		t.Fatal("existing prize rows should not wait")
	}
	if rewardMustWaitForPrizeRows(0, true, 100, true) {
		t.Fatal("open dispute window should not wait")
	}
	if rewardMustWaitForPrizeRows(0, false, 0, true) {
		t.Fatal("zero frozen pot should not wait")
	}
}

func TestRewardWinEndedWhileCupLive(t *testing.T) {
	finished := time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC)
	if !rewardWinEndedWhileCupLive(&finished, finished.Add(-time.Second)) {
		t.Fatal("a board that ended while the Arena was live should still count")
	}
	if rewardWinEndedWhileCupLive(&finished, finished.Add(time.Second)) {
		t.Fatal("a board that ended after the Arena finished must not count")
	}
	if rewardWinEndedWhileCupLive(&finished, time.Time{}) {
		t.Fatal("a missing board end time must not count after finish")
	}
}

func TestShowcaseCashRequiresPostedBudget(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		ShowcaseFreeEnabled:   true,
		BudgetShowcaseFree:    "0.00",
		BudgetShowcaseEnabled: true,
		PaidEnabled:           true,
		BudgetPaid:            "250.00",
		BudgetPaidEnabled:     true,
	}
	if cupTypePaysCash(cfg, "showcase_free") {
		t.Fatal("showcase cash with a zero budget must stay unpaid")
	}
	cfg.BudgetShowcaseFree = "25.00"
	if !cupTypePaysCash(cfg, "showcase_free") {
		t.Fatal("showcase cash with a posted budget should pay")
	}
	if !cupTypePaysCash(cfg, "paid") {
		t.Fatal("paid cash should stay on")
	}
	cfg.BudgetPaid = "0.00"
	if cupTypePaysCash(cfg, "paid") {
		t.Fatal("paid cash with a zero budget must stay unpaid")
	}
	cfg.FundedFreeEnabled = true
	cfg.BudgetFundedFree = "0.00"
	cfg.BudgetFundedEnabled = true
	if cupTypePaysCash(cfg, "funded_free") {
		t.Fatal("funded free cash with a zero budget must stay unpaid")
	}
	cfg.BudgetFundedFree = "100.00"
	if !cupTypePaysCash(cfg, "funded_free") {
		t.Fatal("funded free cash with a posted budget should pay")
	}
	cfg.BudgetShowcaseFree = "0.00"
	cfg.BudgetShowcaseUnlimited = true
	if !cupTypePaysCash(cfg, "showcase_free") {
		t.Fatal("showcase cash with Unlimited must pay without a posted budget")
	}
	cfg.BudgetShowcaseUnlimited = false
	cfg.BudgetShowcaseEnabled = false
	if !cupTypePaysCash(cfg, "showcase_free") {
		t.Fatal("showcase cash with the budget brake off must pay without a posted budget")
	}
	if cupTypeBudgetLimited(cfg, "showcase_free") {
		t.Fatal("an open showcase budget must not stay limited")
	}
	if got := budgetRemaining(250, 40); got != 210 {
		t.Fatalf("remaining budget: got %v", got)
	}
	if got := budgetRemaining(250, 250); got != 0 {
		t.Fatalf("spent budget must leave 0 remaining, got %v", got)
	}
}

func cleanArenaWinRewardSettingsJSON() []byte {
	return []byte(`{
		"enabled": false,
		"account_unlock_wins": 10,
		"cup_gate_wins": 10,
		"count_mode": "all_after_gate",
		"rate_usd": "0.10",
		"rate_etb": "1.00",
		"rate_paid_usd": "0.10",
		"rate_paid_etb": "1.00",
		"rate_funded_usd": "0.10",
		"rate_funded_etb": "1.00",
		"rate_showcase_usd": "0.10",
		"rate_showcase_etb": "1.00",
		"withdrawal_threshold_usd": "10.00",
		"withdrawal_threshold_etb": "10.00",
		"paid_enabled": true,
		"funded_free_enabled": true,
		"showcase_free_enabled": false,
		"budget_paid": "250.00",
		"budget_paid_enabled": true,
		"budget_paid_unlimited": false,
		"budget_funded_free": "100.00",
		"budget_funded_enabled": true,
		"budget_funded_unlimited": false,
		"budget_showcase_free": "0.00",
		"budget_showcase_enabled": true,
		"budget_showcase_unlimited": false,
		"podium_rule": "no_share",
		"podium_paid": "no_share",
		"podium_funded_free": "no_share",
		"podium_showcase_free": "no_share",
		"max_wins_paid": 50,
		"max_wins_paid_enabled": true,
		"max_wins_paid_unlimited": false,
		"max_wins_funded_free": 50,
		"max_wins_funded_enabled": true,
		"max_wins_funded_unlimited": false,
		"max_wins_showcase_free": 50,
		"max_wins_showcase_enabled": true,
		"max_wins_showcase_unlimited": false,
		"max_reward_paid_usd": "5.00",
		"max_reward_paid_usd_enabled": true,
		"max_reward_paid_usd_unlimited": false,
		"max_reward_paid_etb": "50.00",
		"max_reward_paid_etb_enabled": true,
		"max_reward_paid_etb_unlimited": false,
		"max_reward_funded_usd": "5.00",
		"max_reward_funded_usd_enabled": true,
		"max_reward_funded_usd_unlimited": false,
		"max_reward_funded_etb": "50.00",
		"max_reward_funded_etb_enabled": true,
		"max_reward_funded_etb_unlimited": false,
		"max_reward_showcase_usd": "5.00",
		"max_reward_showcase_usd_enabled": true,
		"max_reward_showcase_usd_unlimited": false,
		"max_reward_showcase_etb": "50.00",
		"max_reward_showcase_etb_enabled": true,
		"max_reward_showcase_etb_unlimited": false,
		"same_opponent_paid_win_limit": 2,
		"same_opponent_enabled": true,
		"same_opponent_unlimited": false,
		"min_moves": 8,
		"min_moves_enabled": true,
		"min_moves_unlimited": false,
		"count_forfeit_wins": false
	}`)
}

func TestCleanShapeUsesCupTypeCaps(t *testing.T) {
	cfg, err := decodeArenaWinRewardSettings(cleanArenaWinRewardSettingsJSON())
	if err != nil {
		t.Fatal(err)
	}
	if cfg.legacySafetyCaps {
		t.Fatal("clean live settings must not use the legacy Safety cap shape")
	}
	if got := maxWinsForCupType(cfg, "paid"); got != 50 {
		t.Fatalf("clean paid max wins: got %d", got)
	}
	if got := maxRewardForCupType(cfg, "paid", "ETB"); got != 50 {
		t.Fatalf("clean paid etb cap: got %v", got)
	}
	cfg.MaxPaidWinsEnabled = true
	cfg.MaxPaidWinsUnlimited = true
	cfg.MaxRewardUSDEnabled = true
	cfg.MaxRewardUSDUnlimited = true
	if got := maxWinsForCupType(cfg, "paid"); got != 50 {
		t.Fatalf("clean shape must ignore leftover Safety win unlimited, got %d", got)
	}
	if got := maxRewardForCupType(cfg, "paid", "USD"); got != 5 {
		t.Fatalf("clean shape must ignore leftover Safety money unlimited, got %v", got)
	}
}

func TestLiveMarshalOmitsUnusedCapKeys(t *testing.T) {
	cfg, err := decodeArenaWinRewardSettings(cleanArenaWinRewardSettingsJSON())
	if err != nil {
		t.Fatal(err)
	}
	cfg.MaxPaidWinsPerPlayerCup = 50
	cfg.MaxRewardUSD = "5.00"
	cfg.MaxRewardETB = "50.00"
	cfg.MaxRewardPerPlayerCup = "5.00"
	raw, err := marshalLiveArenaWinRewardSettings(cfg)
	if err != nil {
		t.Fatal(err)
	}
	var doc map[string]any
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	for _, key := range unusedLiveArenaWinRewardKeys {
		if _, ok := doc[key]; ok {
			t.Fatalf("live settings must omit unused key %s", key)
		}
	}
	if _, ok := doc["max_wins_paid"]; !ok {
		t.Fatal("live settings must keep cup type win caps")
	}
	if _, ok := doc["same_opponent_paid_win_limit"]; !ok {
		t.Fatal("live settings must keep Safety fair-play fields")
	}
	if _, ok := doc["budget_paid_unlimited"]; !ok {
		t.Fatal("live settings must keep cup type budget Unlimited flags")
	}
}

func TestPlayerLimitsWithoutCupKeepFairPlay(t *testing.T) {
	cfg, err := decodeArenaWinRewardSettings(cleanArenaWinRewardSettingsJSON())
	if err != nil {
		t.Fatal(err)
	}
	out := ArenaWinRewardPlayerSummary{Currency: "ETB"}
	fillPlayerSafetyLimits(&out, cfg)
	if out.MaxPaidWins != nil || out.MaxRewardUnlimited != nil {
		t.Fatal("player summary without a cup must not invent a win or money cap")
	}
	if out.SameOpponentLimit != 2 || out.MinMoves != 8 {
		t.Fatal("player summary without a cup must still show fair-play limits")
	}
	out.CupType = "paid"
	fillPlayerSafetyLimits(&out, cfg)
	if out.MaxPaidWins == nil || *out.MaxPaidWins != 50 {
		t.Fatal("player summary with a paid cup must show the cup type win cap")
	}
}

func TestLiveSettingsMapOmitsUnusedCapKeys(t *testing.T) {
	cfg, err := decodeArenaWinRewardSettings(cleanArenaWinRewardSettingsJSON())
	if err != nil {
		t.Fatal(err)
	}
	cfg.MaxPaidWinsPerPlayerCup = 50
	cfg.MaxRewardUSD = "5.00"
	cfg.MaxRewardETB = "50.00"
	cfg.MaxRewardPerPlayerCup = "5.00"
	doc, err := LiveArenaWinRewardSettingsMap(cfg)
	if err != nil {
		t.Fatal(err)
	}
	for _, key := range unusedLiveArenaWinRewardKeys {
		if _, ok := doc[key]; ok {
			t.Fatalf("live settings map must omit unused key %s", key)
		}
	}
	if _, ok := doc["max_wins_paid"]; !ok {
		t.Fatal("live settings map must keep cup type win caps")
	}
	if _, ok := doc["same_opponent_paid_win_limit"]; !ok {
		t.Fatal("live settings map must keep Safety fair-play fields")
	}
	if _, ok := doc["budget_paid_enabled"]; !ok {
		t.Fatal("live settings map must keep cup type budget On flags")
	}
}
