package store

import "testing"

func TestTournamentHasCashPrize(t *testing.T) {
	paid := &Tournament{PrizePoolDisplayEnabled: true, EntryFeeAmount: 10}
	if !TournamentHasCashPrize(paid) {
		t.Fatal("paid displayed cup should have a cash prize")
	}
	showcase := &Tournament{IsFree: true, PrizePoolDisplayEnabled: false, PrizePool: map[string]any{"total": 50.0}}
	if TournamentHasCashPrize(showcase) {
		t.Fatal("showcase free cup must stay without a cash prize")
	}
	funded := &Tournament{IsFree: true, PrizePoolDisplayEnabled: true, PrizePool: map[string]any{"total": 50.0}}
	if !TournamentHasCashPrize(funded) {
		t.Fatal("funded free cup should have a cash prize")
	}
}

func TestEventHasCashPrize(t *testing.T) {
	paid := &HostedEvent{PrizePoolDisplayEnabled: true, EntryFeeAmount: 10}
	if !EventHasCashPrize(paid) {
		t.Fatal("paid displayed event should have a cash prize")
	}
	showcase := &HostedEvent{IsFreeEntry: true, PrizePoolDisplayEnabled: false}
	if EventHasCashPrize(showcase) {
		t.Fatal("showcase free event must stay without a cash prize")
	}
	unheld := &HostedEvent{
		IsFreeEntry:               true,
		PrizePoolDisplayEnabled:   true,
		PrizePoolGuaranteeEnabled: true,
		PrizePoolGuaranteeAmount:  40,
	}
	if EventHasCashPrize(unheld) {
		t.Fatal("free event without a held guarantee must not count as a cash prize")
	}
	funded := &HostedEvent{
		IsFreeEntry:               true,
		PrizePoolDisplayEnabled:   true,
		PrizePoolGuaranteeEnabled: true,
		PrizePoolGuaranteeHeld:    true,
		PrizePoolGuaranteeAmount:  40,
	}
	if !EventHasCashPrize(funded) {
		t.Fatal("held free event guarantee should count as a cash prize")
	}
	captured := &HostedEvent{
		IsFreeEntry:                true,
		PrizePoolDisplayEnabled:    true,
		PrizePoolGuaranteeEnabled:  true,
		PrizePoolGuaranteeCaptured: true,
		PrizePoolGuaranteeAmount:   40,
	}
	if !EventHasCashPrize(captured) {
		t.Fatal("captured free event guarantee should still count as a cash prize")
	}
	frozenAmt := 40.0
	frozen := &HostedEvent{
		IsFreeEntry:               true,
		PrizePoolDisplayEnabled:   true,
		PrizePoolGuaranteeEnabled: true,
		PrizePoolGuaranteeAmount:  40,
		PrizePoolFrozenAmount:     &frozenAmt,
	}
	if !EventHasCashPrize(frozen) {
		t.Fatal("frozen free event pot should still count as a cash prize")
	}
}
