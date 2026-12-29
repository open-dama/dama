package rest

import (
	"context"
	"fmt"
	"strings"

	"dama/apps/api/internal/payments"
	"dama/apps/api/internal/store"

	"github.com/jackc/pgx/v5"
)

func communityPrizeCommissionQuote(api *CupCampaignAPI, ctx context.Context, prize float64) (on bool, pct, commission, total float64, err error) {
	prize = payments.RoundMoney2(prize)
	total = prize
	if api == nil || api.Flags == nil {
		return false, 0, 0, total, nil
	}
	if !api.Flags.Get(ctx).CommunityHostPrizeCommissionEnabled || prize <= 0 {
		return false, 0, 0, total, nil
	}
	if api.Campaigns == nil {
		return true, 0, 0, total, fmt.Errorf("campaigns unavailable for prize commission")
	}
	cfg, err := api.Campaigns.Settings(ctx)
	if err != nil {
		return true, 0, 0, total, err
	}
	pct = cfg.CommunityPrizeCommissionPercent
	commission, total = payments.SplitPrizeCommission(prize, pct)
	return true, pct, commission, total, nil
}

func holdCommunityPrizeCommissionTx(api *CupCampaignAPI, ctx context.Context, tx pgx.Tx, payer, eventID, currency string, prize float64, cycle int) error {
	on, _, commission, _, err := communityPrizeCommissionQuote(api, ctx, prize)
	if err != nil {
		return err
	}
	if !on || commission <= 0 {
		return nil
	}
	if api.Payments == nil {
		return fmt.Errorf("payments unavailable for prize commission")
	}
	if err := api.Payments.HoldPrizeCommissionTx(ctx, tx, payer, store.CompetitionEntityEvent, eventID, commission, currency, cycle); err != nil {
		return err
	}
	return nil
}

func recordCommunityPrizeCommission(api *CupCampaignAPI, ctx context.Context, payer, eventID, currency string, prize float64, cycle int) error {
	on, pct, commission, _, err := communityPrizeCommissionQuote(api, ctx, prize)
	if err != nil || !on || commission <= 0 {
		return err
	}
	return api.Campaigns.RecordCommission(ctx, store.CompetitionEntityEvent, eventID, payer, payments.RoundMoney2(prize), pct, commission, strings.ToUpper(strings.TrimSpace(currency)), cycle)
}

func recordCommunityPrizeCommissionTx(api *CupCampaignAPI, ctx context.Context, tx pgx.Tx, payer, eventID, currency string, prize float64, cycle int) error {
	on, pct, commission, _, err := communityPrizeCommissionQuote(api, ctx, prize)
	if err != nil || !on || commission <= 0 {
		return err
	}
	return api.Campaigns.RecordCommissionTx(ctx, tx, store.CompetitionEntityEvent, eventID, payer, payments.RoundMoney2(prize), pct, commission, strings.ToUpper(strings.TrimSpace(currency)), cycle)
}
