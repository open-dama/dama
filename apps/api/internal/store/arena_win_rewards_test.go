package store

import (
	"testing"
	"time"
)

func TestEligibleWinsAllAfterGate(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		CupGateWins:             10,
		CountMode:               ArenaWinRewardCountAllAfterGate,
		MaxPaidWinsPerPlayerCup: 50,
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
		MaxRewardUSD:            "5.00",
		MaxRewardETB:            "50.00",
		MaxRewardPaidUSD:        "4.00",
		MaxRewardPaidETB:        "40.00",
		MaxRewardFundedUSD:      "3.00",
		MaxRewardFundedETB:      "30.00",
		MaxRewardShowcaseUSD:    "1.00",
		MaxRewardShowcaseETB:    "10.00",
		MaxWinsPaid:             40,
		MaxWinsFundedFree:       30,
		MaxWinsShowcaseFree:     20,
		MaxPaidWinsPerPlayerCup: 50,
		CupGateWins:             10,
		CountMode:               ArenaWinRewardCountAllAfterGate,
	}
	if got := maxRewardForCupType(cfg, "paid", "ETB"); got != 40 {
		t.Fatalf("paid etb cap: got %v", got)
	}
	if got := eligibleWinsForCupType(cfg, "funded_free", 40); got != 30 {
		t.Fatalf("funded max wins: got %d", got)
	}
}

func TestValidateRejectsMissingMoney(t *testing.T) {
	cfg := ArenaWinRewardSettings{
		AccountUnlockWins:       10,
		CupGateWins:             10,
		CountMode:               ArenaWinRewardCountAllAfterGate,
		PodiumRule:              ArenaWinRewardPodiumNoShare,
		PodiumPaid:              ArenaWinRewardPodiumNoShare,
		PodiumFundedFree:        ArenaWinRewardPodiumNoShare,
		PodiumShowcaseFree:      ArenaWinRewardPodiumNoShare,
		MaxPaidWinsPerPlayerCup: 50,
		MaxWinsPaid:             50,
		MaxWinsFundedFree:       50,
		MaxWinsShowcaseFree:     50,
		RateUSD:                 "0.10",
		RateETB:                 "1.00",
		RatePaidUSD:             "0.10",
		RatePaidETB:             "1.00",
		RateFundedUSD:           "0.10",
		RateFundedETB:           "1.00",
		RateShowcaseUSD:         "0.10",
		RateShowcaseETB:         "1.00",
		WithdrawalThresholdUSD:  "10.00",
		WithdrawalThresholdETB:  "10.00",
		BudgetPaid:              "250.00",
		BudgetFundedFree:        "100.00",
		BudgetShowcaseFree:      "0.00",
		MaxRewardPerPlayerCup:   "5.00",
		MaxRewardUSD:            "5.00",
		MaxRewardETB:            "",
		MaxRewardPaidUSD:        "5.00",
		MaxRewardPaidETB:        "50.00",
		MaxRewardFundedUSD:      "5.00",
		MaxRewardFundedETB:      "50.00",
		MaxRewardShowcaseUSD:    "5.00",
		MaxRewardShowcaseETB:    "50.00",
	}
	if err := validateArenaWinRewardSettings(cfg); err == nil {
		t.Fatal("expected missing max_reward_etb to fail")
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
		ShowcaseFreeEnabled: true,
		BudgetShowcaseFree:  "0.00",
		PaidEnabled:         true,
		BudgetPaid:          "250.00",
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
	if cupTypePaysCash(cfg, "funded_free") {
		t.Fatal("funded free cash with a zero budget must stay unpaid")
	}
	cfg.BudgetFundedFree = "100.00"
	if !cupTypePaysCash(cfg, "funded_free") {
		t.Fatal("funded free cash with a posted budget should pay")
	}
}
