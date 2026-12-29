package payments

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"
)

const (
	LedgerKindPrizeCommissionHold    = "prize_commission_hold"
	LedgerKindPrizeCommissionRelease = "prize_commission_release"
	LedgerKindPrizeCommissionCapture = "prize_commission_capture"
)

var ErrPrizeCommissionHoldRace = errors.New("prize commission hold race")

func prizeCommissionRef(kind, entityID string, cycle int, suffix string) string {
	return fmt.Sprintf("prize_commission_%s:%s:%s:%d", suffix, strings.TrimSpace(kind), strings.TrimSpace(entityID), cycle)
}

func officialSponsorPrizeRef(entityID string, cycle int, suffix string) string {
	return fmt.Sprintf("official_sponsor_prize_%s:%s:%d", suffix, strings.TrimSpace(entityID), cycle)
}

func (s *Service) HoldOfficialSponsorPrizeTx(ctx context.Context, tx walletExec, payerID, entityID string, amount float64, currency string, cycle int) error {
	return s.holdWalletAmountTx(ctx, tx, payerID, amount, currency, LedgerKindPrizePoolGuaranteeHold, officialSponsorPrizeRef(entityID, cycle, "hold"))
}

func (s *Service) ReleaseOfficialSponsorPrizeTx(ctx context.Context, tx walletExec, payerID, entityID string, amount float64, currency string, cycle int) error {
	return s.releaseWalletHoldTx(ctx, tx, payerID, amount, currency,
		LedgerKindPrizePoolGuaranteeHold, officialSponsorPrizeRef(entityID, cycle, "hold"),
		LedgerKindPrizePoolGuaranteeRelease, officialSponsorPrizeRef(entityID, cycle, "release"),
		LedgerKindPrizePoolGuaranteeCapture, officialSponsorPrizeRef(entityID, cycle, "capture"))
}

func (s *Service) CaptureOfficialSponsorPrizeTx(ctx context.Context, tx walletExec, payerID, entityID string, amount float64, currency string, cycle int) error {
	holdRef := officialSponsorPrizeRef(entityID, cycle, "hold")
	captureRef := officialSponsorPrizeRef(entityID, cycle, "capture")
	releaseRef := officialSponsorPrizeRef(entityID, cycle, "release")
	if err := s.captureWalletHoldTx(ctx, tx, payerID, amount, currency,
		LedgerKindPrizePoolGuaranteeHold, holdRef,
		LedgerKindPrizePoolGuaranteeCapture, captureRef,
		LedgerKindPrizePoolGuaranteeRelease, releaseRef); err != nil {
		return err
	}
	if tx == nil {
		return fmt.Errorf("database unavailable")
	}
	var held, released, captured bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind=$1 AND reference=$2)`, LedgerKindPrizePoolGuaranteeHold, holdRef).Scan(&held); err != nil {
		return err
	}
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind=$1 AND reference=$2)`, LedgerKindPrizePoolGuaranteeRelease, releaseRef).Scan(&released); err != nil {
		return err
	}
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind=$1 AND reference=$2)`, LedgerKindPrizePoolGuaranteeCapture, captureRef).Scan(&captured); err != nil {
		return err
	}
	if !held || released || !captured {
		return fmt.Errorf("official sponsor prize capture missing")
	}
	return nil
}

func (s *Service) holdWalletAmountTx(ctx context.Context, tx walletExec, payerID string, amount float64, currency, kind, ref string) error {
	if tx == nil {
		return fmt.Errorf("database unavailable")
	}
	payerID = strings.TrimSpace(payerID)
	currency = strings.ToUpper(strings.TrimSpace(currency))
	amount = RoundMoney2(amount)
	if payerID == "" || currency == "" || amount <= 0 || strings.TrimSpace(kind) == "" || strings.TrimSpace(ref) == "" {
		return fmt.Errorf("invalid sponsor prize hold")
	}
	var already bool
	if err := tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE reference = $1 AND kind = $2)
	`, ref, kind).Scan(&already); err != nil {
		return err
	}
	if already {
		return nil
	}
	tag, err := tx.Exec(ctx, `
		UPDATE wallets SET balance = balance - $3, updated_at=NOW()
		WHERE user_id=$1 AND currency=$2 AND balance >= $3
	`, payerID, currency, amount)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("%w in %s", ErrInsufficientWalletBalance, currency)
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO wallet_ledger (user_id, kind, amount, currency, status, reference, provider)
		VALUES ($1,$2,$3,$4,'posted',$5,'wallet')
	`, payerID, kind, amount, currency, ref)
	return err
}

func (s *Service) releaseWalletHoldTx(ctx context.Context, tx walletExec, payerID string, amount float64, currency, holdKind, holdRef, releaseKind, releaseRef, captureKind, captureRef string) error {
	if tx == nil {
		return fmt.Errorf("database unavailable")
	}
	payerID = strings.TrimSpace(payerID)
	currency = strings.ToUpper(strings.TrimSpace(currency))
	amount = RoundMoney2(amount)
	if payerID == "" || currency == "" || amount <= 0 {
		return fmt.Errorf("invalid sponsor prize release")
	}
	var held bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind=$1 AND reference=$2)`, holdKind, holdRef).Scan(&held); err != nil {
		return err
	}
	if !held {
		return nil
	}
	var captured bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind=$1 AND reference=$2)`, captureKind, captureRef).Scan(&captured); err != nil {
		return err
	}
	if captured {
		return nil
	}
	var already bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind=$1 AND reference=$2)`, releaseKind, releaseRef).Scan(&already); err != nil {
		return err
	}
	if already {
		return nil
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO wallets (user_id, currency, balance, updated_at)
		VALUES ($1,$2,$3,NOW())
		ON CONFLICT (user_id, currency) DO UPDATE
		SET balance = wallets.balance + EXCLUDED.balance, updated_at = NOW()
	`, payerID, currency, amount); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO wallet_ledger (user_id, kind, amount, currency, status, reference, provider)
		VALUES ($1,$2,$3,$4,'posted',$5,'wallet')
	`, payerID, releaseKind, amount, currency, releaseRef)
	return err
}

func (s *Service) captureWalletHoldTx(ctx context.Context, tx walletExec, payerID string, amount float64, currency, holdKind, holdRef, captureKind, captureRef, releaseKind, releaseRef string) error {
	if tx == nil {
		return fmt.Errorf("database unavailable")
	}
	payerID = strings.TrimSpace(payerID)
	currency = strings.ToUpper(strings.TrimSpace(currency))
	amount = RoundMoney2(amount)
	if payerID == "" || currency == "" || amount <= 0 {
		return fmt.Errorf("invalid sponsor prize capture")
	}
	var held bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind=$1 AND reference=$2)`, holdKind, holdRef).Scan(&held); err != nil {
		return err
	}
	if !held {
		return nil
	}
	var released bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind=$1 AND reference=$2)`, releaseKind, releaseRef).Scan(&released); err != nil {
		return err
	}
	if released {
		return nil
	}
	var already bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind=$1 AND reference=$2)`, captureKind, captureRef).Scan(&already); err != nil {
		return err
	}
	if already {
		return nil
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO wallet_ledger (user_id, kind, amount, currency, status, reference, provider)
		VALUES ($1,$2,$3,$4,'posted',$5,'wallet')
	`, payerID, captureKind, amount, currency, captureRef)
	return err
}

// SplitPrizeCommission returns the platform cut on a funded prize. Winners still receive prize.
func SplitPrizeCommission(prize, commissionPercent float64) (commission, totalPay float64) {
	prize = RoundMoney2(prize)
	if prize <= 0 {
		return 0, 0
	}
	if commissionPercent < 0 {
		commissionPercent = 0
	}
	if commissionPercent > 100 {
		commissionPercent = 100
	}
	commission = RoundMoney2(prize * commissionPercent / 100)
	totalPay = RoundMoney2(prize + commission)
	return commission, totalPay
}

func (s *Service) HoldPrizeCommissionTx(ctx context.Context, tx walletExec, payerID, entityKind, entityID string, amount float64, currency string, cycle int) error {
	if tx == nil {
		return fmt.Errorf("database unavailable")
	}
	payerID = strings.TrimSpace(payerID)
	entityKind = strings.TrimSpace(entityKind)
	entityID = strings.TrimSpace(entityID)
	currency = strings.ToUpper(strings.TrimSpace(currency))
	amount = RoundMoney2(amount)
	if cycle < 1 {
		cycle = 1
	}
	if payerID == "" || entityKind == "" || entityID == "" || currency == "" || amount <= 0 {
		return fmt.Errorf("invalid prize commission hold")
	}
	ref := prizeCommissionRef(entityKind, entityID, cycle, "hold")
	var already bool
	if err := tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE reference = $1 AND kind = $2)
	`, ref, LedgerKindPrizeCommissionHold).Scan(&already); err != nil {
		return err
	}
	if already {
		return nil
	}
	tag, err := tx.Exec(ctx, `
		UPDATE wallets SET balance = balance - $3, updated_at=NOW()
		WHERE user_id=$1 AND currency=$2 AND balance >= $3
	`, payerID, currency, amount)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("%w in %s", ErrInsufficientWalletBalance, currency)
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO wallet_ledger (user_id, kind, amount, currency, status, reference, provider)
		VALUES ($1,$2,$3,$4,'posted',$5,'wallet')
	`, payerID, LedgerKindPrizeCommissionHold, amount, currency, ref); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return ErrPrizeCommissionHoldRace
		}
		return err
	}
	return nil
}

func (s *Service) ReleasePrizeCommissionTx(ctx context.Context, tx walletExec, payerID, entityKind, entityID string, amount float64, currency string, cycle int) error {
	if tx == nil {
		return fmt.Errorf("database unavailable")
	}
	payerID = strings.TrimSpace(payerID)
	entityKind = strings.TrimSpace(entityKind)
	entityID = strings.TrimSpace(entityID)
	currency = strings.ToUpper(strings.TrimSpace(currency))
	amount = RoundMoney2(amount)
	if cycle < 1 {
		cycle = 1
	}
	if payerID == "" || entityKind == "" || entityID == "" || currency == "" || amount <= 0 {
		return fmt.Errorf("invalid prize commission release")
	}
	holdRef := prizeCommissionRef(entityKind, entityID, cycle, "hold")
	releaseRef := prizeCommissionRef(entityKind, entityID, cycle, "release")
	captureRef := prizeCommissionRef(entityKind, entityID, cycle, "capture")
	var held bool
	if err := tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind = $1 AND reference = $2)
	`, LedgerKindPrizeCommissionHold, holdRef).Scan(&held); err != nil {
		return err
	}
	if !held {
		return nil
	}
	var captured bool
	if err := tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind = $1 AND reference = $2)
	`, LedgerKindPrizeCommissionCapture, captureRef).Scan(&captured); err != nil {
		return err
	}
	if captured {
		return nil
	}
	var already bool
	if err := tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind = $1 AND reference = $2)
	`, LedgerKindPrizeCommissionRelease, releaseRef).Scan(&already); err != nil {
		return err
	}
	if already {
		return nil
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO wallets (user_id, currency, balance, updated_at)
		VALUES ($1,$2,$3,NOW())
		ON CONFLICT (user_id, currency) DO UPDATE
		SET balance = wallets.balance + EXCLUDED.balance, updated_at = NOW()
	`, payerID, currency, amount); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO wallet_ledger (user_id, kind, amount, currency, status, reference, provider)
		VALUES ($1,$2,$3,$4,'posted',$5,'wallet')
	`, payerID, LedgerKindPrizeCommissionRelease, amount, currency, releaseRef)
	return err
}

func (s *Service) CapturePrizeCommissionTx(ctx context.Context, tx walletExec, payerID, entityKind, entityID string, amount float64, currency string, cycle int) error {
	if tx == nil {
		return fmt.Errorf("database unavailable")
	}
	payerID = strings.TrimSpace(payerID)
	entityKind = strings.TrimSpace(entityKind)
	entityID = strings.TrimSpace(entityID)
	currency = strings.ToUpper(strings.TrimSpace(currency))
	amount = RoundMoney2(amount)
	if cycle < 1 {
		cycle = 1
	}
	if payerID == "" || entityKind == "" || entityID == "" || currency == "" || amount <= 0 {
		return fmt.Errorf("invalid prize commission capture")
	}
	holdRef := prizeCommissionRef(entityKind, entityID, cycle, "hold")
	captureRef := prizeCommissionRef(entityKind, entityID, cycle, "capture")
	releaseRef := prizeCommissionRef(entityKind, entityID, cycle, "release")
	var held bool
	if err := tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind = $1 AND reference = $2)
	`, LedgerKindPrizeCommissionHold, holdRef).Scan(&held); err != nil {
		return err
	}
	if !held {
		return nil
	}
	var released bool
	if err := tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind = $1 AND reference = $2)
	`, LedgerKindPrizeCommissionRelease, releaseRef).Scan(&released); err != nil {
		return err
	}
	if released {
		return nil
	}
	var already bool
	if err := tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM wallet_ledger WHERE kind = $1 AND reference = $2)
	`, LedgerKindPrizeCommissionCapture, captureRef).Scan(&already); err != nil {
		return err
	}
	if already {
		return nil
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO wallet_ledger (user_id, kind, amount, currency, status, reference, provider)
		VALUES ($1,$2,$3,$4,'posted',$5,'wallet')
	`, payerID, LedgerKindPrizeCommissionCapture, amount, currency, captureRef)
	return err
}
