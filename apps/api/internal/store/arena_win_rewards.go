package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"dama/apps/api/internal/db"
	"math"

	"github.com/jackc/pgx/v5"
)

const (
	ArenaWinRewardCountAllAfterGate = "all_after_gate"
	ArenaWinRewardCountAfterGate    = "after_gate"
	ArenaWinRewardPodiumAlso        = "also"
	ArenaWinRewardPodiumPrizeOnly   = "prize_only"
	ArenaWinRewardPodiumNoShare     = "no_share"
	ArenaWinRewardStatusPending     = "pending"
	ArenaWinRewardStatusSettled     = "settled"
	ArenaWinRewardStatusFailed      = "failed"
	ArenaWinRewardStatusSkipped     = "skipped"
)

// ArenaWinRewardSettings is the admin-owned Arena win reward program.
type ArenaWinRewardSettings struct {
	Enabled                       bool   `json:"enabled"`
	AccountUnlockWins             int    `json:"account_unlock_wins"`
	CupGateWins                   int    `json:"cup_gate_wins"`
	CountMode                     string `json:"count_mode"`
	RateUSD                       string `json:"rate_usd"`
	RateETB                       string `json:"rate_etb"`
	RatePaidUSD                   string `json:"rate_paid_usd"`
	RatePaidETB                   string `json:"rate_paid_etb"`
	RateFundedUSD                 string `json:"rate_funded_usd"`
	RateFundedETB                 string `json:"rate_funded_etb"`
	RateShowcaseUSD               string `json:"rate_showcase_usd"`
	RateShowcaseETB               string `json:"rate_showcase_etb"`
	WithdrawalThresholdUSD        string `json:"withdrawal_threshold_usd"`
	WithdrawalThresholdETB        string `json:"withdrawal_threshold_etb"`
	PaidEnabled                   bool   `json:"paid_enabled"`
	FundedFreeEnabled             bool   `json:"funded_free_enabled"`
	ShowcaseFreeEnabled           bool   `json:"showcase_free_enabled"`
	BudgetPaid                    string `json:"budget_paid"`
	BudgetPaidEnabled             bool   `json:"budget_paid_enabled"`
	BudgetPaidUnlimited           bool   `json:"budget_paid_unlimited"`
	BudgetFundedFree              string `json:"budget_funded_free"`
	BudgetFundedEnabled           bool   `json:"budget_funded_enabled"`
	BudgetFundedUnlimited         bool   `json:"budget_funded_unlimited"`
	BudgetShowcaseFree            string `json:"budget_showcase_free"`
	BudgetShowcaseEnabled         bool   `json:"budget_showcase_enabled"`
	BudgetShowcaseUnlimited       bool   `json:"budget_showcase_unlimited"`
	PodiumRule                    string `json:"podium_rule"`
	PodiumPaid                    string `json:"podium_paid"`
	PodiumFundedFree              string `json:"podium_funded_free"`
	PodiumShowcaseFree            string `json:"podium_showcase_free"`
	MaxPaidWinsPerPlayerCup       int    `json:"max_paid_wins_per_player_cup"`
	MaxPaidWinsEnabled            bool   `json:"max_paid_wins_enabled"`
	MaxPaidWinsUnlimited          bool   `json:"max_paid_wins_unlimited"`
	MaxWinsPaid                   int    `json:"max_wins_paid"`
	MaxWinsPaidEnabled            bool   `json:"max_wins_paid_enabled"`
	MaxWinsPaidUnlimited          bool   `json:"max_wins_paid_unlimited"`
	MaxWinsFundedFree             int    `json:"max_wins_funded_free"`
	MaxWinsFundedEnabled          bool   `json:"max_wins_funded_enabled"`
	MaxWinsFundedUnlimited        bool   `json:"max_wins_funded_unlimited"`
	MaxWinsShowcaseFree           int    `json:"max_wins_showcase_free"`
	MaxWinsShowcaseEnabled        bool   `json:"max_wins_showcase_enabled"`
	MaxWinsShowcaseUnlimited      bool   `json:"max_wins_showcase_unlimited"`
	MaxRewardPerPlayerCup         string `json:"max_reward_per_player_cup,omitempty"`
	MaxRewardUSD                  string `json:"max_reward_usd"`
	MaxRewardUSDEnabled           bool   `json:"max_reward_usd_enabled"`
	MaxRewardUSDUnlimited         bool   `json:"max_reward_usd_unlimited"`
	MaxRewardETB                  string `json:"max_reward_etb"`
	MaxRewardETBEnabled           bool   `json:"max_reward_etb_enabled"`
	MaxRewardETBUnlimited         bool   `json:"max_reward_etb_unlimited"`
	MaxRewardPaidUSD              string `json:"max_reward_paid_usd"`
	MaxRewardPaidUSDEnabled       bool   `json:"max_reward_paid_usd_enabled"`
	MaxRewardPaidUSDUnlimited     bool   `json:"max_reward_paid_usd_unlimited"`
	MaxRewardPaidETB              string `json:"max_reward_paid_etb"`
	MaxRewardPaidETBEnabled       bool   `json:"max_reward_paid_etb_enabled"`
	MaxRewardPaidETBUnlimited     bool   `json:"max_reward_paid_etb_unlimited"`
	MaxRewardFundedUSD            string `json:"max_reward_funded_usd"`
	MaxRewardFundedUSDEnabled     bool   `json:"max_reward_funded_usd_enabled"`
	MaxRewardFundedUSDUnlimited   bool   `json:"max_reward_funded_usd_unlimited"`
	MaxRewardFundedETB            string `json:"max_reward_funded_etb"`
	MaxRewardFundedETBEnabled     bool   `json:"max_reward_funded_etb_enabled"`
	MaxRewardFundedETBUnlimited   bool   `json:"max_reward_funded_etb_unlimited"`
	MaxRewardShowcaseUSD          string `json:"max_reward_showcase_usd"`
	MaxRewardShowcaseUSDEnabled   bool   `json:"max_reward_showcase_usd_enabled"`
	MaxRewardShowcaseUSDUnlimited bool   `json:"max_reward_showcase_usd_unlimited"`
	MaxRewardShowcaseETB          string `json:"max_reward_showcase_etb"`
	MaxRewardShowcaseETBEnabled   bool   `json:"max_reward_showcase_etb_enabled"`
	MaxRewardShowcaseETBUnlimited bool   `json:"max_reward_showcase_etb_unlimited"`
	SameOpponentPaidWinLimit      int    `json:"same_opponent_paid_win_limit"`
	SameOpponentEnabled           bool   `json:"same_opponent_enabled"`
	SameOpponentUnlimited         bool   `json:"same_opponent_unlimited"`
	MinMoves                      int    `json:"min_moves"`
	MinMovesEnabled               bool   `json:"min_moves_enabled"`
	MinMovesUnlimited             bool   `json:"min_moves_unlimited"`
	CountForfeitWins              bool   `json:"count_forfeit_wins"`
	legacySafetyCaps              bool   `json:"-"`
}

type ArenaWinRewardWinInput struct {
	GameID       string
	EntityKind   string
	EntityID     string
	UserID       string
	OpponentID   string
	MoveCount    int
	Forfeit      bool
	Resign       bool
	Draw         bool
	BoardEndedAt time.Time
}

// ArenaWinRewardBoardEnd is the board finish snapshot used to recover a live Arena win.
type ArenaWinRewardBoardEnd struct {
	GameID    string
	EndedAt   time.Time
	WinnerID  string
	IsDraw    bool
	MoveCount int
	EndReason string
	Forfeit   bool
}

type ArenaWinRewardRecordResult struct {
	Counted          bool
	AccountWins      int
	AccountUnlock    int
	UnlockedNow      bool
	AlreadyUnlocked  bool
	CupWins          int
	CupGate          int
	CupGateCleared   bool
	CupGateJustClear bool
	EligibleWins     int
	PendingAmount    float64
	Currency         string
	Rate             float64
	ProgramEnabled   bool
	MessageKey       string
	Left             int
	LateLiveWin      bool
}

type ArenaWinRewardPayout struct {
	ID           string     `json:"id"`
	EntityKind   string     `json:"entity_kind"`
	EntityID     string     `json:"entity_id"`
	UserID       string     `json:"user_id"`
	EligibleWins int        `json:"eligible_wins"`
	Rate         float64    `json:"rate"`
	Amount       float64    `json:"amount"`
	Currency     string     `json:"currency"`
	Status       string     `json:"status"`
	SkipReason   string     `json:"skip_reason"`
	EntityTitle  string     `json:"entity_title"`
	LedgerTxID   *string    `json:"ledger_tx_id,omitempty"`
	SettledAt    *time.Time `json:"settled_at,omitempty"`
}

type ArenaWinRewardStore struct {
	db       *db.Handle
	settings *SettingsStore
}

func NewArenaWinRewardStore(handle *db.Handle, settings *SettingsStore) *ArenaWinRewardStore {
	return &ArenaWinRewardStore{db: handle, settings: settings}
}

func (s *ArenaWinRewardStore) ready() bool {
	return s != nil && s.db != nil && s.db.Ready()
}

func (s *ArenaWinRewardStore) LoadSettings(ctx context.Context) (ArenaWinRewardSettings, error) {
	var out ArenaWinRewardSettings
	if !s.ready() {
		return out, errors.New("database unavailable")
	}
	var raw []byte
	err := s.db.Pool.QueryRow(ctx, `SELECT value FROM platform_settings WHERE key = 'arena_win_rewards'`).Scan(&raw)
	if err != nil {
		return out, err
	}
	if len(raw) == 0 {
		return out, errors.New("arena win reward settings missing")
	}
	out, err = decodeArenaWinRewardSettings(raw)
	if err != nil {
		return ArenaWinRewardSettings{}, err
	}
	return out, nil
}

func parseArenaWinRewardSettings(raw []byte) (ArenaWinRewardSettings, error) {
	var out ArenaWinRewardSettings
	if len(raw) == 0 {
		return out, errors.New("arena win reward settings missing")
	}
	return decodeArenaWinRewardSettings(raw)
}

func decodeArenaWinRewardSettings(raw []byte) (ArenaWinRewardSettings, error) {
	var out ArenaWinRewardSettings
	if err := json.Unmarshal(raw, &out); err != nil {
		return ArenaWinRewardSettings{}, err
	}
	var keys map[string]json.RawMessage
	if err := json.Unmarshal(raw, &keys); err != nil {
		return ArenaWinRewardSettings{}, err
	}
	out.legacySafetyCaps = hasLegacySafetyCapKeys(keys)
	out = normalizeArenaWinRewardSettings(out, keys)
	out = trimArenaWinRewardSettings(out)
	if err := validateArenaWinRewardSettings(out); err != nil {
		return ArenaWinRewardSettings{}, err
	}
	return out, nil
}

func (s *ArenaWinRewardStore) EnsureCupRules(ctx context.Context, kind, id string) error {
	if !s.ready() {
		return errors.New("database unavailable")
	}
	kind = strings.TrimSpace(kind)
	id = strings.TrimSpace(id)
	if (kind != CompetitionEntityTournament && kind != CompetitionEntityEvent) || id == "" {
		return nil
	}
	var exists int
	if err := s.db.Pool.QueryRow(ctx, `
		SELECT COUNT(*) FROM arena_win_reward_cup_rules
		WHERE entity_kind = $1 AND entity_id = $2::uuid`, kind, id).Scan(&exists); err != nil {
		return err
	}
	if exists > 0 {
		return nil
	}
	cfg, err := s.LoadSettings(ctx)
	if err != nil {
		return err
	}
	raw, err := marshalArenaWinRewardCupSnapshot(cfg)
	if err != nil {
		return err
	}
	_, err = s.db.Pool.Exec(ctx, `
		INSERT INTO arena_win_reward_cup_rules (entity_kind, entity_id, settings)
		VALUES ($1, $2::uuid, $3::jsonb)
		ON CONFLICT (entity_kind, entity_id) DO NOTHING`, kind, id, string(raw))
	return err
}

func (s *ArenaWinRewardStore) LoadCupRules(ctx context.Context, kind, id string) (ArenaWinRewardSettings, error) {
	var out ArenaWinRewardSettings
	if !s.ready() {
		return out, errors.New("database unavailable")
	}
	kind = strings.TrimSpace(kind)
	id = strings.TrimSpace(id)
	if kind == "" || id == "" {
		return s.LoadSettings(ctx)
	}
	var raw []byte
	err := s.db.Pool.QueryRow(ctx, `
		SELECT settings FROM arena_win_reward_cup_rules
		WHERE entity_kind = $1 AND entity_id = $2::uuid`, kind, id).Scan(&raw)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return s.LoadSettings(ctx)
		}
		return out, err
	}
	return parseArenaWinRewardSettings(raw)
}

func (s *ArenaWinRewardStore) SaveSettingsJSON(ctx context.Context, raw []byte) (ArenaWinRewardSettings, error) {
	cur, err := s.LoadSettings(ctx)
	if err != nil {
		return ArenaWinRewardSettings{}, err
	}
	next := cur
	if err := json.Unmarshal(raw, &next); err != nil {
		return ArenaWinRewardSettings{}, err
	}
	var keys map[string]json.RawMessage
	if err := json.Unmarshal(raw, &keys); err != nil {
		return ArenaWinRewardSettings{}, err
	}
	next = preserveMissingSafetyFlags(cur, next, keys)
	return s.SaveSettings(ctx, next)
}

func (s *ArenaWinRewardStore) SaveSettings(ctx context.Context, in ArenaWinRewardSettings) (ArenaWinRewardSettings, error) {
	in.legacySafetyCaps = false
	in = normalizeArenaWinRewardSettings(in, nil)
	in = trimArenaWinRewardSettings(in)
	in = stripUnusedLiveArenaWinRewardCaps(in)
	if err := validateArenaWinRewardSettings(in); err != nil {
		return ArenaWinRewardSettings{}, err
	}
	raw, err := marshalLiveArenaWinRewardSettings(in)
	if err != nil {
		return ArenaWinRewardSettings{}, err
	}
	_, err = s.db.Pool.Exec(ctx, `
		INSERT INTO platform_settings (key, value, updated_at)
		VALUES ('arena_win_rewards', $1::jsonb, NOW())
		ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`, string(raw))
	if err != nil {
		return ArenaWinRewardSettings{}, err
	}
	return in, nil
}

func (s *ArenaWinRewardStore) ChromeJSON(ctx context.Context) ([]byte, error) {
	if !s.ready() {
		return nil, errors.New("database unavailable")
	}
	var raw []byte
	err := s.db.Pool.QueryRow(ctx, `SELECT value FROM platform_settings WHERE key = 'arena_win_rewards_chrome'`).Scan(&raw)
	return raw, err
}

func (s *ArenaWinRewardStore) SaveChrome(ctx context.Context, patch map[string]any) error {
	if !s.ready() {
		return errors.New("database unavailable")
	}
	raw, err := s.ChromeJSON(ctx)
	if err != nil {
		return err
	}
	cur := map[string]any{}
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &cur)
	}
	for k, v := range patch {
		k = strings.TrimSpace(k)
		if k == "" || k == "source" {
			continue
		}
		cur[k] = v
	}
	cur["source"] = "database"
	next, err := json.Marshal(cur)
	if err != nil {
		return err
	}
	_, err = s.db.Pool.Exec(ctx, `
		INSERT INTO platform_settings (key, value, updated_at)
		VALUES ('arena_win_rewards_chrome', $1::jsonb, NOW())
		ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`, string(next))
	return err
}

func trimArenaWinRewardSettings(in ArenaWinRewardSettings) ArenaWinRewardSettings {
	in.CountMode = strings.TrimSpace(in.CountMode)
	in.PodiumRule = strings.TrimSpace(in.PodiumRule)
	in.PodiumPaid = strings.TrimSpace(in.PodiumPaid)
	in.PodiumFundedFree = strings.TrimSpace(in.PodiumFundedFree)
	in.PodiumShowcaseFree = strings.TrimSpace(in.PodiumShowcaseFree)
	in.RateUSD = strings.TrimSpace(in.RateUSD)
	in.RateETB = strings.TrimSpace(in.RateETB)
	in.RatePaidUSD = strings.TrimSpace(in.RatePaidUSD)
	in.RatePaidETB = strings.TrimSpace(in.RatePaidETB)
	in.RateFundedUSD = strings.TrimSpace(in.RateFundedUSD)
	in.RateFundedETB = strings.TrimSpace(in.RateFundedETB)
	in.RateShowcaseUSD = strings.TrimSpace(in.RateShowcaseUSD)
	in.RateShowcaseETB = strings.TrimSpace(in.RateShowcaseETB)
	in.WithdrawalThresholdUSD = strings.TrimSpace(in.WithdrawalThresholdUSD)
	in.WithdrawalThresholdETB = strings.TrimSpace(in.WithdrawalThresholdETB)
	in.BudgetPaid = strings.TrimSpace(in.BudgetPaid)
	in.BudgetFundedFree = strings.TrimSpace(in.BudgetFundedFree)
	in.BudgetShowcaseFree = strings.TrimSpace(in.BudgetShowcaseFree)
	in.MaxRewardPerPlayerCup = strings.TrimSpace(in.MaxRewardPerPlayerCup)
	in.MaxRewardUSD = strings.TrimSpace(in.MaxRewardUSD)
	in.MaxRewardETB = strings.TrimSpace(in.MaxRewardETB)
	in.MaxRewardPaidUSD = strings.TrimSpace(in.MaxRewardPaidUSD)
	in.MaxRewardPaidETB = strings.TrimSpace(in.MaxRewardPaidETB)
	in.MaxRewardFundedUSD = strings.TrimSpace(in.MaxRewardFundedUSD)
	in.MaxRewardFundedETB = strings.TrimSpace(in.MaxRewardFundedETB)
	in.MaxRewardShowcaseUSD = strings.TrimSpace(in.MaxRewardShowcaseUSD)
	in.MaxRewardShowcaseETB = strings.TrimSpace(in.MaxRewardShowcaseETB)
	return in
}

func validPodiumRule(rule string) bool {
	switch strings.TrimSpace(rule) {
	case ArenaWinRewardPodiumAlso, ArenaWinRewardPodiumPrizeOnly, ArenaWinRewardPodiumNoShare:
		return true
	default:
		return false
	}
}

func validateArenaWinRewardSettings(in ArenaWinRewardSettings) error {
	if in.AccountUnlockWins < 1 || in.CupGateWins < 1 {
		return fmt.Errorf("invalid win counts")
	}
	if in.legacySafetyCaps && in.MaxPaidWinsEnabled && !in.MaxPaidWinsUnlimited && in.MaxPaidWinsPerPlayerCup < 1 {
		return fmt.Errorf("invalid win counts")
	}
	if in.MaxWinsPaidEnabled && !in.MaxWinsPaidUnlimited && in.MaxWinsPaid < 1 {
		return fmt.Errorf("invalid win counts")
	}
	if in.MaxWinsFundedEnabled && !in.MaxWinsFundedUnlimited && in.MaxWinsFundedFree < 1 {
		return fmt.Errorf("invalid win counts")
	}
	if in.MaxWinsShowcaseEnabled && !in.MaxWinsShowcaseUnlimited && in.MaxWinsShowcaseFree < 1 {
		return fmt.Errorf("invalid win counts")
	}
	if in.MaxPaidWinsPerPlayerCup < 0 || in.MaxWinsPaid < 0 || in.MaxWinsFundedFree < 0 || in.MaxWinsShowcaseFree < 0 {
		return fmt.Errorf("invalid win counts")
	}
	if in.SameOpponentPaidWinLimit < 0 || in.MinMoves < 0 {
		return fmt.Errorf("invalid safety limits")
	}
	if in.SameOpponentEnabled && !in.SameOpponentUnlimited && in.SameOpponentPaidWinLimit < 1 {
		return fmt.Errorf("invalid safety limits")
	}
	if in.MinMovesEnabled && !in.MinMovesUnlimited && in.MinMoves < 1 {
		return fmt.Errorf("invalid safety limits")
	}
	if in.CountMode != ArenaWinRewardCountAllAfterGate && in.CountMode != ArenaWinRewardCountAfterGate {
		return fmt.Errorf("invalid count mode")
	}
	if !validPodiumRule(in.PodiumRule) || !validPodiumRule(in.PodiumPaid) || !validPodiumRule(in.PodiumFundedFree) || !validPodiumRule(in.PodiumShowcaseFree) {
		return fmt.Errorf("invalid podium rule")
	}
	money := []string{
		in.RateUSD, in.RateETB, in.RatePaidUSD, in.RatePaidETB, in.RateFundedUSD, in.RateFundedETB,
		in.RateShowcaseUSD, in.RateShowcaseETB, in.WithdrawalThresholdUSD, in.WithdrawalThresholdETB,
		in.BudgetPaid, in.BudgetFundedFree, in.BudgetShowcaseFree,
		in.MaxRewardPaidUSD, in.MaxRewardPaidETB,
		in.MaxRewardFundedUSD, in.MaxRewardFundedETB, in.MaxRewardShowcaseUSD, in.MaxRewardShowcaseETB,
	}
	if in.legacySafetyCaps {
		money = append(money, in.MaxRewardUSD, in.MaxRewardETB)
	}
	for _, raw := range money {
		if strings.TrimSpace(raw) == "" {
			return fmt.Errorf("invalid money value")
		}
		if _, err := parseMoney(raw); err != nil {
			return err
		}
	}
	if leftover := strings.TrimSpace(in.MaxRewardPerPlayerCup); leftover != "" {
		if _, err := parseMoney(leftover); err != nil {
			return err
		}
	}
	return nil
}

func keyPresent(keys map[string]json.RawMessage, key string) bool {
	if keys == nil {
		return true
	}
	_, ok := keys[key]
	return ok
}

func moneyIsZero(raw string) bool {
	v, err := parseMoney(raw)
	return err == nil && v <= 0
}

func normalizeArenaWinRewardSettings(in ArenaWinRewardSettings, keys map[string]json.RawMessage) ArenaWinRewardSettings {
	if in.legacySafetyCaps {
		if strings.TrimSpace(in.MaxRewardUSD) == "" && strings.TrimSpace(in.MaxRewardPerPlayerCup) != "" {
			in.MaxRewardUSD = strings.TrimSpace(in.MaxRewardPerPlayerCup)
		}
		if strings.TrimSpace(in.MaxRewardETB) == "" && strings.TrimSpace(in.MaxRewardPerPlayerCup) != "" {
			in.MaxRewardETB = strings.TrimSpace(in.MaxRewardPerPlayerCup)
		}
	}
	if keys == nil {
		return in
	}
	if in.legacySafetyCaps && !keyPresent(keys, "max_paid_wins_enabled") {
		in.MaxPaidWinsEnabled = true
	}
	if in.legacySafetyCaps && !keyPresent(keys, "max_paid_wins_unlimited") {
		in.MaxPaidWinsUnlimited = false
	}
	if !keyPresent(keys, "max_wins_paid_enabled") {
		in.MaxWinsPaidEnabled = true
	}
	if !keyPresent(keys, "max_wins_paid_unlimited") {
		in.MaxWinsPaidUnlimited = false
	}
	if !keyPresent(keys, "max_wins_funded_enabled") {
		in.MaxWinsFundedEnabled = true
	}
	if !keyPresent(keys, "max_wins_funded_unlimited") {
		in.MaxWinsFundedUnlimited = false
	}
	if !keyPresent(keys, "max_wins_showcase_enabled") {
		in.MaxWinsShowcaseEnabled = true
	}
	if !keyPresent(keys, "max_wins_showcase_unlimited") {
		in.MaxWinsShowcaseUnlimited = false
	}
	if in.legacySafetyCaps && !keyPresent(keys, "max_reward_usd_enabled") {
		in.MaxRewardUSDEnabled = true
	}
	if in.legacySafetyCaps && !keyPresent(keys, "max_reward_usd_unlimited") {
		in.MaxRewardUSDUnlimited = moneyIsZero(in.MaxRewardUSD)
	}
	if in.legacySafetyCaps && !keyPresent(keys, "max_reward_etb_enabled") {
		in.MaxRewardETBEnabled = true
	}
	if in.legacySafetyCaps && !keyPresent(keys, "max_reward_etb_unlimited") {
		in.MaxRewardETBUnlimited = moneyIsZero(in.MaxRewardETB)
	}
	if !keyPresent(keys, "max_reward_paid_usd_enabled") {
		in.MaxRewardPaidUSDEnabled = true
	}
	if !keyPresent(keys, "max_reward_paid_usd_unlimited") {
		in.MaxRewardPaidUSDUnlimited = moneyIsZero(in.MaxRewardPaidUSD)
	}
	if !keyPresent(keys, "max_reward_paid_etb_enabled") {
		in.MaxRewardPaidETBEnabled = true
	}
	if !keyPresent(keys, "max_reward_paid_etb_unlimited") {
		in.MaxRewardPaidETBUnlimited = moneyIsZero(in.MaxRewardPaidETB)
	}
	if !keyPresent(keys, "max_reward_funded_usd_enabled") {
		in.MaxRewardFundedUSDEnabled = true
	}
	if !keyPresent(keys, "max_reward_funded_usd_unlimited") {
		in.MaxRewardFundedUSDUnlimited = moneyIsZero(in.MaxRewardFundedUSD)
	}
	if !keyPresent(keys, "max_reward_funded_etb_enabled") {
		in.MaxRewardFundedETBEnabled = true
	}
	if !keyPresent(keys, "max_reward_funded_etb_unlimited") {
		in.MaxRewardFundedETBUnlimited = moneyIsZero(in.MaxRewardFundedETB)
	}
	if !keyPresent(keys, "max_reward_showcase_usd_enabled") {
		in.MaxRewardShowcaseUSDEnabled = true
	}
	if !keyPresent(keys, "max_reward_showcase_usd_unlimited") {
		in.MaxRewardShowcaseUSDUnlimited = moneyIsZero(in.MaxRewardShowcaseUSD)
	}
	if !keyPresent(keys, "max_reward_showcase_etb_enabled") {
		in.MaxRewardShowcaseETBEnabled = true
	}
	if !keyPresent(keys, "max_reward_showcase_etb_unlimited") {
		in.MaxRewardShowcaseETBUnlimited = moneyIsZero(in.MaxRewardShowcaseETB)
	}
	if !keyPresent(keys, "same_opponent_enabled") {
		in.SameOpponentEnabled = in.SameOpponentPaidWinLimit > 0
	}
	if !keyPresent(keys, "same_opponent_unlimited") {
		in.SameOpponentUnlimited = false
	}
	if !keyPresent(keys, "min_moves_enabled") {
		in.MinMovesEnabled = in.MinMoves > 0
	}
	if !keyPresent(keys, "min_moves_unlimited") {
		in.MinMovesUnlimited = false
	}
	if !keyPresent(keys, "budget_paid_enabled") {
		in.BudgetPaidEnabled = true
	}
	if !keyPresent(keys, "budget_paid_unlimited") {
		in.BudgetPaidUnlimited = false
	}
	if !keyPresent(keys, "budget_funded_enabled") {
		in.BudgetFundedEnabled = true
	}
	if !keyPresent(keys, "budget_funded_unlimited") {
		in.BudgetFundedUnlimited = false
	}
	if !keyPresent(keys, "budget_showcase_enabled") {
		in.BudgetShowcaseEnabled = true
	}
	if !keyPresent(keys, "budget_showcase_unlimited") {
		in.BudgetShowcaseUnlimited = false
	}
	return in
}

func preserveMissingSafetyFlags(cur, next ArenaWinRewardSettings, keys map[string]json.RawMessage) ArenaWinRewardSettings {
	keepBool := func(key string, curVal, nextVal bool) bool {
		if keyPresent(keys, key) {
			return nextVal
		}
		return curVal
	}
	next.MaxWinsPaidEnabled = keepBool("max_wins_paid_enabled", cur.MaxWinsPaidEnabled, next.MaxWinsPaidEnabled)
	next.MaxWinsPaidUnlimited = keepBool("max_wins_paid_unlimited", cur.MaxWinsPaidUnlimited, next.MaxWinsPaidUnlimited)
	next.MaxWinsFundedEnabled = keepBool("max_wins_funded_enabled", cur.MaxWinsFundedEnabled, next.MaxWinsFundedEnabled)
	next.MaxWinsFundedUnlimited = keepBool("max_wins_funded_unlimited", cur.MaxWinsFundedUnlimited, next.MaxWinsFundedUnlimited)
	next.MaxWinsShowcaseEnabled = keepBool("max_wins_showcase_enabled", cur.MaxWinsShowcaseEnabled, next.MaxWinsShowcaseEnabled)
	next.MaxWinsShowcaseUnlimited = keepBool("max_wins_showcase_unlimited", cur.MaxWinsShowcaseUnlimited, next.MaxWinsShowcaseUnlimited)
	next.MaxRewardPaidUSDEnabled = keepBool("max_reward_paid_usd_enabled", cur.MaxRewardPaidUSDEnabled, next.MaxRewardPaidUSDEnabled)
	next.MaxRewardPaidUSDUnlimited = keepBool("max_reward_paid_usd_unlimited", cur.MaxRewardPaidUSDUnlimited, next.MaxRewardPaidUSDUnlimited)
	next.MaxRewardPaidETBEnabled = keepBool("max_reward_paid_etb_enabled", cur.MaxRewardPaidETBEnabled, next.MaxRewardPaidETBEnabled)
	next.MaxRewardPaidETBUnlimited = keepBool("max_reward_paid_etb_unlimited", cur.MaxRewardPaidETBUnlimited, next.MaxRewardPaidETBUnlimited)
	next.MaxRewardFundedUSDEnabled = keepBool("max_reward_funded_usd_enabled", cur.MaxRewardFundedUSDEnabled, next.MaxRewardFundedUSDEnabled)
	next.MaxRewardFundedUSDUnlimited = keepBool("max_reward_funded_usd_unlimited", cur.MaxRewardFundedUSDUnlimited, next.MaxRewardFundedUSDUnlimited)
	next.MaxRewardFundedETBEnabled = keepBool("max_reward_funded_etb_enabled", cur.MaxRewardFundedETBEnabled, next.MaxRewardFundedETBEnabled)
	next.MaxRewardFundedETBUnlimited = keepBool("max_reward_funded_etb_unlimited", cur.MaxRewardFundedETBUnlimited, next.MaxRewardFundedETBUnlimited)
	next.MaxRewardShowcaseUSDEnabled = keepBool("max_reward_showcase_usd_enabled", cur.MaxRewardShowcaseUSDEnabled, next.MaxRewardShowcaseUSDEnabled)
	next.MaxRewardShowcaseUSDUnlimited = keepBool("max_reward_showcase_usd_unlimited", cur.MaxRewardShowcaseUSDUnlimited, next.MaxRewardShowcaseUSDUnlimited)
	next.MaxRewardShowcaseETBEnabled = keepBool("max_reward_showcase_etb_enabled", cur.MaxRewardShowcaseETBEnabled, next.MaxRewardShowcaseETBEnabled)
	next.MaxRewardShowcaseETBUnlimited = keepBool("max_reward_showcase_etb_unlimited", cur.MaxRewardShowcaseETBUnlimited, next.MaxRewardShowcaseETBUnlimited)
	next.SameOpponentEnabled = keepBool("same_opponent_enabled", cur.SameOpponentEnabled, next.SameOpponentEnabled)
	next.SameOpponentUnlimited = keepBool("same_opponent_unlimited", cur.SameOpponentUnlimited, next.SameOpponentUnlimited)
	next.MinMovesEnabled = keepBool("min_moves_enabled", cur.MinMovesEnabled, next.MinMovesEnabled)
	next.MinMovesUnlimited = keepBool("min_moves_unlimited", cur.MinMovesUnlimited, next.MinMovesUnlimited)
	next.BudgetPaidEnabled = keepBool("budget_paid_enabled", cur.BudgetPaidEnabled, next.BudgetPaidEnabled)
	next.BudgetPaidUnlimited = keepBool("budget_paid_unlimited", cur.BudgetPaidUnlimited, next.BudgetPaidUnlimited)
	next.BudgetFundedEnabled = keepBool("budget_funded_enabled", cur.BudgetFundedEnabled, next.BudgetFundedEnabled)
	next.BudgetFundedUnlimited = keepBool("budget_funded_unlimited", cur.BudgetFundedUnlimited, next.BudgetFundedUnlimited)
	next.BudgetShowcaseEnabled = keepBool("budget_showcase_enabled", cur.BudgetShowcaseEnabled, next.BudgetShowcaseEnabled)
	next.BudgetShowcaseUnlimited = keepBool("budget_showcase_unlimited", cur.BudgetShowcaseUnlimited, next.BudgetShowcaseUnlimited)
	return next
}

func hasLegacySafetyCapKeys(keys map[string]json.RawMessage) bool {
	if keys == nil {
		return false
	}
	for _, key := range unusedLiveArenaWinRewardKeys {
		if keyPresent(keys, key) {
			return true
		}
	}
	return false
}

var unusedLiveArenaWinRewardKeys = []string{
	"max_paid_wins_per_player_cup",
	"max_paid_wins_enabled",
	"max_paid_wins_unlimited",
	"max_reward_per_player_cup",
	"max_reward_usd",
	"max_reward_usd_enabled",
	"max_reward_usd_unlimited",
	"max_reward_etb",
	"max_reward_etb_enabled",
	"max_reward_etb_unlimited",
}

func stripUnusedLiveArenaWinRewardCaps(in ArenaWinRewardSettings) ArenaWinRewardSettings {
	in.legacySafetyCaps = false
	in.MaxPaidWinsPerPlayerCup = 0
	in.MaxPaidWinsEnabled = false
	in.MaxPaidWinsUnlimited = false
	in.MaxRewardPerPlayerCup = ""
	in.MaxRewardUSD = ""
	in.MaxRewardUSDEnabled = false
	in.MaxRewardUSDUnlimited = false
	in.MaxRewardETB = ""
	in.MaxRewardETBEnabled = false
	in.MaxRewardETBUnlimited = false
	return in
}

func marshalLiveArenaWinRewardSettings(in ArenaWinRewardSettings) ([]byte, error) {
	in = stripUnusedLiveArenaWinRewardCaps(in)
	raw, err := json.Marshal(in)
	if err != nil {
		return nil, err
	}
	var doc map[string]any
	if err := json.Unmarshal(raw, &doc); err != nil {
		return nil, err
	}
	for _, key := range unusedLiveArenaWinRewardKeys {
		delete(doc, key)
	}
	return json.Marshal(doc)
}

func marshalArenaWinRewardCupSnapshot(cfg ArenaWinRewardSettings) ([]byte, error) {
	if cfg.legacySafetyCaps {
		return json.Marshal(cfg)
	}
	return marshalLiveArenaWinRewardSettings(cfg)
}

func LiveArenaWinRewardSettingsMap(cfg ArenaWinRewardSettings) (map[string]any, error) {
	raw, err := marshalLiveArenaWinRewardSettings(cfg)
	if err != nil {
		return nil, err
	}
	out := map[string]any{}
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func knownArenaWinRewardCupType(cupType string) bool {
	switch strings.TrimSpace(cupType) {
	case "paid", "funded_free", "showcase_free":
		return true
	default:
		return false
	}
}

func safetyCapOpen(enabled, unlimited bool) bool {
	return !enabled || unlimited
}

func parseMoney(raw string) (float64, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return 0, fmt.Errorf("invalid money value")
	}
	v, err := strconv.ParseFloat(raw, 64)
	if err != nil || v < 0 {
		return 0, fmt.Errorf("invalid money value")
	}
	return math.Round(v*100) / 100, nil
}

func rateForCurrency(cfg ArenaWinRewardSettings, currency string) float64 {
	return rateForCupType(cfg, "", currency)
}

func rateForCupType(cfg ArenaWinRewardSettings, cupType, currency string) float64 {
	currency = strings.ToUpper(strings.TrimSpace(currency))
	usd, etb := cfg.RateUSD, cfg.RateETB
	switch strings.TrimSpace(cupType) {
	case "paid":
		usd, etb = cfg.RatePaidUSD, cfg.RatePaidETB
	case "funded_free":
		usd, etb = cfg.RateFundedUSD, cfg.RateFundedETB
	case "showcase_free":
		usd, etb = cfg.RateShowcaseUSD, cfg.RateShowcaseETB
	}
	raw := usd
	if currency == "ETB" {
		raw = etb
	}
	v, err := parseMoney(raw)
	if err != nil {
		return 0
	}
	return v
}

func maxRewardForCurrency(cfg ArenaWinRewardSettings, currency string) float64 {
	return maxRewardForCupType(cfg, "", currency)
}

func maxWinsForCupType(cfg ArenaWinRewardSettings, cupType string) int {
	if cfg.legacySafetyCaps && safetyCapOpen(cfg.MaxPaidWinsEnabled, cfg.MaxPaidWinsUnlimited) {
		return 0
	}
	switch strings.TrimSpace(cupType) {
	case "paid":
		if safetyCapOpen(cfg.MaxWinsPaidEnabled, cfg.MaxWinsPaidUnlimited) {
			return 0
		}
		return cfg.MaxWinsPaid
	case "funded_free":
		if safetyCapOpen(cfg.MaxWinsFundedEnabled, cfg.MaxWinsFundedUnlimited) {
			return 0
		}
		return cfg.MaxWinsFundedFree
	case "showcase_free":
		if safetyCapOpen(cfg.MaxWinsShowcaseEnabled, cfg.MaxWinsShowcaseUnlimited) {
			return 0
		}
		return cfg.MaxWinsShowcaseFree
	default:
		if cfg.legacySafetyCaps {
			return cfg.MaxPaidWinsPerPlayerCup
		}
		return 0
	}
}

func maxRewardForCupType(cfg ArenaWinRewardSettings, cupType, currency string) float64 {
	etb := strings.ToUpper(strings.TrimSpace(currency)) == "ETB"
	if cfg.legacySafetyCaps {
		if etb {
			if safetyCapOpen(cfg.MaxRewardETBEnabled, cfg.MaxRewardETBUnlimited) {
				return 0
			}
		} else if safetyCapOpen(cfg.MaxRewardUSDEnabled, cfg.MaxRewardUSDUnlimited) {
			return 0
		}
	}
	usd, etbRaw := cfg.MaxRewardUSD, cfg.MaxRewardETB
	switch strings.TrimSpace(cupType) {
	case "paid":
		if etb {
			if safetyCapOpen(cfg.MaxRewardPaidETBEnabled, cfg.MaxRewardPaidETBUnlimited) {
				return 0
			}
		} else if safetyCapOpen(cfg.MaxRewardPaidUSDEnabled, cfg.MaxRewardPaidUSDUnlimited) {
			return 0
		}
		usd, etbRaw = cfg.MaxRewardPaidUSD, cfg.MaxRewardPaidETB
	case "funded_free":
		if etb {
			if safetyCapOpen(cfg.MaxRewardFundedETBEnabled, cfg.MaxRewardFundedETBUnlimited) {
				return 0
			}
		} else if safetyCapOpen(cfg.MaxRewardFundedUSDEnabled, cfg.MaxRewardFundedUSDUnlimited) {
			return 0
		}
		usd, etbRaw = cfg.MaxRewardFundedUSD, cfg.MaxRewardFundedETB
	case "showcase_free":
		if etb {
			if safetyCapOpen(cfg.MaxRewardShowcaseETBEnabled, cfg.MaxRewardShowcaseETBUnlimited) {
				return 0
			}
		} else if safetyCapOpen(cfg.MaxRewardShowcaseUSDEnabled, cfg.MaxRewardShowcaseUSDUnlimited) {
			return 0
		}
		usd, etbRaw = cfg.MaxRewardShowcaseUSD, cfg.MaxRewardShowcaseETB
	}
	raw := usd
	if etb {
		raw = etbRaw
	}
	v, err := parseMoney(raw)
	if err != nil {
		return 0
	}
	return v
}

func podiumForCupType(cfg ArenaWinRewardSettings, cupType string) string {
	switch strings.TrimSpace(cupType) {
	case "paid":
		return cfg.PodiumPaid
	case "funded_free":
		return cfg.PodiumFundedFree
	case "showcase_free":
		return cfg.PodiumShowcaseFree
	default:
		return cfg.PodiumRule
	}
}

func thresholdForCurrency(cfg ArenaWinRewardSettings, currency string) float64 {
	currency = strings.ToUpper(strings.TrimSpace(currency))
	raw := cfg.WithdrawalThresholdUSD
	if currency == "ETB" {
		raw = cfg.WithdrawalThresholdETB
	}
	v, err := parseMoney(raw)
	if err != nil {
		return 0
	}
	return v
}

func (s *ArenaWinRewardStore) ThresholdForCurrency(ctx context.Context, currency string) (bool, float64, error) {
	cfg, err := s.LoadSettings(ctx)
	if err != nil {
		return false, 0, err
	}
	if !cfg.Enabled {
		return false, 0, nil
	}
	return true, thresholdForCurrency(cfg, currency), nil
}

func eligibleWins(cfg ArenaWinRewardSettings, cupWins int) int {
	return eligibleWinsCapped(cfg, cupWins, maxWinsForCupType(cfg, ""))
}

func eligibleWinsForCupType(cfg ArenaWinRewardSettings, cupType string, cupWins int) int {
	return eligibleWinsCapped(cfg, cupWins, maxWinsForCupType(cfg, cupType))
}

func eligibleWinsCapped(cfg ArenaWinRewardSettings, cupWins, maxWins int) int {
	if cupWins < cfg.CupGateWins {
		return 0
	}
	wins := cupWins
	if cfg.CountMode == ArenaWinRewardCountAfterGate {
		wins = cupWins - cfg.CupGateWins
	}
	if wins < 0 {
		wins = 0
	}
	if maxWins > 0 && wins > maxWins {
		wins = maxWins
	}
	return wins
}

// RecordWin stores one Arena result for reward progress. Idempotent by game and winner.
func (s *ArenaWinRewardStore) RecordWin(ctx context.Context, in ArenaWinRewardWinInput) (ArenaWinRewardRecordResult, error) {
	out := ArenaWinRewardRecordResult{}
	if !s.ready() {
		return out, errors.New("database unavailable")
	}
	in.GameID = strings.TrimSpace(in.GameID)
	in.EntityKind = strings.TrimSpace(in.EntityKind)
	in.EntityID = strings.TrimSpace(in.EntityID)
	in.UserID = strings.TrimSpace(in.UserID)
	in.OpponentID = strings.TrimSpace(in.OpponentID)
	if in.GameID == "" || in.EntityID == "" || in.UserID == "" {
		return out, nil
	}
	if in.EntityKind != CompetitionEntityTournament && in.EntityKind != CompetitionEntityEvent {
		return out, nil
	}
	if stored, berr := s.LoadBoardEnd(ctx, in.GameID); berr == nil && strings.TrimSpace(stored.WinnerID) != "" {
		if strings.TrimSpace(stored.WinnerID) != in.UserID {
			return out, nil
		}
		in.Forfeit = stored.Forfeit
		in.Resign = StopResign(stored.EndReason)
		in.Draw = stored.IsDraw
		if stored.MoveCount > 0 {
			in.MoveCount = stored.MoveCount
		}
		if !stored.EndedAt.IsZero() {
			in.BoardEndedAt = stored.EndedAt.UTC()
		}
	}
	cfg, err := s.LoadSettings(ctx)
	if err != nil {
		return out, err
	}
	out.ProgramEnabled = cfg.Enabled
	out.AccountUnlock = cfg.AccountUnlockWins
	out.CupGate = cfg.CupGateWins
	if !cfg.Enabled {
		tx, err := s.db.Pool.Begin(ctx)
		if err != nil {
			return out, err
		}
		defer tx.Rollback(ctx)
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, in.GameID); err != nil {
			return out, err
		}
		var otherWinner string
		err = tx.QueryRow(ctx, `
			SELECT user_id::text FROM arena_win_reward_wins
			WHERE game_id = $1 AND user_id <> $2::uuid
			LIMIT 1`, in.GameID, in.UserID).Scan(&otherWinner)
		if err == nil && strings.TrimSpace(otherWinner) != "" {
			return out, tx.Commit(ctx)
		}
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return out, err
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO arena_win_reward_wins (
				game_id, entity_kind, entity_id, user_id, opponent_id, counted, skip_reason, move_count
			) VALUES ($1,$2,$3::uuid,$4::uuid,NULLIF($5,'')::uuid,false,'program_off',$6)
			ON CONFLICT (game_id, user_id) DO NOTHING`,
			in.GameID, in.EntityKind, in.EntityID, in.UserID, in.OpponentID, in.MoveCount)
		if err != nil {
			return out, err
		}
		return out, tx.Commit(ctx)
	}
	meta, err := s.loadCupMeta(ctx, in.EntityKind, in.EntityID)
	if err != nil {
		return out, err
	}
	lateLiveWin := false
	if in.BoardEndedAt.IsZero() {
		if stored, berr := s.LoadBoardEnd(ctx, in.GameID); berr == nil && !stored.EndedAt.IsZero() {
			in.BoardEndedAt = stored.EndedAt.UTC()
		}
	}
	if meta.Finished {
		if !rewardWinEndedWhileCupLive(meta.FinishedAt, in.BoardEndedAt) {
			return out, nil
		}
		lateLiveWin = true
		if err := s.EnsureCupRules(ctx, in.EntityKind, in.EntityID); err != nil {
			return out, err
		}
		locked, lerr := s.LoadCupRules(ctx, in.EntityKind, in.EntityID)
		if lerr != nil {
			return out, lerr
		}
		locked.Enabled = cfg.Enabled
		cfg = locked
		out.AccountUnlock = cfg.AccountUnlockWins
		out.CupGate = cfg.CupGateWins
	}
	if s.settings != nil {
		arenaFormat := strings.TrimSpace(s.settings.ClientEnums().HostedEventArenaFormat)
		if arenaFormat == "" || strings.TrimSpace(meta.FormatID) != arenaFormat {
			return out, nil
		}
	}

	skip := ""
	counted := true
	if in.Draw || strings.TrimSpace(in.UserID) == "" {
		counted = false
		skip = "draw"
	} else if in.Resign {
		counted = false
		skip = "resign"
	} else if in.Forfeit && !cfg.CountForfeitWins {
		counted = false
		skip = "forfeit"
	} else if !in.Forfeit && !safetyCapOpen(cfg.MinMovesEnabled, cfg.MinMovesUnlimited) && cfg.MinMoves > 0 && in.MoveCount < cfg.MinMoves {
		counted = false
		skip = "short_game"
	}

	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return out, err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, in.GameID); err != nil {
		return out, err
	}
	var otherWinner string
	err = tx.QueryRow(ctx, `
		SELECT user_id::text FROM arena_win_reward_wins
		WHERE game_id = $1 AND user_id <> $2::uuid
		LIMIT 1`, in.GameID, in.UserID).Scan(&otherWinner)
	if err == nil && strings.TrimSpace(otherWinner) != "" {
		return out, tx.Commit(ctx)
	}
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return out, err
	}

	tag, err := tx.Exec(ctx, `
		INSERT INTO arena_win_reward_wins (
			game_id, entity_kind, entity_id, user_id, opponent_id, counted, skip_reason, move_count
		) VALUES ($1,$2,$3::uuid,$4::uuid,NULLIF($5,'')::uuid,$6,$7,$8)
		ON CONFLICT (game_id, user_id) DO NOTHING`,
		in.GameID, in.EntityKind, in.EntityID, in.UserID, in.OpponentID, counted, skip, in.MoveCount)
	if err != nil {
		return out, err
	}
	if tag.RowsAffected() == 0 {
		return out, tx.Commit(ctx)
	}
	if !counted {
		return out, tx.Commit(ctx)
	}

	var accountWins int
	var unlockedAt *time.Time
	err = tx.QueryRow(ctx, `
		INSERT INTO arena_win_reward_accounts (user_id, arena_wins, updated_at)
		VALUES ($1::uuid, 1, NOW())
		ON CONFLICT (user_id) DO UPDATE
		SET arena_wins = arena_win_reward_accounts.arena_wins + 1, updated_at = NOW()
		RETURNING arena_wins, unlocked_at`, in.UserID).Scan(&accountWins, &unlockedAt)
	if err != nil {
		return out, err
	}
	already := unlockedAt != nil
	unlockedNow := false
	if !already && accountWins >= cfg.AccountUnlockWins {
		unlockAt := time.Now().UTC()
		if !in.BoardEndedAt.IsZero() {
			unlockAt = in.BoardEndedAt.UTC()
		}
		if _, err := tx.Exec(ctx, `
			UPDATE arena_win_reward_accounts SET unlocked_at = $2, updated_at = NOW()
			WHERE user_id = $1::uuid AND unlocked_at IS NULL`, in.UserID, unlockAt); err != nil {
			return out, err
		}
		unlockedNow = true
		already = true
	}

	var cupWins int
	var gateAt *time.Time
	err = tx.QueryRow(ctx, `
		INSERT INTO arena_win_reward_cups (entity_kind, entity_id, user_id, wins, updated_at)
		VALUES ($1,$2::uuid,$3::uuid,1,NOW())
		ON CONFLICT (entity_kind, entity_id, user_id) DO UPDATE
		SET wins = arena_win_reward_cups.wins + 1, updated_at = NOW()
		RETURNING wins, gate_cleared_at`, in.EntityKind, in.EntityID, in.UserID).Scan(&cupWins, &gateAt)
	if err != nil {
		return out, err
	}
	justClear := false
	if gateAt == nil && cupWins >= cfg.CupGateWins {
		if _, err := tx.Exec(ctx, `
			UPDATE arena_win_reward_cups SET gate_cleared_at = NOW(), updated_at = NOW()
			WHERE entity_kind = $1 AND entity_id = $2::uuid AND user_id = $3::uuid AND gate_cleared_at IS NULL`,
			in.EntityKind, in.EntityID, in.UserID); err != nil {
			return out, err
		}
		justClear = true
		gateAt = ptrTime(time.Now().UTC())
	}

	if err := tx.Commit(ctx); err != nil {
		return out, err
	}

	out.Counted = true
	out.AccountWins = accountWins
	out.AlreadyUnlocked = already && !unlockedNow
	out.UnlockedNow = unlockedNow
	out.CupWins = cupWins
	out.CupGateCleared = gateAt != nil
	out.CupGateJustClear = justClear
	out.EligibleWins = 0
	if already {
		cupType := ""
		if meta, merr := s.loadCupMeta(ctx, in.EntityKind, in.EntityID); merr == nil {
			cupType = meta.CupType
		}
		out.EligibleWins = eligibleWinsForCupType(cfg, cupType, cupWins)
	}
	if !already {
		out.MessageKey = "locked"
		out.Left = cfg.AccountUnlockWins - accountWins
		if out.Left < 0 {
			out.Left = 0
		}
	} else if unlockedNow && !out.CupGateCleared {
		out.MessageKey = "unlocked"
	} else if unlockedNow && out.EligibleWins > 0 {
		out.MessageKey = "earned"
	} else if unlockedNow {
		out.MessageKey = "cup_cleared"
	} else if justClear {
		out.MessageKey = "cup_cleared"
	} else if !out.CupGateCleared {
		out.MessageKey = "cup_progress"
		out.Left = cfg.CupGateWins - cupWins
	} else {
		out.MessageKey = "earned"
	}
	finishedNow := lateLiveWin
	if !finishedNow {
		if finishedMeta, merr := s.loadCupMeta(ctx, in.EntityKind, in.EntityID); merr == nil && finishedMeta.Finished {
			finishedNow = true
		}
	}
	if finishedNow {
		out.LateLiveWin = true
		arenaFormat := ""
		if s.settings != nil {
			arenaFormat = strings.TrimSpace(s.settings.ClientEnums().HostedEventArenaFormat)
		}
		if arenaFormat != "" {
			_ = s.RecomputePendingForFinishedCup(ctx, in.EntityKind, in.EntityID, arenaFormat)
		}
	}
	return out, nil
}

func ptrTime(t time.Time) *time.Time { return &t }

func rewardWinEndedWhileCupLive(finishedAt *time.Time, boardEndedAt time.Time) bool {
	if finishedAt == nil || boardEndedAt.IsZero() {
		return false
	}
	return !boardEndedAt.After(finishedAt.UTC())
}

func (s *ArenaWinRewardStore) RememberBoardEnd(ctx context.Context, in ArenaWinRewardBoardEnd) error {
	if !s.ready() {
		return errors.New("database unavailable")
	}
	in.GameID = strings.TrimSpace(in.GameID)
	in.WinnerID = strings.TrimSpace(in.WinnerID)
	in.EndReason = strings.TrimSpace(in.EndReason)
	if in.GameID == "" || in.EndedAt.IsZero() {
		return nil
	}
	_, err := s.db.Pool.Exec(ctx, `
		INSERT INTO arena_win_reward_board_ends (
			game_id, ended_at, winner_id, is_draw, move_count, end_reason, forfeit
		) VALUES ($1, $2, NULLIF($3, ''), $4, $5, $6, $7)
		ON CONFLICT (game_id) DO UPDATE SET
			winner_id = CASE
				WHEN EXCLUDED.end_reason IN ('abort', 'resign') AND NULLIF(EXCLUDED.winner_id, '') IS NULL THEN NULL
				ELSE COALESCE(NULLIF(arena_win_reward_board_ends.winner_id, ''), EXCLUDED.winner_id)
			END,
			is_draw = CASE
				WHEN NULLIF(arena_win_reward_board_ends.winner_id, '') IS NOT NULL THEN arena_win_reward_board_ends.is_draw
				ELSE arena_win_reward_board_ends.is_draw OR EXCLUDED.is_draw
			END,
			move_count = CASE
				WHEN arena_win_reward_board_ends.move_count = 0 THEN EXCLUDED.move_count
				ELSE arena_win_reward_board_ends.move_count
			END,
			end_reason = CASE
				WHEN arena_win_reward_board_ends.end_reason = '' THEN EXCLUDED.end_reason
				ELSE arena_win_reward_board_ends.end_reason
			END,
			forfeit = CASE
				WHEN NULLIF(arena_win_reward_board_ends.winner_id, '') IS NOT NULL THEN arena_win_reward_board_ends.forfeit
				ELSE arena_win_reward_board_ends.forfeit OR EXCLUDED.forfeit
			END`,
		in.GameID, in.EndedAt.UTC(), in.WinnerID, in.IsDraw, in.MoveCount, in.EndReason, in.Forfeit)
	return err
}

func (s *ArenaWinRewardStore) LoadBoardEnd(ctx context.Context, gameID string) (ArenaWinRewardBoardEnd, error) {
	out := ArenaWinRewardBoardEnd{}
	if !s.ready() {
		return out, errors.New("database unavailable")
	}
	gameID = strings.TrimSpace(gameID)
	if gameID == "" {
		return out, nil
	}
	var winner *string
	err := s.db.Pool.QueryRow(ctx, `
		SELECT game_id, ended_at, winner_id, is_draw, move_count, end_reason, forfeit
		FROM arena_win_reward_board_ends
		WHERE game_id = $1`, gameID).Scan(
		&out.GameID, &out.EndedAt, &winner, &out.IsDraw, &out.MoveCount, &out.EndReason, &out.Forfeit)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ArenaWinRewardBoardEnd{}, nil
		}
		return ArenaWinRewardBoardEnd{}, err
	}
	if winner != nil {
		out.WinnerID = strings.TrimSpace(*winner)
	}
	return out, nil
}

type arenaCupMeta struct {
	Title      string
	FormatID   string
	Finished   bool
	FinishedAt *time.Time
	Currency   string
	CupType    string
	DisputeEnd *time.Time
	FrozenPot  float64
	FrozenSet  bool
	CashPrize  bool
}

func (s *ArenaWinRewardStore) loadCupMeta(ctx context.Context, kind, id string) (arenaCupMeta, error) {
	var m arenaCupMeta
	if kind == CompetitionEntityTournament {
		var prize []byte
		var finished *time.Time
		var dispute *time.Time
		var isFree bool
		var fee float64
		var feeCur string
		var display bool
		var frozen *float64
		err := s.db.Pool.QueryRow(ctx, `
			SELECT title, format_id, finished_at, dispute_window_ends_at, is_free,
			       COALESCE(entry_fee_amount,0), COALESCE(entry_fee_currency,''),
			       COALESCE(prize_pool, '{}'::jsonb), COALESCE(prize_pool_display_enabled,false),
			       prize_pool_frozen_amount
			FROM tournaments WHERE id = $1::uuid`, id).Scan(
			&m.Title, &m.FormatID, &finished, &dispute, &isFree, &fee, &feeCur, &prize, &display, &frozen)
		if err != nil {
			return m, err
		}
		m.Finished = finished != nil
		m.FinishedAt = finished
		m.DisputeEnd = dispute
		if frozen != nil {
			m.FrozenSet = true
			m.FrozenPot = *frozen
		}
		pool := map[string]any{}
		_ = json.Unmarshal(prize, &pool)
		t := &Tournament{IsFree: isFree, EntryFeeAmount: fee, EntryFeeCurrency: feeCur, PrizePool: pool, PrizePoolDisplayEnabled: display}
		m.Currency = TournamentCashCurrency(t)
		m.CashPrize = TournamentHasCashPrize(t)
		if !isFree && fee > 0 {
			m.CupType = "paid"
		} else if m.CashPrize {
			m.CupType = "funded_free"
		} else {
			m.CupType = "showcase_free"
		}
		return m, nil
	}
	var finished *time.Time
	var dispute *time.Time
	var isFree bool
	var fee float64
	var feeCur string
	var display, guaranteeOn, held, captured bool
	var guaranteeAmt float64
	var frozen *float64
	var hostCur string
	err := s.db.Pool.QueryRow(ctx, `
		SELECT title, format_id, finished_at, dispute_window_ends_at, is_free_entry,
		       COALESCE(entry_fee_amount,0), COALESCE(entry_fee_currency,''),
		       COALESCE(host_fee_currency,''),
		       COALESCE(prize_pool_display_enabled,false),
		       COALESCE(prize_pool_guarantee_enabled,false),
		       COALESCE(prize_pool_guarantee_amount,0),
		       COALESCE(prize_pool_guarantee_held,false),
		       COALESCE(prize_pool_guarantee_captured,false),
		       prize_pool_frozen_amount
		FROM hosted_events WHERE id = $1::uuid`, id).Scan(
		&m.Title, &m.FormatID, &finished, &dispute, &isFree, &fee, &feeCur, &hostCur, &display,
		&guaranteeOn, &guaranteeAmt, &held, &captured, &frozen)
	if err != nil {
		return m, err
	}
	m.Finished = finished != nil
	m.FinishedAt = finished
	m.DisputeEnd = dispute
	if frozen != nil {
		m.FrozenSet = true
		m.FrozenPot = *frozen
	}
	e := &HostedEvent{
		IsFreeEntry: isFree, EntryFeeAmount: fee, EntryFeeCurrency: feeCur,
		PrizePoolDisplayEnabled: display, PrizePoolGuaranteeEnabled: guaranteeOn,
		PrizePoolGuaranteeAmount: guaranteeAmt, PrizePoolGuaranteeHeld: held,
		PrizePoolGuaranteeCaptured: captured, PrizePoolFrozenAmount: frozen,
	}
	if c := strings.ToUpper(strings.TrimSpace(feeCur)); c != "" {
		m.Currency = c
	} else if c := strings.ToUpper(strings.TrimSpace(hostCur)); c != "" {
		m.Currency = c
	}
	m.CashPrize = EventHasCashPrize(e)
	if !isFree && fee > 0 {
		m.CupType = "paid"
	} else if m.CashPrize {
		m.CupType = "funded_free"
	} else {
		m.CupType = "showcase_free"
	}
	return m, nil
}

func cupTypeCashEnabled(cfg ArenaWinRewardSettings, cupType string) bool {
	switch cupType {
	case "paid":
		return cfg.PaidEnabled
	case "funded_free":
		return cfg.FundedFreeEnabled
	default:
		return cfg.ShowcaseFreeEnabled
	}
}

func cupTypePaysCash(cfg ArenaWinRewardSettings, cupType string) bool {
	if !cupTypeCashEnabled(cfg, cupType) {
		return false
	}
	if cupTypeBudgetOpen(cfg, cupType) {
		return true
	}
	return cupTypeBudget(cfg, cupType) > 0
}

func cupTypeBudgetOpen(cfg ArenaWinRewardSettings, cupType string) bool {
	enabled, unlimited := cupTypeBudgetFlags(cfg, cupType)
	return safetyCapOpen(enabled, unlimited)
}

func cupTypeBudgetLimited(cfg ArenaWinRewardSettings, cupType string) bool {
	return !cupTypeBudgetOpen(cfg, cupType) && cupTypeBudget(cfg, cupType) > 0
}

func cupTypeBudgetFlags(cfg ArenaWinRewardSettings, cupType string) (bool, bool) {
	switch strings.TrimSpace(cupType) {
	case "paid":
		return cfg.BudgetPaidEnabled, cfg.BudgetPaidUnlimited
	case "funded_free":
		return cfg.BudgetFundedEnabled, cfg.BudgetFundedUnlimited
	default:
		return cfg.BudgetShowcaseEnabled, cfg.BudgetShowcaseUnlimited
	}
}

func cupTypeBudget(cfg ArenaWinRewardSettings, cupType string) float64 {
	raw := cfg.BudgetShowcaseFree
	switch cupType {
	case "paid":
		raw = cfg.BudgetPaid
	case "funded_free":
		raw = cfg.BudgetFundedFree
	}
	v, err := parseMoney(raw)
	if err != nil {
		return 0
	}
	return v
}

func budgetRemaining(posted, used float64) float64 {
	left := math.Round((posted-used)*100) / 100
	if left < 0 {
		return 0
	}
	return left
}

// CreatePendingForFinishedCup writes pending reward rows after an Arena finishes. Idempotent.
func (s *ArenaWinRewardStore) CreatePendingForFinishedCup(ctx context.Context, kind, id, arenaFormat string) error {
	return s.writeFinishedCupRewardRows(ctx, kind, id, arenaFormat, false)
}

// RecomputePendingForFinishedCup updates still-open reward rows after a late live win is recorded.
func (s *ArenaWinRewardStore) RecomputePendingForFinishedCup(ctx context.Context, kind, id, arenaFormat string) error {
	return s.writeFinishedCupRewardRows(ctx, kind, id, arenaFormat, true)
}

func (s *ArenaWinRewardStore) writeFinishedCupRewardRows(ctx context.Context, kind, id, arenaFormat string, rewrite bool) error {
	if !s.ready() {
		return errors.New("database unavailable")
	}
	cfg, err := s.LoadSettings(ctx)
	if err != nil || !cfg.Enabled {
		return err
	}
	meta, err := s.loadCupMeta(ctx, kind, id)
	if err != nil {
		return err
	}
	if !meta.Finished || strings.TrimSpace(meta.FormatID) != strings.TrimSpace(arenaFormat) {
		return nil
	}
	if err := s.EnsureCupRules(ctx, kind, id); err != nil {
		return err
	}
	cfg, err = s.LoadCupRules(ctx, kind, id)
	if err != nil {
		return err
	}
	if !cfg.Enabled {
		return nil
	}
	cashOn := cupTypePaysCash(cfg, meta.CupType)
	if rewardMustWaitForPrizeFreeze(meta.CashPrize, meta.FrozenSet) {
		return nil
	}
	if meta.CupType != "showcase_free" && meta.FrozenPot > 0 && meta.DisputeEnd == nil {
		wait, werr := s.mustWaitForPrizeEscrow(ctx, kind, id)
		if werr != nil {
			return werr
		}
		if wait {
			return nil
		}
	}
	currency := strings.ToUpper(strings.TrimSpace(meta.Currency))
	rate := 0.0
	if cashOn && currency != "" {
		rate = rateForCupType(cfg, meta.CupType, currency)
	} else if cashOn {
		if rateForCupType(cfg, meta.CupType, "USD") <= 0 && rateForCupType(cfg, meta.CupType, "ETB") <= 0 {
			cashOn = false
		}
	}
	if rate <= 0 && currency != "" {
		cashOn = false
	}

	var existing int
	if err := s.db.Pool.QueryRow(ctx, `
		SELECT COUNT(*) FROM arena_win_reward_payouts WHERE entity_kind = $1 AND entity_id = $2::uuid`,
		kind, id).Scan(&existing); err != nil {
		return err
	}
	if existing > 0 {
		if !rewrite {
			return nil
		}
		var locked int
		if err := s.db.Pool.QueryRow(ctx, `
			SELECT COUNT(*) FROM arena_win_reward_payouts
			WHERE entity_kind = $1 AND entity_id = $2::uuid AND status IN ('settled','failed')`,
			kind, id).Scan(&locked); err != nil {
			return err
		}
		if locked > 0 {
			return nil
		}
	}

	rows, err := s.db.Pool.Query(ctx, `
		SELECT c.user_id::text, c.wins, a.unlocked_at
		FROM arena_win_reward_cups c
		LEFT JOIN arena_win_reward_accounts a ON a.user_id = c.user_id
		WHERE c.entity_kind = $1 AND c.entity_id = $2::uuid`, kind, id)
	if err != nil {
		return err
	}
	defer rows.Close()

	type cand struct {
		userID   string
		wins     int
		unlocked bool
	}
	cands := make([]cand, 0)
	for rows.Next() {
		var c cand
		var unlocked *time.Time
		if err := rows.Scan(&c.userID, &c.wins, &unlocked); err != nil {
			return err
		}
		c.unlocked = unlocked != nil && (meta.FinishedAt == nil || !unlocked.After(meta.FinishedAt.UTC()))
		cands = append(cands, c)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	seen := map[string]struct{}{}
	for _, c := range cands {
		seen[c.userID] = struct{}{}
	}
	entrants, eerr := s.ListCupEntrantIDs(ctx, kind, id)
	if eerr != nil {
		return eerr
	}
	for _, uid := range entrants {
		if _, ok := seen[uid]; ok {
			continue
		}
		var unlockedAt *time.Time
		_ = s.db.Pool.QueryRow(ctx, `
			SELECT unlocked_at FROM arena_win_reward_accounts WHERE user_id = $1::uuid`, uid).Scan(&unlockedAt)
		cands = append(cands, cand{userID: uid, wins: 0, unlocked: unlockedAt != nil && (meta.FinishedAt == nil || !unlockedAt.After(meta.FinishedAt.UTC()))})
		seen[uid] = struct{}{}
	}

	prizeUsers := map[string]struct{}{}
	podiumUsers := map[string]struct{}{}
	prow, err := s.db.Pool.Query(ctx, `
		SELECT user_id::text, placement, amount
		FROM competition_prize_payouts
		WHERE entity_kind = $1 AND entity_id = $2::uuid`, kind, id)
	if err != nil {
		return err
	}
	for prow.Next() {
		var uid string
		var place int
		var amt float64
		if err := prow.Scan(&uid, &place, &amt); err != nil {
			prow.Close()
			return err
		}
		if amt > 0 {
			prizeUsers[uid] = struct{}{}
		}
		if place >= 1 && place <= 3 && amt > 0 {
			podiumUsers[uid] = struct{}{}
		}
	}
	prow.Close()

	budget := 0.0
	if cupTypeBudgetLimited(cfg, meta.CupType) {
		budget = cupTypeBudget(cfg, meta.CupType)
	}
	podiumRule := podiumForCupType(cfg, meta.CupType)

	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var spent float64
	if budget > 0 {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, "arena_win_reward_budget:"+meta.CupType); err != nil {
			return err
		}
		var spentErr error
		spent, spentErr = s.spentForCupType(ctx, meta.CupType)
		if spentErr != nil {
			return spentErr
		}
		if rewrite {
			var thisCup float64
			if err := tx.QueryRow(ctx, `
				SELECT COALESCE(SUM(amount),0) FROM arena_win_reward_payouts
				WHERE entity_kind = $1 AND entity_id = $2::uuid AND status IN ('pending','settled')`,
				kind, id).Scan(&thisCup); err != nil {
				return err
			}
			spent -= thisCup
			if spent < 0 {
				spent = 0
			}
		}
	}

	for _, c := range cands {
		status := ArenaWinRewardStatusPending
		reason := ""
		eligible := 0
		amount := 0.0
		if !c.unlocked {
			status = ArenaWinRewardStatusSkipped
			reason = "account_locked"
		} else if c.wins < cfg.CupGateWins {
			status = ArenaWinRewardStatusSkipped
			reason = "cup_gate"
		} else {
			eligible = eligibleWinsForCupType(cfg, meta.CupType, c.wins)
		}
		if status == ArenaWinRewardStatusPending && !cashOn {
			status = ArenaWinRewardStatusSkipped
			reason = "cash_off"
			if _, ok := prizeUsers[c.userID]; ok {
				reason = "prize_share"
			}
			amount = 0
		}
		if status == ArenaWinRewardStatusPending {
			if podiumRule == ArenaWinRewardPodiumPrizeOnly {
				if _, ok := podiumUsers[c.userID]; ok {
					status = ArenaWinRewardStatusSkipped
					reason = "podium_prize_only"
				}
			}
			if podiumRule == ArenaWinRewardPodiumNoShare {
				if _, ok := prizeUsers[c.userID]; ok {
					status = ArenaWinRewardStatusSkipped
					reason = "prize_share"
				}
			}
		}
		if status == ArenaWinRewardStatusPending && !safetyCapOpen(cfg.SameOpponentEnabled, cfg.SameOpponentUnlimited) && cfg.SameOpponentPaidWinLimit > 0 {
			eligible = s.capSameOpponent(ctx, kind, id, c.userID, eligible, cfg, meta.CupType)
			if eligible <= 0 {
				status = ArenaWinRewardStatusSkipped
				reason = "same_opponent"
			}
		}
		rowCurrency := currency
		rowRate := rate
		if rowCurrency == "" {
			rowCurrency = s.playerWalletCurrency(ctx, c.userID)
		}
		if cashOn && rowCurrency != "" {
			rowRate = rateForCupType(cfg, meta.CupType, rowCurrency)
		}
		if status == ArenaWinRewardStatusPending && (rowCurrency == "" || rowRate <= 0) {
			status = ArenaWinRewardStatusSkipped
			reason = "cash_off"
			amount = 0
		}
		if status == ArenaWinRewardStatusPending {
			amount = math.Round(float64(eligible)*rowRate*100) / 100
			maxReward := maxRewardForCupType(cfg, meta.CupType, rowCurrency)
			if maxReward > 0 && amount > maxReward {
				amount = maxReward
			}
			if amount <= 0 {
				status = ArenaWinRewardStatusSkipped
				reason = "zero_amount"
			}
		}
		if status == ArenaWinRewardStatusPending && budget > 0 && spent+amount > budget {
			status = ArenaWinRewardStatusSkipped
			reason = "budget"
			amount = 0
		}
		if status == ArenaWinRewardStatusPending {
			spent += amount
		}
		insertSQL := `
			INSERT INTO arena_win_reward_payouts (
				entity_kind, entity_id, user_id, eligible_wins, rate, amount, currency, status, skip_reason
			) VALUES ($1,$2::uuid,$3::uuid,$4,$5,$6,$7,$8,$9)
			ON CONFLICT (entity_kind, entity_id, user_id) DO NOTHING`
		if rewrite {
			insertSQL = `
			INSERT INTO arena_win_reward_payouts (
				entity_kind, entity_id, user_id, eligible_wins, rate, amount, currency, status, skip_reason
			) VALUES ($1,$2::uuid,$3::uuid,$4,$5,$6,$7,$8,$9)
			ON CONFLICT (entity_kind, entity_id, user_id) DO UPDATE SET
				eligible_wins = EXCLUDED.eligible_wins,
				rate = EXCLUDED.rate,
				amount = EXCLUDED.amount,
				currency = EXCLUDED.currency,
				status = EXCLUDED.status,
				skip_reason = EXCLUDED.skip_reason,
				updated_at = NOW()
			WHERE arena_win_reward_payouts.status IN ('pending','skipped')`
		}
		_, err := tx.Exec(ctx, insertSQL,
			kind, id, c.userID, eligible, rowRate, amount, rowCurrency, status, reason)
		if err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

type arenaWinRewardBudgetUsage struct {
	Pending float64
	Settled float64
}

func (u arenaWinRewardBudgetUsage) Used() float64 {
	return math.Round((u.Pending+u.Settled)*100) / 100
}

func (s *ArenaWinRewardStore) spentForCupType(ctx context.Context, cupType string) (float64, error) {
	usage, err := s.budgetUsageForCupType(ctx, cupType)
	if err != nil {
		return 0, err
	}
	return usage.Used(), nil
}

func (s *ArenaWinRewardStore) budgetUsageForCupType(ctx context.Context, cupType string) (arenaWinRewardBudgetUsage, error) {
	var out arenaWinRewardBudgetUsage
	rows, err := s.db.Pool.Query(ctx, `
		SELECT entity_kind, entity_id::text, status, COALESCE(SUM(amount),0)
		FROM arena_win_reward_payouts
		WHERE status IN ('pending','settled')
		GROUP BY entity_kind, entity_id, status`)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var kind, id, status string
		var amt float64
		if err := rows.Scan(&kind, &id, &status, &amt); err != nil {
			return out, err
		}
		meta, err := s.loadCupMeta(ctx, kind, id)
		if err != nil {
			return out, err
		}
		if meta.CupType != cupType {
			continue
		}
		if status == ArenaWinRewardStatusSettled {
			out.Settled += amt
		} else {
			out.Pending += amt
		}
	}
	out.Pending = math.Round(out.Pending*100) / 100
	out.Settled = math.Round(out.Settled*100) / 100
	return out, rows.Err()
}

func (s *ArenaWinRewardStore) AttachBudgetUsage(ctx context.Context, settings map[string]any, cfg ArenaWinRewardSettings) error {
	if settings == nil {
		return nil
	}
	attach := func(cupType, usedKey, remainingKey, pendingKey, settledKey string) error {
		usage, err := s.budgetUsageForCupType(ctx, cupType)
		if err != nil {
			return err
		}
		settings[pendingKey] = fmt.Sprintf("%.2f", usage.Pending)
		settings[settledKey] = fmt.Sprintf("%.2f", usage.Settled)
		settings[usedKey] = fmt.Sprintf("%.2f", usage.Used())
		if cupTypeBudgetOpen(cfg, cupType) {
			settings[remainingKey] = ""
			return nil
		}
		settings[remainingKey] = fmt.Sprintf("%.2f", budgetRemaining(cupTypeBudget(cfg, cupType), usage.Used()))
		return nil
	}
	if err := attach("paid", "budget_paid_used", "budget_paid_remaining", "budget_paid_pending", "budget_paid_settled"); err != nil {
		return err
	}
	if err := attach("funded_free", "budget_funded_used", "budget_funded_remaining", "budget_funded_pending", "budget_funded_settled"); err != nil {
		return err
	}
	return attach("showcase_free", "budget_showcase_used", "budget_showcase_remaining", "budget_showcase_pending", "budget_showcase_settled")
}

func (s *ArenaWinRewardStore) playerWalletCurrency(ctx context.Context, userID string) string {
	currency := ""
	_ = s.db.Pool.QueryRow(ctx, `
		SELECT currency FROM wallets WHERE user_id = $1::uuid
		ORDER BY updated_at DESC LIMIT 1`, userID).Scan(&currency)
	return strings.ToUpper(strings.TrimSpace(currency))
}

func (s *ArenaWinRewardStore) capSameOpponent(ctx context.Context, kind, id, userID string, eligible int, cfg ArenaWinRewardSettings, cupType string) int {
	limit := cfg.SameOpponentPaidWinLimit
	if safetyCapOpen(cfg.SameOpponentEnabled, cfg.SameOpponentUnlimited) || limit <= 0 {
		return eligible
	}
	maxWins := maxWinsForCupType(cfg, cupType)
	rows, err := s.db.Pool.Query(ctx, `
		SELECT COALESCE(w.opponent_id::text,'')
		FROM arena_win_reward_wins w
		LEFT JOIN arena_win_reward_board_ends b ON b.game_id = w.game_id
		WHERE w.entity_kind = $1 AND w.entity_id = $2::uuid AND w.user_id = $3::uuid AND w.counted = true
		ORDER BY COALESCE(b.ended_at, w.created_at) ASC, w.id ASC`, kind, id, userID)
	if err != nil {
		return 0
	}
	defer rows.Close()
	seen := 0
	paidWindow := 0
	allowed := 0
	oppCount := map[string]int{}
	for rows.Next() {
		var opp string
		if err := rows.Scan(&opp); err != nil {
			return 0
		}
		seen++
		if cfg.CountMode == ArenaWinRewardCountAfterGate && seen <= cfg.CupGateWins {
			continue
		}
		paidWindow++
		if maxWins > 0 && paidWindow > maxWins {
			break
		}
		oppCount[opp]++
		if oppCount[opp] <= limit {
			allowed++
		}
	}
	if err := rows.Err(); err != nil {
		return 0
	}
	if allowed < eligible {
		return allowed
	}
	return eligible
}

func (s *ArenaWinRewardStore) ListPendingDue(ctx context.Context, now time.Time, openReport string) ([]ArenaWinRewardPayout, error) {
	if !s.ready() {
		return nil, errors.New("database unavailable")
	}
	hours := 0
	if s.settings != nil {
		window, werr := disputeWindowDuration(s.settings.ClientEnums())
		if werr != nil {
			return nil, werr
		}
		hours = int(window / time.Hour)
	} else {
		return nil, errors.New("dispute window unavailable")
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT p.id::text, p.entity_kind, p.entity_id::text, p.user_id::text, p.eligible_wins,
		       p.rate, p.amount, p.currency, p.status, p.skip_reason, p.ledger_tx_id::text, p.settled_at,
		       COALESCE(t.title, he.title, '')
		FROM arena_win_reward_payouts p
		LEFT JOIN tournaments t ON p.entity_kind = 'tournament' AND p.entity_id = t.id
		LEFT JOIN hosted_events he ON p.entity_kind = 'event' AND p.entity_id = he.id
		WHERE p.status = 'pending' AND p.amount > 0
		  AND (
		    (p.entity_kind = 'tournament' AND t.finished_at IS NOT NULL AND (
		      (t.dispute_window_ends_at IS NOT NULL AND t.dispute_window_ends_at <= $1)
		      OR (t.dispute_window_ends_at IS NULL AND t.finished_at + ($3 * INTERVAL '1 hour') <= $1)
		    ))
		    OR
		    (p.entity_kind = 'event' AND he.finished_at IS NOT NULL AND (
		      (he.dispute_window_ends_at IS NOT NULL AND he.dispute_window_ends_at <= $1)
		      OR (he.dispute_window_ends_at IS NULL AND he.finished_at + ($3 * INTERVAL '1 hour') <= $1)
		    ))
		  )
		  AND NOT (
		    $2 <> ''
		    AND (
		      (p.entity_kind = 'tournament' AND EXISTS (
		        SELECT 1 FROM tournament_reports tr WHERE tr.tournament_id = p.entity_id AND tr.status = $2
		      ))
		      OR
		      (p.entity_kind = 'event' AND EXISTS (
		        SELECT 1 FROM hosted_event_reports her WHERE her.event_id = p.entity_id AND her.status = $2
		      ))
		    )
		  )
		ORDER BY p.created_at ASC`, now.UTC(), strings.TrimSpace(openReport), hours)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]ArenaWinRewardPayout, 0)
	for rows.Next() {
		var p ArenaWinRewardPayout
		var ledger *string
		if err := rows.Scan(&p.ID, &p.EntityKind, &p.EntityID, &p.UserID, &p.EligibleWins,
			&p.Rate, &p.Amount, &p.Currency, &p.Status, &p.SkipReason, &ledger, &p.SettledAt, &p.EntityTitle); err != nil {
			return nil, err
		}
		p.LedgerTxID = ledger
		out = append(out, p)
	}
	return out, rows.Err()
}

func (s *ArenaWinRewardStore) LoadPendingPayout(ctx context.Context, id string) (ArenaWinRewardPayout, bool, error) {
	var p ArenaWinRewardPayout
	if !s.ready() {
		return p, false, errors.New("database unavailable")
	}
	id = strings.TrimSpace(id)
	if id == "" {
		return p, false, nil
	}
	var ledger *string
	err := s.db.Pool.QueryRow(ctx, `
		SELECT p.id::text, p.entity_kind, p.entity_id::text, p.user_id::text, p.eligible_wins,
		       p.rate, p.amount, p.currency, p.status, p.skip_reason, p.ledger_tx_id::text, p.settled_at
		FROM arena_win_reward_payouts p
		WHERE p.id = $1::uuid`, id).Scan(
		&p.ID, &p.EntityKind, &p.EntityID, &p.UserID, &p.EligibleWins,
		&p.Rate, &p.Amount, &p.Currency, &p.Status, &p.SkipReason, &ledger, &p.SettledAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return p, false, nil
		}
		return p, false, err
	}
	p.LedgerTxID = ledger
	if p.Status != ArenaWinRewardStatusPending || p.Amount <= 0 {
		return p, false, nil
	}
	return p, true, nil
}

func (s *ArenaWinRewardStore) ExistingRewardLedgerID(ctx context.Context, payoutID string) (string, error) {
	if !s.ready() {
		return "", errors.New("database unavailable")
	}
	payoutID = strings.TrimSpace(payoutID)
	if payoutID == "" {
		return "", nil
	}
	var ledgerID string
	err := s.db.Pool.QueryRow(ctx, `
		SELECT id::text FROM wallet_ledger
		WHERE reference = $1 AND kind = 'arena_win_reward_payout'
		LIMIT 1`, "arena_win_reward_payout:"+payoutID).Scan(&ledgerID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", nil
		}
		return "", err
	}
	return ledgerID, nil
}

func (s *ArenaWinRewardStore) MarkSettled(ctx context.Context, id, ledgerID string) error {
	_, err := s.db.Pool.Exec(ctx, `
		UPDATE arena_win_reward_payouts
		SET status = 'settled', ledger_tx_id = NULLIF($2,'')::uuid, settled_at = NOW(), updated_at = NOW()
		WHERE id = $1::uuid AND status = 'pending'`, id, ledgerID)
	return err
}

func (s *ArenaWinRewardStore) MarkFailed(ctx context.Context, id string) error {
	_, err := s.db.Pool.Exec(ctx, `
		UPDATE arena_win_reward_payouts SET status = 'failed', updated_at = NOW()
		WHERE id = $1::uuid AND status = 'pending'`, id)
	return err
}

func ArenaWinRewardPayoutStatusOK(status string) bool {
	switch strings.TrimSpace(status) {
	case "", ArenaWinRewardStatusPending, ArenaWinRewardStatusSettled, ArenaWinRewardStatusFailed, ArenaWinRewardStatusSkipped:
		return true
	default:
		return false
	}
}

func (s *ArenaWinRewardStore) ListPayouts(ctx context.Context, q, status string, skip, limit int) ([]ArenaWinRewardPayout, int, error) {
	if !s.ready() {
		return nil, 0, errors.New("unavailable")
	}
	if skip < 0 {
		return nil, 0, errors.New("skip invalid")
	}
	if limit <= 0 {
		return nil, 0, errors.New("limit required")
	}
	q = strings.TrimSpace(q)
	status = strings.TrimSpace(status)
	if !ArenaWinRewardPayoutStatusOK(status) {
		return nil, 0, errors.New("status invalid")
	}
	const where = `
		WHERE ($1 = '' OR p.user_id::text ILIKE '%' || $1 || '%' OR COALESCE(t.title, he.title, '') ILIKE '%' || $1 || '%')
		  AND ($2 = '' OR p.status = $2)`
	var total int
	if err := s.db.Pool.QueryRow(ctx, `
		SELECT COUNT(*)
		FROM arena_win_reward_payouts p
		LEFT JOIN tournaments t ON p.entity_kind = 'tournament' AND p.entity_id = t.id
		LEFT JOIN hosted_events he ON p.entity_kind = 'event' AND p.entity_id = he.id
		`+where, q, status).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT p.id::text, p.entity_kind, p.entity_id::text, p.user_id::text, p.eligible_wins,
		       p.rate, p.amount, p.currency, p.status, p.skip_reason, p.ledger_tx_id::text, p.settled_at,
		       COALESCE(t.title, he.title, '')
		FROM arena_win_reward_payouts p
		LEFT JOIN tournaments t ON p.entity_kind = 'tournament' AND p.entity_id = t.id
		LEFT JOIN hosted_events he ON p.entity_kind = 'event' AND p.entity_id = he.id
		`+where+`
		ORDER BY p.created_at DESC
		LIMIT $3 OFFSET $4`, q, status, limit, skip)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := make([]ArenaWinRewardPayout, 0)
	for rows.Next() {
		var p ArenaWinRewardPayout
		var ledger *string
		if err := rows.Scan(&p.ID, &p.EntityKind, &p.EntityID, &p.UserID, &p.EligibleWins,
			&p.Rate, &p.Amount, &p.Currency, &p.Status, &p.SkipReason, &ledger, &p.SettledAt, &p.EntityTitle); err != nil {
			return nil, 0, err
		}
		p.LedgerTxID = ledger
		out = append(out, p)
	}
	return out, total, rows.Err()
}

type ArenaWinRewardPlayerSummary struct {
	Enabled               bool    `json:"enabled"`
	AccountWins           int     `json:"account_wins"`
	AccountUnlockWins     int     `json:"account_unlock_wins"`
	AccountUnlocked       bool    `json:"account_unlocked"`
	AccountWinsLeft       int     `json:"account_wins_left"`
	CupEntityKind         string  `json:"cup_entity_kind,omitempty"`
	CupEntityID           string  `json:"cup_entity_id,omitempty"`
	CupTitle              string  `json:"cup_title,omitempty"`
	CupWins               int     `json:"cup_wins"`
	CupGateWins           int     `json:"cup_gate_wins"`
	CupWinsLeft           int     `json:"cup_wins_left"`
	CupGateCleared        bool    `json:"cup_gate_cleared"`
	CupFinished           bool    `json:"cup_finished"`
	CupType               string  `json:"cup_type,omitempty"`
	EligibleWins          int     `json:"eligible_wins"`
	Rate                  float64 `json:"rate"`
	Currency              string  `json:"currency"`
	PendingCupAmount      float64 `json:"pending_cup_amount"`
	PendingSettleAmount   float64 `json:"pending_settle_amount"`
	SettledAmount         float64 `json:"settled_amount"`
	Threshold             float64 `json:"threshold"`
	Status                string  `json:"status"`
	MaxPaidWins           *int    `json:"max_paid_wins,omitempty"`
	MaxPaidWinsUnlimited  *bool   `json:"max_paid_wins_unlimited,omitempty"`
	MaxReward             string  `json:"max_reward,omitempty"`
	MaxRewardUnlimited    *bool   `json:"max_reward_unlimited,omitempty"`
	SameOpponentLimit     int     `json:"same_opponent_limit"`
	SameOpponentUnlimited bool    `json:"same_opponent_unlimited"`
	MinMoves              int     `json:"min_moves"`
	MinMovesUnlimited     bool    `json:"min_moves_unlimited"`
}

func fillPlayerSafetyLimits(out *ArenaWinRewardPlayerSummary, cfg ArenaWinRewardSettings) {
	if out == nil {
		return
	}
	if knownArenaWinRewardCupType(out.CupType) {
		wins := maxWinsForCupType(cfg, out.CupType)
		winsUnlimited := wins <= 0
		out.MaxPaidWins = &wins
		out.MaxPaidWinsUnlimited = &winsUnlimited
		cap := maxRewardForCupType(cfg, out.CupType, out.Currency)
		capUnlimited := cap <= 0
		out.MaxRewardUnlimited = &capUnlimited
		if cap > 0 {
			out.MaxReward = fmt.Sprintf("%.2f", cap)
		} else {
			out.MaxReward = ""
		}
	} else {
		out.MaxPaidWins = nil
		out.MaxPaidWinsUnlimited = nil
		out.MaxReward = ""
		out.MaxRewardUnlimited = nil
	}
	out.SameOpponentUnlimited = safetyCapOpen(cfg.SameOpponentEnabled, cfg.SameOpponentUnlimited) || cfg.SameOpponentPaidWinLimit <= 0
	out.SameOpponentLimit = cfg.SameOpponentPaidWinLimit
	out.MinMovesUnlimited = safetyCapOpen(cfg.MinMovesEnabled, cfg.MinMovesUnlimited) || cfg.MinMoves <= 0
	out.MinMoves = cfg.MinMoves
}

func (s *ArenaWinRewardStore) PlayerSummary(ctx context.Context, userID, currency, arenaFormat, entityKind, entityID string) (ArenaWinRewardPlayerSummary, error) {
	out := ArenaWinRewardPlayerSummary{Currency: strings.ToUpper(strings.TrimSpace(currency))}
	cfg, err := s.LoadSettings(ctx)
	if err != nil {
		return out, err
	}
	liveEnabled := cfg.Enabled
	liveThresholdUSD := cfg.WithdrawalThresholdUSD
	liveThresholdETB := cfg.WithdrawalThresholdETB
	out.Enabled = liveEnabled
	out.AccountUnlockWins = cfg.AccountUnlockWins
	out.CupGateWins = cfg.CupGateWins
	out.Rate = rateForCurrency(cfg, out.Currency)
	out.Threshold = thresholdForCurrency(cfg, out.Currency)
	if out.Currency == "" {
		out.Rate = 0
		out.Threshold = 0
	}
	if !s.ready() || strings.TrimSpace(userID) == "" {
		fillPlayerSafetyLimits(&out, cfg)
		return out, nil
	}
	var wins int
	var unlocked *time.Time
	err = s.db.Pool.QueryRow(ctx, `
		SELECT COALESCE(arena_wins,0), unlocked_at FROM arena_win_reward_accounts WHERE user_id = $1::uuid`, userID).
		Scan(&wins, &unlocked)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return out, err
	}
	out.AccountWins = wins
	out.AccountUnlocked = unlocked != nil
	out.AccountWinsLeft = cfg.AccountUnlockWins - wins
	if out.AccountWinsLeft < 0 {
		out.AccountWinsLeft = 0
	}

	var kind, id, title string
	var finished *time.Time
	cupHasPayout := false
	cupLockedStatus := ""
	entityKind = strings.TrimSpace(entityKind)
	entityID = strings.TrimSpace(entityID)
	if entityKind != "" && entityID != "" {
		kind, id, title, finished, err = s.loadViewerArenaCup(ctx, userID, arenaFormat, entityKind, entityID)
	} else {
		kind, id, title, finished, err = s.pickViewerArenaCup(ctx, userID, arenaFormat)
	}
	if err == nil {
		out.CupEntityKind = kind
		out.CupEntityID = id
		out.CupTitle = title
		out.CupFinished = finished != nil
		if out.CupFinished {
			if snap, serr := s.LoadCupRules(ctx, kind, id); serr == nil {
				cfg = snap
				out.AccountUnlockWins = cfg.AccountUnlockWins
				out.CupGateWins = cfg.CupGateWins
				out.AccountWinsLeft = cfg.AccountUnlockWins - wins
				if out.AccountWinsLeft < 0 {
					out.AccountWinsLeft = 0
				}
			}
		}
		if meta, merr := s.loadCupMeta(ctx, kind, id); merr == nil {
			out.CupType = meta.CupType
			cupCurrency := strings.ToUpper(strings.TrimSpace(meta.Currency))
			if cupCurrency != "" && (out.Currency == "" || (entityKind != "" && entityID != "")) {
				out.Currency = cupCurrency
			}
			out.Rate = rateForCupType(cfg, meta.CupType, out.Currency)
			out.Threshold = thresholdForCurrency(ArenaWinRewardSettings{
				WithdrawalThresholdUSD: liveThresholdUSD,
				WithdrawalThresholdETB: liveThresholdETB,
			}, out.Currency)
			if !cupTypePaysCash(cfg, meta.CupType) {
				out.Rate = 0
			}
		}
		var cupWins int
		var gate *time.Time
		_ = s.db.Pool.QueryRow(ctx, `
			SELECT wins, gate_cleared_at FROM arena_win_reward_cups
			WHERE entity_kind = $1 AND entity_id = $2::uuid AND user_id = $3::uuid`,
			kind, id, userID).Scan(&cupWins, &gate)
		out.CupWins = cupWins
		out.CupGateCleared = gate != nil || cupWins >= cfg.CupGateWins
		out.CupWinsLeft = cfg.CupGateWins - cupWins
		if out.CupWinsLeft < 0 {
			out.CupWinsLeft = 0
		}
		if out.AccountUnlocked {
			out.EligibleWins = eligibleWinsForCupType(cfg, out.CupType, cupWins)
			if !safetyCapOpen(cfg.SameOpponentEnabled, cfg.SameOpponentUnlimited) && cfg.SameOpponentPaidWinLimit > 0 && out.EligibleWins > 0 {
				out.EligibleWins = s.capSameOpponent(ctx, kind, id, userID, out.EligibleWins, cfg, out.CupType)
			}
			out.PendingCupAmount = math.Round(float64(out.EligibleWins)*out.Rate*100) / 100
			maxReward := maxRewardForCupType(cfg, out.CupType, out.Currency)
			if maxReward > 0 && out.PendingCupAmount > maxReward {
				out.PendingCupAmount = maxReward
			}
			if out.Rate <= 0 {
				out.PendingCupAmount = 0
			}
		}
		if out.CupFinished {
			var lockedRate, lockedAmt float64
			var lockedStatus, lockedCurrency string
			var lockedWins int
			if qerr := s.db.Pool.QueryRow(ctx, `
				SELECT rate, amount, status, eligible_wins, currency FROM arena_win_reward_payouts
				WHERE entity_kind = $1 AND entity_id = $2::uuid AND user_id = $3::uuid`,
				kind, id, userID).Scan(&lockedRate, &lockedAmt, &lockedStatus, &lockedWins, &lockedCurrency); qerr == nil {
				cupHasPayout = true
				cupLockedStatus = lockedStatus
				out.Rate = lockedRate
				if strings.TrimSpace(lockedCurrency) != "" {
					out.Currency = strings.ToUpper(strings.TrimSpace(lockedCurrency))
				}
				out.EligibleWins = lockedWins
				if lockedStatus == ArenaWinRewardStatusPending || lockedStatus == ArenaWinRewardStatusSettled {
					out.PendingCupAmount = lockedAmt
				} else {
					out.PendingCupAmount = 0
				}
			}
		}
	}

	if strings.TrimSpace(out.Currency) != "" {
		_ = s.db.Pool.QueryRow(ctx, `
			SELECT COALESCE(SUM(amount),0) FROM arena_win_reward_payouts
			WHERE user_id = $1::uuid AND status = 'pending' AND currency = $2`,
			userID, out.Currency).Scan(&out.PendingSettleAmount)
		_ = s.db.Pool.QueryRow(ctx, `
			SELECT COALESCE(SUM(amount),0) FROM arena_win_reward_payouts
			WHERE user_id = $1::uuid AND status = 'settled' AND currency = $2`,
			userID, out.Currency).Scan(&out.SettledAmount)
	}

	switch {
	case !liveEnabled:
		out.Status = "off"
	case !out.AccountUnlocked:
		out.Status = "locked"
	case out.CupEntityID == "":
		out.Status = "empty"
	case !out.CupGateCleared && !out.CupFinished:
		out.Status = "cup_gate"
	case out.CupGateCleared && !out.CupFinished:
		out.Status = "cleared"
	case out.PendingSettleAmount > 0:
		out.Status = "pending_settle"
	case out.SettledAmount > 0:
		out.Status = "settled"
	case out.CupFinished:
		out.Status = "no_reward"
	default:
		out.Status = "settled"
	}
	if liveEnabled && out.AccountUnlocked && out.CupFinished && kind != "" && id != "" {
		finishWaiting := false
		if !cupHasPayout {
			if ready, rerr := s.CupRewardFinishReady(ctx, kind, id); rerr == nil && !ready {
				finishWaiting = true
			}
		}
		lobbyScoped := entityKind != "" && entityID != ""
		if lobbyScoped {
			switch {
			case finishWaiting:
				out.Status = "pending_settle"
			case cupHasPayout && cupLockedStatus == ArenaWinRewardStatusPending:
				out.Status = "pending_settle"
			case cupHasPayout && cupLockedStatus == ArenaWinRewardStatusSettled:
				out.Status = "settled"
			default:
				out.Status = "no_reward"
			}
		} else if finishWaiting {
			out.Status = "pending_settle"
		}
	}
	fillPlayerSafetyLimits(&out, cfg)
	return out, nil
}

func (s *ArenaWinRewardStore) approvedEventEntryStatus() string {
	if s == nil || s.settings == nil {
		return ""
	}
	return strings.TrimSpace(s.settings.ClientEnums().HostedEventEntryApproved)
}

func (s *ArenaWinRewardStore) pickViewerArenaCup(ctx context.Context, userID, arenaFormat string) (kind, id, title string, finished *time.Time, err error) {
	approved := s.approvedEventEntryStatus()
	err = s.db.Pool.QueryRow(ctx, `
		SELECT kind, id, title, finished_at FROM (
			SELECT 'tournament'::text AS kind, t.id::text AS id, t.title, t.finished_at, t.started_at
			FROM tournament_entries e
			JOIN tournaments t ON t.id = e.tournament_id
			WHERE e.user_id = $1::uuid AND t.format_id = $2 AND t.started_at IS NOT NULL AND t.finished_at IS NULL
			UNION ALL
			SELECT 'event'::text, he.id::text, he.title, he.finished_at, he.started_at
			FROM hosted_event_entries e
			JOIN hosted_events he ON he.id = e.event_id
			WHERE e.user_id = $1::uuid AND he.format_id = $2 AND he.started_at IS NOT NULL AND he.finished_at IS NULL
			  AND $3 <> '' AND e.status = $3
		) live
		ORDER BY started_at DESC
		LIMIT 1`, userID, arenaFormat, approved).Scan(&kind, &id, &title, &finished)
	if err == nil {
		return kind, id, title, finished, nil
	}
	err = s.db.Pool.QueryRow(ctx, `
		SELECT kind, id, title, finished_at FROM (
			SELECT 'tournament'::text AS kind, t.id::text AS id, t.title, t.finished_at, t.started_at
			FROM tournament_entries e
			JOIN tournaments t ON t.id = e.tournament_id
			WHERE e.user_id = $1::uuid AND t.format_id = $2 AND t.started_at IS NOT NULL
			UNION ALL
			SELECT 'event'::text, he.id::text, he.title, he.finished_at, he.started_at
			FROM hosted_event_entries e
			JOIN hosted_events he ON he.id = e.event_id
			WHERE e.user_id = $1::uuid AND he.format_id = $2 AND he.started_at IS NOT NULL
			  AND $3 <> '' AND e.status = $3
		) anycup
		ORDER BY started_at DESC
		LIMIT 1`, userID, arenaFormat, approved).Scan(&kind, &id, &title, &finished)
	return kind, id, title, finished, err
}

func (s *ArenaWinRewardStore) loadViewerArenaCup(ctx context.Context, userID, arenaFormat, entityKind, entityID string) (kind, id, title string, finished *time.Time, err error) {
	if entityKind == CompetitionEntityTournament {
		err = s.db.Pool.QueryRow(ctx, `
			SELECT 'tournament', t.id::text, t.title, t.finished_at
			FROM tournament_entries e
			JOIN tournaments t ON t.id = e.tournament_id
			WHERE e.user_id = $1::uuid AND t.id = $2::uuid AND t.format_id = $3`,
			userID, entityID, arenaFormat).Scan(&kind, &id, &title, &finished)
		return kind, id, title, finished, err
	}
	if entityKind == CompetitionEntityEvent {
		approved := s.approvedEventEntryStatus()
		if approved == "" {
			return "", "", "", nil, pgx.ErrNoRows
		}
		err = s.db.Pool.QueryRow(ctx, `
			SELECT 'event', he.id::text, he.title, he.finished_at
			FROM hosted_event_entries e
			JOIN hosted_events he ON he.id = e.event_id
			WHERE e.user_id = $1::uuid AND he.id = $2::uuid AND he.format_id = $3 AND e.status = $4`,
			userID, entityID, arenaFormat, approved).Scan(&kind, &id, &title, &finished)
		return kind, id, title, finished, err
	}
	return "", "", "", nil, pgx.ErrNoRows
}

type ArenaWinRewardCupPlayer struct {
	UserID   string
	Wins     int
	Unlocked bool
}

func (s *ArenaWinRewardStore) CupRewardFinishReady(ctx context.Context, kind, id string) (bool, error) {
	cfg, err := s.LoadSettings(ctx)
	if err != nil {
		return false, err
	}
	if !cfg.Enabled {
		return false, nil
	}
	meta, err := s.loadCupMeta(ctx, kind, id)
	if err != nil {
		return false, err
	}
	if !meta.Finished {
		return false, nil
	}
	if rewardMustWaitForPrizeFreeze(meta.CashPrize, meta.FrozenSet) {
		return false, nil
	}
	if meta.CupType != "showcase_free" && meta.FrozenPot > 0 && meta.DisputeEnd == nil {
		wait, werr := s.mustWaitForPrizeEscrow(ctx, kind, id)
		if werr != nil {
			return false, werr
		}
		if wait {
			return false, nil
		}
	}
	return true, nil
}

func rewardMustWaitForPrizeFreeze(cashPrize bool, frozenSet bool) bool {
	return cashPrize && !frozenSet
}

func rewardMustWaitForPrizeRows(prizeRows int, disputeOpen bool, frozen float64, canWrite bool) bool {
	if prizeRows > 0 || disputeOpen || frozen <= 0 {
		return false
	}
	return canWrite
}

func (s *ArenaWinRewardStore) mustWaitForPrizeEscrow(ctx context.Context, kind, id string) (bool, error) {
	var prizeRows int
	if err := s.db.Pool.QueryRow(ctx, `
		SELECT COUNT(*) FROM competition_prize_payouts
		WHERE entity_kind = $1 AND entity_id = $2::uuid`, kind, id).Scan(&prizeRows); err != nil {
		return false, err
	}
	if prizeRows > 0 {
		return false, nil
	}
	entryApproved := ""
	if s.settings != nil {
		entryApproved = strings.TrimSpace(s.settings.ClientEnums().HostedEventEntryApproved)
	}
	canWrite, err := NewCompetitionPrizeStore(s.db, s.settings).WouldWriteFinishPayoutRows(ctx, kind, id, entryApproved)
	if err != nil {
		return false, err
	}
	return rewardMustWaitForPrizeRows(prizeRows, false, 1, canWrite), nil
}

func (s *ArenaWinRewardStore) CupPaysWinRewardCash(ctx context.Context, kind, id string) (bool, error) {
	cfg, err := s.LoadSettings(ctx)
	if err != nil {
		return false, err
	}
	if !cfg.Enabled {
		return false, nil
	}
	meta, err := s.loadCupMeta(ctx, kind, id)
	if err != nil {
		return false, err
	}
	if !cupTypePaysCash(cfg, meta.CupType) {
		return false, nil
	}
	currency := strings.ToUpper(strings.TrimSpace(meta.Currency))
	if currency != "" {
		return rateForCupType(cfg, meta.CupType, currency) > 0, nil
	}
	return rateForCupType(cfg, meta.CupType, "USD") > 0 || rateForCupType(cfg, meta.CupType, "ETB") > 0, nil
}

func (s *ArenaWinRewardStore) ListCupEntrantIDs(ctx context.Context, kind, id string) ([]string, error) {
	if !s.ready() {
		return nil, errors.New("database unavailable")
	}
	kind = strings.TrimSpace(kind)
	id = strings.TrimSpace(id)
	if kind == CompetitionEntityTournament {
		rows, err := s.db.Pool.Query(ctx, `
			SELECT user_id::text FROM tournament_entries WHERE tournament_id = $1::uuid`, id)
		if err != nil {
			return nil, err
		}
		defer rows.Close()
		out := make([]string, 0)
		for rows.Next() {
			var uid string
			if err := rows.Scan(&uid); err != nil {
				return nil, err
			}
			if uid = strings.TrimSpace(uid); uid != "" {
				out = append(out, uid)
			}
		}
		return out, rows.Err()
	}
	if kind != CompetitionEntityEvent {
		return nil, nil
	}
	approved := s.approvedEventEntryStatus()
	if approved == "" {
		return nil, errors.New("hosted event approved status unavailable")
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT user_id::text FROM hosted_event_entries
		WHERE event_id = $1::uuid AND status = $2`, id, approved)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]string, 0)
	for rows.Next() {
		var uid string
		if err := rows.Scan(&uid); err != nil {
			return nil, err
		}
		if uid = strings.TrimSpace(uid); uid != "" {
			out = append(out, uid)
		}
	}
	return out, rows.Err()
}

type ArenaWinRewardCupRef struct {
	Kind string
	ID   string
}

func (s *ArenaWinRewardStore) ListFinishedArenasMissingRewards(ctx context.Context, arenaFormat string) ([]ArenaWinRewardCupRef, error) {
	if !s.ready() {
		return nil, errors.New("database unavailable")
	}
	arenaFormat = strings.TrimSpace(arenaFormat)
	if arenaFormat == "" {
		return nil, errors.New("arena format unavailable")
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT 'tournament'::text, t.id::text
		FROM tournaments t
		WHERE t.finished_at IS NOT NULL AND trim(t.format_id) = $1
		  AND (
		    EXISTS (
		      SELECT 1 FROM arena_win_reward_cups c
		      WHERE c.entity_kind = 'tournament' AND c.entity_id = t.id
		    )
		    OR EXISTS (
		      SELECT 1 FROM arena_win_reward_wins w
		      WHERE w.entity_kind = 'tournament' AND w.entity_id = t.id
		    )
		    OR EXISTS (
		      SELECT 1 FROM arena_win_reward_cup_rules r
		      WHERE r.entity_kind = 'tournament' AND r.entity_id = t.id
		    )
		    OR EXISTS (
		      SELECT 1 FROM tournament_bracket_matches mx
		      JOIN arena_win_reward_board_ends bx
		        ON bx.game_id = COALESCE(mx.game_id::text, 'match:' || mx.id::text)
		      WHERE mx.tournament_id = t.id
		        AND NULLIF(trim(bx.winner_id), '') IS NOT NULL
		    )
		  )
		  AND NOT EXISTS (
		    SELECT 1 FROM arena_win_reward_payouts p
		    WHERE p.entity_kind = 'tournament' AND p.entity_id = t.id
		  )
		UNION ALL
		SELECT 'event'::text, he.id::text
		FROM hosted_events he
		WHERE he.finished_at IS NOT NULL AND trim(he.format_id) = $1
		  AND (
		    EXISTS (
		      SELECT 1 FROM arena_win_reward_cups c
		      WHERE c.entity_kind = 'event' AND c.entity_id = he.id
		    )
		    OR EXISTS (
		      SELECT 1 FROM arena_win_reward_wins w
		      WHERE w.entity_kind = 'event' AND w.entity_id = he.id
		    )
		    OR EXISTS (
		      SELECT 1 FROM arena_win_reward_cup_rules r
		      WHERE r.entity_kind = 'event' AND r.entity_id = he.id
		    )
		    OR EXISTS (
		      SELECT 1 FROM hosted_event_bracket_matches mx
		      JOIN arena_win_reward_board_ends bx
		        ON bx.game_id = COALESCE(mx.game_id::text, 'match:' || mx.id::text)
		      WHERE mx.event_id = he.id
		        AND NULLIF(trim(bx.winner_id), '') IS NOT NULL
		    )
		  )
		  AND NOT EXISTS (
		    SELECT 1 FROM arena_win_reward_payouts p
		    WHERE p.entity_kind = 'event' AND p.entity_id = he.id
		  )
		ORDER BY 1, 2`, arenaFormat)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]ArenaWinRewardCupRef, 0)
	for rows.Next() {
		var ref ArenaWinRewardCupRef
		if err := rows.Scan(&ref.Kind, &ref.ID); err != nil {
			return nil, err
		}
		out = append(out, ref)
	}
	return out, rows.Err()
}

func (s *ArenaWinRewardStore) ListFinishedArenasRewritableRewards(ctx context.Context, arenaFormat string) ([]ArenaWinRewardCupRef, error) {
	if !s.ready() {
		return nil, errors.New("database unavailable")
	}
	arenaFormat = strings.TrimSpace(arenaFormat)
	if arenaFormat == "" {
		return nil, errors.New("arena format unavailable")
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT p.entity_kind, p.entity_id::text
		FROM arena_win_reward_payouts p
		LEFT JOIN tournaments t ON p.entity_kind = 'tournament' AND p.entity_id = t.id
		LEFT JOIN hosted_events he ON p.entity_kind = 'event' AND p.entity_id = he.id
		WHERE (
		    (p.entity_kind = 'tournament' AND t.finished_at IS NOT NULL AND trim(t.format_id) = $1)
		    OR (p.entity_kind = 'event' AND he.finished_at IS NOT NULL AND trim(he.format_id) = $1)
		  )
		GROUP BY p.entity_kind, p.entity_id
		HAVING COUNT(*) FILTER (WHERE p.status IN ('settled','failed')) = 0
		   AND COUNT(*) FILTER (WHERE p.status IN ('pending','skipped')) > 0
		   AND (
		     EXISTS (
		       SELECT 1 FROM arena_win_reward_cups c
		       WHERE c.entity_kind = p.entity_kind AND c.entity_id = p.entity_id
		         AND c.updated_at > MIN(p.updated_at)
		     )
		     OR EXISTS (
		       SELECT 1 FROM competition_prize_payouts pz
		       WHERE pz.entity_kind = p.entity_kind AND pz.entity_id = p.entity_id
		         AND pz.created_at > MIN(p.updated_at)
		     )
		   )
		ORDER BY 1, 2`, arenaFormat)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]ArenaWinRewardCupRef, 0)
	for rows.Next() {
		var ref ArenaWinRewardCupRef
		if err := rows.Scan(&ref.Kind, &ref.ID); err != nil {
			return nil, err
		}
		out = append(out, ref)
	}
	return out, rows.Err()
}

func (s *ArenaWinRewardStore) ListUnrecordedArenaWins(ctx context.Context, arenaFormat, tournamentDone, eventDone string) ([]ArenaWinRewardWinInput, error) {
	if !s.ready() {
		return nil, errors.New("database unavailable")
	}
	arenaFormat = strings.TrimSpace(arenaFormat)
	tournamentDone = strings.TrimSpace(tournamentDone)
	eventDone = strings.TrimSpace(eventDone)
	if arenaFormat == "" || tournamentDone == "" || eventDone == "" {
		return nil, errors.New("arena repair enums unavailable")
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT 'tournament', m.tournament_id::text,
		       COALESCE(m.game_id::text, 'match:' || m.id::text),
		       COALESCE(NULLIF(trim(b.winner_id), ''), m.winner_id::text, h.winner_id::text),
		       COALESCE(m.player_a_id::text, ''), COALESCE(m.player_b_id::text, ''),
		       COALESCE(b.ended_at, CASE WHEN m.winner_id IS NOT NULL THEN m.finished_at END, h.finished_at),
		       COALESCE(h.end_reason, b.end_reason, ''),
		       COALESCE(h.move_count, b.move_count, 0),
		       h.game_id IS NOT NULL, COALESCE(h.is_draw, b.is_draw, false), h.winner_id::text,
		       CASE
		         WHEN h.game_id IS NOT NULL THEN false
		         WHEN b.game_id IS NOT NULL THEN COALESCE(b.forfeit, false)
		         ELSE true
		       END
		FROM tournament_bracket_matches m
		JOIN tournaments t ON t.id = m.tournament_id
		LEFT JOIN match_history h ON m.game_id IS NOT NULL AND h.game_id = m.game_id
		LEFT JOIN arena_win_reward_board_ends b ON b.game_id = COALESCE(m.game_id::text, 'match:' || m.id::text)
		WHERE trim(t.format_id) = $1
		  AND COALESCE(m.is_bye, false) = false
		  AND COALESCE(NULLIF(trim(b.winner_id), ''), m.winner_id::text, h.winner_id::text) IS NOT NULL
		  AND COALESCE(b.ended_at, CASE WHEN m.winner_id IS NOT NULL THEN m.finished_at END, h.finished_at) IS NOT NULL
		  AND (
		    h.winner_id IS NOT NULL
		    OR (m.status = $2 AND m.winner_id IS NOT NULL)
		    OR (NULLIF(trim(b.winner_id), '') IS NOT NULL AND COALESCE(b.is_draw, false) = false AND b.ended_at IS NOT NULL)
		  )
		  AND (t.finished_at IS NULL OR COALESCE(b.ended_at, CASE WHEN m.winner_id IS NOT NULL THEN m.finished_at END, h.finished_at) <= t.finished_at)
		  AND (
		    t.finished_at IS NULL
		    OR EXISTS (SELECT 1 FROM arena_win_reward_cup_rules r WHERE r.entity_kind = 'tournament' AND r.entity_id = t.id)
		    OR EXISTS (SELECT 1 FROM arena_win_reward_wins w0 WHERE w0.entity_kind = 'tournament' AND w0.entity_id = t.id)
		    OR EXISTS (
		      SELECT 1 FROM tournament_bracket_matches mx
		      JOIN arena_win_reward_board_ends bx
		        ON bx.game_id = COALESCE(mx.game_id::text, 'match:' || mx.id::text)
		      WHERE mx.tournament_id = t.id
		        AND NULLIF(trim(bx.winner_id), '') IS NOT NULL
		    )
		  )
		  AND NOT EXISTS (
		    SELECT 1 FROM arena_win_reward_wins w
		    WHERE w.game_id = COALESCE(m.game_id::text, 'match:' || m.id::text)
		      AND w.user_id::text = COALESCE(NULLIF(trim(b.winner_id), ''), m.winner_id::text, h.winner_id::text)
		  )
		UNION ALL
		SELECT 'event', m.event_id::text,
		       COALESCE(m.game_id::text, 'match:' || m.id::text),
		       COALESCE(NULLIF(trim(b.winner_id), ''), m.winner_id::text, h.winner_id::text),
		       COALESCE(m.player_a_id::text, ''), COALESCE(m.player_b_id::text, ''),
		       COALESCE(b.ended_at, CASE WHEN m.winner_id IS NOT NULL THEN m.finished_at END, h.finished_at),
		       COALESCE(h.end_reason, b.end_reason, ''),
		       COALESCE(h.move_count, b.move_count, 0),
		       h.game_id IS NOT NULL, COALESCE(h.is_draw, b.is_draw, false), h.winner_id::text,
		       CASE
		         WHEN h.game_id IS NOT NULL THEN false
		         WHEN b.game_id IS NOT NULL THEN COALESCE(b.forfeit, false)
		         ELSE true
		       END
		FROM hosted_event_bracket_matches m
		JOIN hosted_events he ON he.id = m.event_id
		LEFT JOIN match_history h ON m.game_id IS NOT NULL AND h.game_id = m.game_id
		LEFT JOIN arena_win_reward_board_ends b ON b.game_id = COALESCE(m.game_id::text, 'match:' || m.id::text)
		WHERE trim(he.format_id) = $1
		  AND COALESCE(m.is_bye, false) = false
		  AND COALESCE(NULLIF(trim(b.winner_id), ''), m.winner_id::text, h.winner_id::text) IS NOT NULL
		  AND COALESCE(b.ended_at, CASE WHEN m.winner_id IS NOT NULL THEN m.finished_at END, h.finished_at) IS NOT NULL
		  AND (
		    h.winner_id IS NOT NULL
		    OR (m.status = $3 AND m.winner_id IS NOT NULL)
		    OR (NULLIF(trim(b.winner_id), '') IS NOT NULL AND COALESCE(b.is_draw, false) = false AND b.ended_at IS NOT NULL)
		  )
		  AND (he.finished_at IS NULL OR COALESCE(b.ended_at, CASE WHEN m.winner_id IS NOT NULL THEN m.finished_at END, h.finished_at) <= he.finished_at)
		  AND (
		    he.finished_at IS NULL
		    OR EXISTS (SELECT 1 FROM arena_win_reward_cup_rules r WHERE r.entity_kind = 'event' AND r.entity_id = he.id)
		    OR EXISTS (SELECT 1 FROM arena_win_reward_wins w0 WHERE w0.entity_kind = 'event' AND w0.entity_id = he.id)
		    OR EXISTS (
		      SELECT 1 FROM hosted_event_bracket_matches mx
		      JOIN arena_win_reward_board_ends bx
		        ON bx.game_id = COALESCE(mx.game_id::text, 'match:' || mx.id::text)
		      WHERE mx.event_id = he.id
		        AND NULLIF(trim(bx.winner_id), '') IS NOT NULL
		    )
		  )
		  AND NOT EXISTS (
		    SELECT 1 FROM arena_win_reward_wins w
		    WHERE w.game_id = COALESCE(m.game_id::text, 'match:' || m.id::text)
		      AND w.user_id::text = COALESCE(NULLIF(trim(b.winner_id), ''), m.winner_id::text, h.winner_id::text)
		  )`, arenaFormat, tournamentDone, eventDone)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]ArenaWinRewardWinInput, 0)
	for rows.Next() {
		var kind, entityID, gameID, winnerID, playerA, playerB, endReason string
		var finishedAt *time.Time
		var moveCount int
		var hasHistory, isDraw, forfeit bool
		var historyWinner *string
		if err := rows.Scan(&kind, &entityID, &gameID, &winnerID, &playerA, &playerB, &finishedAt, &endReason, &moveCount, &hasHistory, &isDraw, &historyWinner, &forfeit); err != nil {
			return nil, err
		}
		if isDraw || finishedAt == nil || strings.TrimSpace(winnerID) == "" {
			continue
		}
		if hasHistory && (historyWinner == nil || strings.TrimSpace(*historyWinner) == "") {
			continue
		}
		opp := playerB
		if winnerID == playerB {
			opp = playerA
		}
		out = append(out, ArenaWinRewardWinInput{
			GameID: gameID, EntityKind: kind, EntityID: entityID, UserID: winnerID, OpponentID: opp,
			MoveCount: moveCount, Forfeit: forfeit, Resign: StopResign(endReason), Draw: isDraw,
			BoardEndedAt: finishedAt.UTC(),
		})
	}
	return out, rows.Err()
}

func (s *ArenaWinRewardStore) ListCupPlayers(ctx context.Context, kind, id string) ([]ArenaWinRewardCupPlayer, error) {
	if !s.ready() {
		return nil, errors.New("database unavailable")
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT c.user_id::text, c.wins, a.unlocked_at
		FROM arena_win_reward_cups c
		LEFT JOIN arena_win_reward_accounts a ON a.user_id = c.user_id
		WHERE c.entity_kind = $1 AND c.entity_id = $2::uuid`, kind, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]ArenaWinRewardCupPlayer, 0)
	for rows.Next() {
		var p ArenaWinRewardCupPlayer
		var unlocked *time.Time
		if err := rows.Scan(&p.UserID, &p.Wins, &unlocked); err != nil {
			return nil, err
		}
		p.Unlocked = unlocked != nil
		out = append(out, p)
	}
	return out, rows.Err()
}

func (s *ArenaWinRewardStore) PrizeShareUsers(ctx context.Context, kind, id string) (map[string]struct{}, error) {
	out := map[string]struct{}{}
	if !s.ready() {
		return out, errors.New("database unavailable")
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT user_id::text
		FROM competition_prize_payouts
		WHERE entity_kind = $1 AND entity_id = $2::uuid AND amount > 0`, kind, id)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var uid string
		if err := rows.Scan(&uid); err != nil {
			return out, err
		}
		if uid = strings.TrimSpace(uid); uid != "" {
			out[uid] = struct{}{}
		}
	}
	return out, rows.Err()
}

func (s *ArenaWinRewardStore) ListPayoutsForCup(ctx context.Context, kind, id string) ([]ArenaWinRewardPayout, error) {
	rows, err := s.db.Pool.Query(ctx, `
		SELECT p.id::text, p.entity_kind, p.entity_id::text, p.user_id::text, p.eligible_wins,
		       p.rate, p.amount, p.currency, p.status, p.skip_reason, p.ledger_tx_id::text, p.settled_at,
		       ''
		FROM arena_win_reward_payouts p
		WHERE p.entity_kind = $1 AND p.entity_id = $2::uuid`, kind, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]ArenaWinRewardPayout, 0)
	for rows.Next() {
		var p ArenaWinRewardPayout
		var ledger *string
		if err := rows.Scan(&p.ID, &p.EntityKind, &p.EntityID, &p.UserID, &p.EligibleWins,
			&p.Rate, &p.Amount, &p.Currency, &p.Status, &p.SkipReason, &ledger, &p.SettledAt, &p.EntityTitle); err != nil {
			return nil, err
		}
		p.LedgerTxID = ledger
		out = append(out, p)
	}
	return out, rows.Err()
}

type ArenaWinRewardViewerAmount struct {
	Amount   float64
	Currency string
	Status   string
}

func (s *ArenaWinRewardStore) ViewerRewardsAmong(ctx context.Context, userID, entityKind string, ids []string) (map[string]ArenaWinRewardViewerAmount, error) {
	out := map[string]ArenaWinRewardViewerAmount{}
	if !s.ready() || strings.TrimSpace(userID) == "" || len(ids) == 0 {
		return out, nil
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT entity_id::text, amount, currency, status
		FROM arena_win_reward_payouts
		WHERE user_id = $1::uuid AND entity_kind = $2 AND entity_id::text = ANY($3::text[])
		  AND amount > 0 AND status IN ('pending','settled')`, userID, entityKind, ids)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var id, cur, status string
		var amt float64
		if err := rows.Scan(&id, &amt, &cur, &status); err != nil {
			return out, err
		}
		out[id] = ArenaWinRewardViewerAmount{Amount: amt, Currency: cur, Status: status}
	}
	return out, rows.Err()
}

func (s *ArenaWinRewardStore) AccountProgress(ctx context.Context, userID, arenaFormat string) (map[string]any, error) {
	cfg, err := s.LoadSettings(ctx)
	if err != nil {
		return nil, err
	}
	currency := ""
	_ = s.db.Pool.QueryRow(ctx, `
		SELECT currency FROM wallets WHERE user_id = $1::uuid
		ORDER BY updated_at DESC LIMIT 1`, userID).Scan(&currency)
	sum, err := s.PlayerSummary(ctx, userID, strings.ToUpper(strings.TrimSpace(currency)), arenaFormat, "", "")
	if err != nil {
		return nil, err
	}
	settings, err := LiveArenaWinRewardSettingsMap(cfg)
	if err != nil {
		return nil, err
	}
	return map[string]any{
		"settings": settings,
		"summary":  sum,
	}, nil
}
