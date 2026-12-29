package store

import (
	"context"
	"encoding/json"
	"os"
	"strings"
	"sync"
	"time"

	"dama/apps/api/internal/db"
)

type FeatureFlags struct {
	VSAIEnabled                           bool     `json:"vs_ai_enabled"`
	OTPRequired                           bool     `json:"otp_required"`
	PaidGamesEnabled                      bool     `json:"paid_games_enabled"`
	GoLiveEnabled                         bool     `json:"go_live_enabled"`
	CashRmgEnabled                        bool     `json:"cash_rmg_enabled"`
	CashPhoneKycRequired                  bool     `json:"cash_phone_kyc_required"`
	CashPhoneOtpRequired                  bool     `json:"cash_phone_otp_required"`
	CashRmgDisabledCountries              []string `json:"cash_rmg_disabled_countries"`
	HostedEventsEnabled                   bool     `json:"hosted_events_enabled"`
	PublicEventsEnabled                   bool     `json:"public_events_enabled"`
	PublicEventMatchesRated               bool     `json:"public_event_matches_rated"`
	PrizePoolDisplayEnabled               bool     `json:"prize_pool_display_enabled"`
	PrizePoolGuaranteeEnabled             bool     `json:"prize_pool_guarantee_enabled"`
	FreeCupFundedPrizeEnabled             bool     `json:"free_cup_funded_prize_enabled"`
	CupCampaignEnabled                    bool     `json:"cup_campaign_enabled"`
	OfficialSponsorPrizeCommissionEnabled bool     `json:"official_sponsor_prize_commission_enabled"`
	CommunityHostPrizeCommissionEnabled   bool     `json:"community_host_prize_commission_enabled"`
	KycAutoApprove                        bool     `json:"kyc_auto_approve"`
	// GeoPreferDeviceGps default ON: HTML5/device GPS may enrich /geo/locate.
	// When false: locate is IP-only (clients should skip sending lat/lng).
	GeoPreferDeviceGps  bool           `json:"geo_prefer_device_gps"`
	EthiopiaPaymentMode string         `json:"-"` // internal gateway mode; public APIs map via PublicChannel
	AIDepths            []int          `json:"ai_depths"`
	Source              string         `json:"-"`
	Raw                 map[string]any `json:"-"`
}

type FlagStore struct {
	db       *db.Handle
	settings *SettingsStore
	mu       sync.RWMutex
	mem      map[string]flagRow
	cached   FeatureFlags
	cachedAt time.Time
	cacheOK  bool
}

// flagCacheTTL keeps one Postgres read from being repeated on every move/OTP check.
// Set() clears it so an admin toggle is visible on the next read in this process.
const flagCacheTTL = time.Second

type flagRow struct {
	Enabled bool
	Payload map[string]any
}

func NewFlagStore(handle *db.Handle) *FlagStore {
	// No seeded depths/payment mode. Hydrate only from Postgres (or explicit Set under DAMA_ALLOW_MEMORY).
	return &FlagStore{
		db:  handle,
		mem: map[string]flagRow{},
	}
}

// AttachSettings wires platform_settings.feature_flag_catalog for key resolution.
func (s *FlagStore) AttachSettings(settings *SettingsStore) {
	s.settings = settings
}

func (s *FlagStore) Get(ctx context.Context) FeatureFlags {
	if s == nil {
		return FeatureFlags{Source: "unavailable", Raw: map[string]any{}}
	}
	s.mu.RLock()
	if s.cacheOK && time.Since(s.cachedAt) < flagCacheTTL {
		flags := s.cached
		s.mu.RUnlock()
		return flags
	}
	s.mu.RUnlock()
	if s.db != nil && s.db.Ready() {
		if flags, err := s.loadFromDB(ctx); err == nil {
			flags.Source = "database"
			s.mu.Lock()
			s.cached = flags
			s.cachedAt = time.Now()
			s.cacheOK = true
			s.mu.Unlock()
			return flags
		}
	}
	if os.Getenv("DAMA_ALLOW_MEMORY") == "1" {
		s.mu.RLock()
		defer s.mu.RUnlock()
		return s.fromMemLocked("memory")
	}
	// Fail closed: no VS-AI, no payment mode guess, no invented AI depths.
	// Prefer device GPS stays ON so jurisdiction protection is not gutted when flags are unavailable.
	return FeatureFlags{
		VSAIEnabled:               false,
		OTPRequired:               false,
		PaidGamesEnabled:          false,
		GoLiveEnabled:             false,
		CashRmgEnabled:            false,
		CashPhoneKycRequired:      false,
		CashPhoneOtpRequired:      false, // optional OTP; default off until flag says on
		CashRmgDisabledCountries:  []string{},
		HostedEventsEnabled:       false,
		PublicEventsEnabled:       false,
		PublicEventMatchesRated:   false,
		PrizePoolDisplayEnabled:   false,
		PrizePoolGuaranteeEnabled: false,
		FreeCupFundedPrizeEnabled: false,
		KycAutoApprove:            false,
		GeoPreferDeviceGps:        true,
		EthiopiaPaymentMode:       "",
		AIDepths:                  []int{},
		Source:                    "unavailable",
		Raw:                       map[string]any{},
	}
}

func (s *FlagStore) Set(ctx context.Context, key string, enabled bool, payload map[string]any) error {
	if payload == nil {
		payload = map[string]any{}
	}
	if s.db != nil && s.db.Ready() {
		b, _ := json.Marshal(payload)
		_, err := s.db.Pool.Exec(ctx, `
			INSERT INTO feature_flags (key, enabled, payload, updated_at)
			VALUES ($1, $2, $3::jsonb, NOW())
			ON CONFLICT (key) DO UPDATE SET enabled = EXCLUDED.enabled, payload = EXCLUDED.payload, updated_at = NOW()
		`, key, enabled, string(b))
		if err != nil {
			return err
		}
	}
	s.mu.Lock()
	s.mem[key] = flagRow{Enabled: enabled, Payload: payload}
	s.cacheOK = false
	s.mu.Unlock()
	return nil
}

func (s *FlagStore) loadFromDB(ctx context.Context) (FeatureFlags, error) {
	rows, err := s.db.Pool.Query(ctx, `SELECT key, enabled, payload FROM feature_flags`)
	if err != nil {
		return FeatureFlags{}, err
	}
	defer rows.Close()

	s.mu.Lock()
	defer s.mu.Unlock()
	for rows.Next() {
		var key string
		var enabled bool
		var raw []byte
		if err := rows.Scan(&key, &enabled, &raw); err != nil {
			return FeatureFlags{}, err
		}
		payload := map[string]any{}
		_ = json.Unmarshal(raw, &payload)
		s.mem[key] = flagRow{Enabled: enabled, Payload: payload}
	}
	return s.fromMemLocked("database"), rows.Err()
}

func (s *FlagStore) fromMemLocked(source string) FeatureFlags {
	flags := FeatureFlags{
		VSAIEnabled:               false,
		OTPRequired:               false,
		PaidGamesEnabled:          false,
		GoLiveEnabled:             false,
		CashRmgEnabled:            false,
		CashPhoneKycRequired:      false,
		CashPhoneOtpRequired:      false, // default OFF until catalog row says otherwise
		CashRmgDisabledCountries:  []string{},
		HostedEventsEnabled:       false,
		PublicEventsEnabled:       false,
		PublicEventMatchesRated:   false,
		PrizePoolDisplayEnabled:   false,
		PrizePoolGuaranteeEnabled: false,
		FreeCupFundedPrizeEnabled: false,
		KycAutoApprove:            false,
		GeoPreferDeviceGps:        true, // default ON until catalog row explicitly disables
		EthiopiaPaymentMode:       "",
		AIDepths:                  []int{},
		Source:                    source,
		Raw:                       map[string]any{},
	}
	vsKey, otpKey, paidGamesKey, goLiveKey, payKey, cashKey, phoneKycKey, phoneOtpKey, eventsKey, publicEventsKey, publicRatedKey, prizePoolKey, prizeGuaranteeKey, freeCupFundedKey, cupCampaignKey, officialPrizeCommissionKey, communityPrizeCommissionKey, kycAutoKey, geoGpsKey := "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""
	if s.settings != nil {
		cat := s.settings.FeatureFlagCatalog()
		if cat.Source == "database" {
			vsKey = cat.AIDepthsFlagKey
			for _, t := range cat.Toggles {
				switch t.StateField {
				case "otpRequired":
					otpKey = t.Key
				case "ethiopiaPaymentMode":
					payKey = t.Key
				case "vsAiEnabled":
					if vsKey == "" {
						vsKey = t.Key
					}
				case "cashRmgEnabled":
					cashKey = t.Key
				case "paidGamesEnabled":
					paidGamesKey = t.Key
				case "goLiveEnabled":
					goLiveKey = t.Key
				case "cashPhoneKycRequired":
					phoneKycKey = t.Key
				case "cashPhoneOtpRequired":
					phoneOtpKey = t.Key
				case "hostedEventsEnabled":
					eventsKey = t.Key
				case "publicEventsEnabled":
					publicEventsKey = t.Key
				case "publicEventMatchesRated":
					publicRatedKey = t.Key
				case "prizePoolDisplayEnabled":
					prizePoolKey = t.Key
				case "prizePoolGuaranteeEnabled":
					prizeGuaranteeKey = t.Key
				case "freeCupFundedPrizeEnabled":
					freeCupFundedKey = t.Key
				case "cupCampaignEnabled":
					cupCampaignKey = t.Key
				case "officialSponsorPrizeCommissionEnabled":
					officialPrizeCommissionKey = t.Key
				case "communityHostPrizeCommissionEnabled":
					communityPrizeCommissionKey = t.Key
				case "kycAutoApprove":
					kycAutoKey = t.Key
				case "geoPreferDeviceGps":
					geoGpsKey = t.Key
				}
			}
		}
	}
	if vsKey != "" {
		if row, ok := s.mem[vsKey]; ok {
			flags.VSAIEnabled = row.Enabled
			if depths, ok := row.Payload["depths"].([]any); ok {
				out := make([]int, 0, len(depths))
				for _, d := range depths {
					switch v := d.(type) {
					case float64:
						out = append(out, int(v))
					case int:
						out = append(out, v)
					}
				}
				flags.AIDepths = out
			}
		}
	}
	if otpKey != "" {
		if row, ok := s.mem[otpKey]; ok {
			flags.OTPRequired = row.Enabled
		}
	}
	if paidGamesKey != "" {
		if row, ok := s.mem[paidGamesKey]; ok {
			flags.PaidGamesEnabled = row.Enabled
		}
	}
	if goLiveKey != "" {
		if row, ok := s.mem[goLiveKey]; ok {
			flags.GoLiveEnabled = row.Enabled
		}
	}
	if cashKey != "" {
		if row, ok := s.mem[cashKey]; ok {
			flags.CashRmgEnabled = row.Enabled
			flags.CashRmgDisabledCountries = parseDisabledCountries(row.Payload)
		}
	}
	if phoneKycKey != "" {
		if row, ok := s.mem[phoneKycKey]; ok {
			flags.CashPhoneKycRequired = row.Enabled
		}
	}
	if phoneOtpKey != "" {
		if row, ok := s.mem[phoneOtpKey]; ok {
			flags.CashPhoneOtpRequired = row.Enabled
		}
	}
	if payKey != "" {
		if row, ok := s.mem[payKey]; ok {
			// Mode must be explicit in DB payload. Never invent from enabled bit.
			if mode, ok := row.Payload["mode"].(string); ok && mode != "" {
				flags.EthiopiaPaymentMode = mode
			}
		}
	}
	if eventsKey != "" {
		if row, ok := s.mem[eventsKey]; ok {
			flags.HostedEventsEnabled = row.Enabled
		}
	}
	if publicEventsKey != "" {
		if row, ok := s.mem[publicEventsKey]; ok {
			flags.PublicEventsEnabled = row.Enabled
		}
	}
	if publicRatedKey != "" {
		if row, ok := s.mem[publicRatedKey]; ok {
			flags.PublicEventMatchesRated = row.Enabled
		}
	}
	if prizePoolKey != "" {
		if row, ok := s.mem[prizePoolKey]; ok {
			flags.PrizePoolDisplayEnabled = row.Enabled
		}
	}
	if prizeGuaranteeKey != "" {
		if row, ok := s.mem[prizeGuaranteeKey]; ok {
			flags.PrizePoolGuaranteeEnabled = row.Enabled
		}
	}
	if freeCupFundedKey != "" {
		if row, ok := s.mem[freeCupFundedKey]; ok {
			flags.FreeCupFundedPrizeEnabled = row.Enabled
		}
	}
	if cupCampaignKey != "" {
		if row, ok := s.mem[cupCampaignKey]; ok {
			flags.CupCampaignEnabled = row.Enabled
		}
	}
	if officialPrizeCommissionKey != "" {
		if row, ok := s.mem[officialPrizeCommissionKey]; ok {
			flags.OfficialSponsorPrizeCommissionEnabled = row.Enabled
		}
	}
	if communityPrizeCommissionKey != "" {
		if row, ok := s.mem[communityPrizeCommissionKey]; ok {
			flags.CommunityHostPrizeCommissionEnabled = row.Enabled
		}
	}
	if kycAutoKey != "" {
		if row, ok := s.mem[kycAutoKey]; ok {
			flags.KycAutoApprove = row.Enabled
		}
	}
	if geoGpsKey != "" {
		if row, ok := s.mem[geoGpsKey]; ok {
			flags.GeoPreferDeviceGps = row.Enabled
		}
	}
	for k, v := range s.mem {
		flags.Raw[k] = map[string]any{"enabled": v.Enabled, "payload": v.Payload}
	}
	return flags
}

func parseDisabledCountries(payload map[string]any) []string {
	if payload == nil {
		return []string{}
	}
	list, ok := payload["disabled_countries"].([]any)
	if !ok {
		return []string{}
	}
	out := make([]string, 0, len(list))
	for _, item := range list {
		var s string
		switch t := item.(type) {
		case string:
			s = t
		default:
			continue
		}
		s = strings.ToUpper(strings.TrimSpace(s))
		if s != "" {
			out = append(out, s)
		}
	}
	return out
}
