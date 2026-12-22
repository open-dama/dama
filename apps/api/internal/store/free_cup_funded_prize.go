package store

import (
	"encoding/json"
	"strings"
)

// PrizePoolDeclaredTotal reads prize_pool.total. Missing or invalid is 0.
func PrizePoolDeclaredTotal(pool map[string]any) float64 {
	if pool == nil {
		return 0
	}
	switch v := pool["total"].(type) {
	case float64:
		if v > 0 {
			return v
		}
	case int:
		if v > 0 {
			return float64(v)
		}
	case int64:
		if v > 0 {
			return float64(v)
		}
	case json.Number:
		f, err := v.Float64()
		if err == nil && f > 0 {
			return f
		}
	}
	return 0
}

// PrizePoolDeclaredCurrency reads prize_pool.currency. Missing or blank is empty.
func PrizePoolDeclaredCurrency(pool map[string]any) string {
	if pool == nil {
		return ""
	}
	c, _ := pool["currency"].(string)
	return strings.ToUpper(strings.TrimSpace(c))
}

// TournamentCashCurrency is the currency of the cash pot.
// Free cups use the declared prize currency. Paid cups keep the entry-fee currency,
// because the live pot is built from entry fees.
func TournamentCashCurrency(t *Tournament) string {
	if t == nil {
		return ""
	}
	if t.IsFree {
		if c := PrizePoolDeclaredCurrency(t.PrizePool); c != "" {
			return c
		}
	}
	if c := strings.ToUpper(strings.TrimSpace(t.EntryFeeCurrency)); c != "" {
		return c
	}
	return PrizePoolDeclaredCurrency(t.PrizePool)
}

// TournamentHasCashPrize is true for paid pots and for free cups that locked a prize.
func TournamentHasCashPrize(t *Tournament) bool {
	if t == nil || !t.PrizePoolDisplayEnabled {
		return false
	}
	if !t.IsFree && t.EntryFeeAmount > 0 {
		return true
	}
	return t.IsFree && PrizePoolDeclaredTotal(t.PrizePool) > 0
}

// EventHasCashPrize is true for paid pots and for free events that locked a guarantee.
// After Start the hold is captured and held becomes false, so captured or a frozen pot
// still counts. Showcase free events stay false because display stays off.
func EventHasCashPrize(e *HostedEvent) bool {
	if e == nil || !e.PrizePoolDisplayEnabled {
		return false
	}
	if !e.IsFreeEntry && e.EntryFeeAmount > 0 {
		return true
	}
	if !e.IsFreeEntry || !e.PrizePoolGuaranteeEnabled || e.PrizePoolGuaranteeAmount <= 0 {
		return false
	}
	if e.PrizePoolGuaranteeHeld || e.PrizePoolGuaranteeCaptured {
		return true
	}
	return e.PrizePoolFrozenAmount != nil && *e.PrizePoolFrozenAmount > 0
}
