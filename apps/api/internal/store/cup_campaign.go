package store

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"math"
	"math/big"
	"strings"
	"time"

	"dama/apps/api/internal/db"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var (
	ErrCupCampaignUnavailable = errors.New("cup campaign unavailable")
	ErrCupCampaignNotFound    = errors.New("cup campaign not found")
	ErrCupCampaignForbidden   = errors.New("cup campaign forbidden")
	ErrCupCampaignInvalid     = errors.New("cup campaign invalid")
	ErrCupCampaignLocked      = errors.New("cup campaign locked")
	ErrCupCampaignCap         = errors.New("cup campaign cap")
	ErrCupCampaignOnce        = errors.New("cup campaign once")
	ErrCupCampaignPoints      = errors.New("cup campaign points")
	ErrCupPassNotFound        = errors.New("cup pass not found")
	ErrCupPassUsed            = errors.New("cup pass used")
	ErrCupPassExpired         = errors.New("cup pass expired")
	ErrCupCampaignInUse       = errors.New("cup campaign in use")
)

type CupCampaignSettings struct {
	PassCodeLength                  int     `json:"pass_code_length"`
	PassCodeAlphabet                string  `json:"pass_code_alphabet"`
	PassCodeGroup                   int     `json:"pass_code_group"`
	QRFilenamePrefix                string  `json:"qr_filename_prefix"`
	CommunityPrizeCommissionPercent float64 `json:"community_prize_commission_percent"`
	OfficialPrizeCommissionPercent  float64 `json:"official_prize_commission_percent"`
	DoorSharePathTemplate           string  `json:"door_share_path_template"`
	DoorTokenLength                 int     `json:"door_token_length"`
	SocialMinAwaySeconds            int     `json:"social_min_away_seconds"`
	SocialSessionTTLSeconds         int     `json:"social_session_ttl_seconds"`
	GPSClusterMeters                int     `json:"gps_cluster_meters"`
	SocialPointsSource              string  `json:"social_points_source"`
}

type CupCampaign struct {
	ID                    string    `json:"id"`
	EntityKind            string    `json:"entity_kind"`
	EntityID              string    `json:"entity_id"`
	Enabled               bool      `json:"enabled"`
	SponsorName           string    `json:"sponsor_name"`
	SponsorLogoURL        string    `json:"sponsor_logo_url"`
	SponsorUserID         string    `json:"sponsor_user_id,omitempty"`
	SponsorMessage        string    `json:"sponsor_message"`
	PostGameNote          string    `json:"post_game_note"`
	PointsEnabled         bool      `json:"points_enabled"`
	PointsName            string    `json:"points_name"`
	PointsSymbol          string    `json:"points_symbol"`
	PointsPerWin          int       `json:"points_per_win"`
	PointsForFinish       int       `json:"points_for_finish"`
	PointsForInvite       int       `json:"points_for_invite"`
	MinMoves              *int      `json:"min_moves"`
	DailyWinCap           *int      `json:"daily_win_cap"`
	SameOpponentCap       *int      `json:"same_opponent_cap"`
	DailyPointsCap        *int      `json:"daily_points_cap"`
	LifetimePointsCap     *int      `json:"lifetime_points_cap"`
	WelcomeBackEnabled    bool      `json:"welcome_back_enabled"`
	WelcomeBackIdleDays   *int      `json:"welcome_back_idle_days"`
	WelcomeBackMultiplier *float64  `json:"welcome_back_multiplier"`
	ClaimCapPerPlayer     *int      `json:"claim_cap_per_player"`
	UpdatedAt             time.Time `json:"updated_at"`
}

type CupCampaignOffer struct {
	ID            string   `json:"id"`
	CampaignID    string   `json:"campaign_id"`
	Title         string   `json:"title"`
	Description   string   `json:"description"`
	OfferType     string   `json:"offer_type"`
	PercentOff    *float64 `json:"percent_off"`
	AmountOff     *float64 `json:"amount_off"`
	MinSpend      *float64 `json:"min_spend"`
	PointsCost    *int     `json:"points_cost"`
	MilestoneWins *int     `json:"milestone_wins"`
	ExpiryDays    *int     `json:"expiry_days"`
	ExpiryMinutes *int     `json:"expiry_minutes"`
	TotalCap      *int     `json:"total_cap"`
	OnePerPlayer  bool     `json:"one_per_player"`
	ClaimNote     string   `json:"claim_note"`
	Active        bool     `json:"active"`
	SortOrder     int      `json:"sort_order"`
}

type CupCampaignPass struct {
	ID          string     `json:"id"`
	CampaignID  string     `json:"campaign_id"`
	OfferID     string     `json:"offer_id"`
	UserID      string     `json:"user_id"`
	Code        string     `json:"code"`
	Status      string     `json:"status"`
	PointsSpent int        `json:"points_spent"`
	ExpiresAt   *time.Time `json:"expires_at,omitempty"`
	UsedAt      *time.Time `json:"used_at,omitempty"`
	UsedBy      string     `json:"used_by,omitempty"`
	CreatedAt   time.Time  `json:"created_at"`
	Title       string     `json:"title,omitempty"`
	OfferType   string     `json:"offer_type,omitempty"`
	ClaimNote   string     `json:"claim_note,omitempty"`
	SponsorName string     `json:"sponsor_name,omitempty"`
	EntityKind  string     `json:"entity_kind,omitempty"`
	EntityID    string     `json:"entity_id,omitempty"`
	EntityTitle string     `json:"entity_title,omitempty"`
}

type CupCampaignFlash struct {
	ID         string     `json:"id"`
	CampaignID string     `json:"campaign_id"`
	Title      string     `json:"title"`
	Multiplier float64    `json:"multiplier"`
	StartsAt   *time.Time `json:"starts_at,omitempty"`
	EndsAt     *time.Time `json:"ends_at,omitempty"`
	Weekdays   []int      `json:"weekdays"`
	Active     bool       `json:"active"`
}

type CupCampaignStore struct {
	db       *db.Handle
	settings *SettingsStore
}

func NewCupCampaignStore(handle *db.Handle) *CupCampaignStore {
	return &CupCampaignStore{db: handle}
}

func (s *CupCampaignStore) AttachSettings(settings *SettingsStore) {
	if s != nil {
		s.settings = settings
	}
}

func (s *CupCampaignStore) ready() bool {
	return s != nil && s.db != nil && s.db.Ready()
}

func (s *CupCampaignStore) Settings(ctx context.Context) (CupCampaignSettings, error) {
	var out CupCampaignSettings
	if !s.ready() {
		return out, ErrCupCampaignUnavailable
	}
	var raw []byte
	if err := s.db.Pool.QueryRow(ctx, `SELECT value FROM platform_settings WHERE key = 'cup_campaign_settings'`).Scan(&raw); err != nil {
		return out, err
	}
	if err := json.Unmarshal(raw, &out); err != nil {
		return out, err
	}
	if out.PassCodeLength < 8 || strings.TrimSpace(out.PassCodeAlphabet) == "" || out.PassCodeGroup < 1 {
		return out, errors.New("cup_campaign_settings pass code incomplete")
	}
	if strings.TrimSpace(out.QRFilenamePrefix) == "" {
		return out, errors.New("cup_campaign_settings qr_filename_prefix required")
	}
	if out.CommunityPrizeCommissionPercent < 0 || out.CommunityPrizeCommissionPercent > 100 {
		return out, errors.New("cup_campaign_settings community_prize_commission_percent must be 0-100")
	}
	if out.OfficialPrizeCommissionPercent < 0 || out.OfficialPrizeCommissionPercent > 100 {
		return out, errors.New("cup_campaign_settings official_prize_commission_percent must be 0-100")
	}
	return out, nil
}

func (s *CupCampaignStore) DoorSocialSettings(ctx context.Context) (CupCampaignSettings, error) {
	out, err := s.Settings(ctx)
	if err != nil {
		return out, err
	}
	if strings.TrimSpace(out.DoorSharePathTemplate) == "" || !strings.Contains(out.DoorSharePathTemplate, "{token}") {
		return out, errors.New("cup_campaign_settings door_share_path_template requires {token}")
	}
	if out.DoorTokenLength < 8 {
		return out, errors.New("cup_campaign_settings door_token_length required")
	}
	if out.SocialMinAwaySeconds < 1 || out.SocialSessionTTLSeconds < out.SocialMinAwaySeconds {
		return out, errors.New("cup_campaign_settings social session timing required")
	}
	if out.GPSClusterMeters < 1 {
		return out, errors.New("cup_campaign_settings gps_cluster_meters required")
	}
	if strings.TrimSpace(out.SocialPointsSource) == "" {
		return out, errors.New("cup_campaign_settings social_points_source required")
	}
	return out, nil
}

func (s *CupCampaignStore) SaveSettings(ctx context.Context, in CupCampaignSettings) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	if in.PassCodeLength < 8 || strings.TrimSpace(in.PassCodeAlphabet) == "" || in.PassCodeGroup < 1 || strings.TrimSpace(in.QRFilenamePrefix) == "" {
		return ErrCupCampaignInvalid
	}
	if in.CommunityPrizeCommissionPercent < 0 || in.CommunityPrizeCommissionPercent > 100 || in.OfficialPrizeCommissionPercent < 0 || in.OfficialPrizeCommissionPercent > 100 {
		return ErrCupCampaignInvalid
	}
	cur, curErr := s.Settings(ctx)
	if curErr == nil {
		if strings.TrimSpace(in.DoorSharePathTemplate) == "" {
			in.DoorSharePathTemplate = cur.DoorSharePathTemplate
		}
		if in.DoorTokenLength < 8 {
			in.DoorTokenLength = cur.DoorTokenLength
		}
		if in.SocialMinAwaySeconds < 1 {
			in.SocialMinAwaySeconds = cur.SocialMinAwaySeconds
		}
		if in.SocialSessionTTLSeconds < 1 {
			in.SocialSessionTTLSeconds = cur.SocialSessionTTLSeconds
		}
		if in.GPSClusterMeters < 1 {
			in.GPSClusterMeters = cur.GPSClusterMeters
		}
		if strings.TrimSpace(in.SocialPointsSource) == "" {
			in.SocialPointsSource = cur.SocialPointsSource
		}
	}
	raw, err := json.Marshal(in)
	if err != nil {
		return err
	}
	_, err = s.db.Pool.Exec(ctx, `
		INSERT INTO platform_settings (key, value, updated_at)
		VALUES ('cup_campaign_settings', $1::jsonb, NOW())
		ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
	`, string(raw))
	return err
}

func (s *CupCampaignStore) ChromeJSON(ctx context.Context) ([]byte, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	var raw []byte
	err := s.db.Pool.QueryRow(ctx, `SELECT value FROM platform_settings WHERE key = 'cup_campaign_chrome'`).Scan(&raw)
	return raw, err
}

func scanCampaign(row pgx.Row) (*CupCampaign, error) {
	var c CupCampaign
	var sponsorUser *string
	err := row.Scan(
		&c.ID, &c.EntityKind, &c.EntityID, &c.Enabled, &c.SponsorName, &c.SponsorLogoURL, &sponsorUser,
		&c.SponsorMessage, &c.PostGameNote, &c.PointsEnabled, &c.PointsName, &c.PointsSymbol,
		&c.PointsPerWin, &c.PointsForFinish, &c.PointsForInvite, &c.MinMoves, &c.DailyWinCap, &c.SameOpponentCap,
		&c.DailyPointsCap, &c.LifetimePointsCap, &c.WelcomeBackEnabled, &c.WelcomeBackIdleDays, &c.WelcomeBackMultiplier,
		&c.ClaimCapPerPlayer, &c.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	if sponsorUser != nil {
		c.SponsorUserID = strings.TrimSpace(*sponsorUser)
	}
	return &c, nil
}

const campaignCols = `
	id, entity_kind, entity_id::text, enabled, sponsor_name, sponsor_logo_url, sponsor_user_id::text,
	sponsor_message, post_game_note, points_enabled, points_name, points_symbol,
	points_per_win, points_for_finish, points_for_invite, min_moves, daily_win_cap, same_opponent_cap,
	daily_points_cap, lifetime_points_cap, welcome_back_enabled, welcome_back_idle_days, welcome_back_multiplier,
	claim_cap_per_player, updated_at`

func (s *CupCampaignStore) EntityExists(ctx context.Context, kind, entityID string) (bool, error) {
	if !s.ready() {
		return false, ErrCupCampaignUnavailable
	}
	kind = strings.TrimSpace(kind)
	entityID = strings.TrimSpace(entityID)
	if entityID == "" {
		return false, nil
	}
	var n int
	var err error
	switch kind {
	case CompetitionEntityTournament:
		err = s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM tournaments WHERE id=$1::uuid`, entityID).Scan(&n)
	case CompetitionEntityEvent:
		err = s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM hosted_events WHERE id=$1::uuid`, entityID).Scan(&n)
	default:
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return n > 0, nil
}

func (s *CupCampaignStore) EnsureDraft(ctx context.Context, kind, entityID string) (*CupCampaign, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	kind = strings.TrimSpace(kind)
	entityID = strings.TrimSpace(entityID)
	if (kind != CompetitionEntityTournament && kind != CompetitionEntityEvent) || entityID == "" {
		return nil, ErrCupCampaignInvalid
	}
	ok, err := s.EntityExists(ctx, kind, entityID)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, ErrCupCampaignNotFound
	}
	if _, err := s.db.Pool.Exec(ctx, `
		INSERT INTO cup_campaigns (entity_kind, entity_id, enabled)
		VALUES ($1,$2::uuid,false)
		ON CONFLICT (entity_kind, entity_id) DO NOTHING
	`, kind, entityID); err != nil {
		return nil, err
	}
	return s.GetByEntity(ctx, kind, entityID)
}

func (s *CupCampaignStore) SetSponsorLogoURL(ctx context.Context, kind, entityID, url string) (*CupCampaign, error) {
	camp, err := s.EnsureDraft(ctx, kind, entityID)
	if err != nil {
		return nil, err
	}
	url = strings.TrimSpace(url)
	if _, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaigns SET sponsor_logo_url=$2, updated_at=NOW()
		WHERE id=$1::uuid
	`, camp.ID, url); err != nil {
		return nil, err
	}
	if kind == CompetitionEntityEvent {
		if _, err := s.db.Pool.Exec(ctx, `
			UPDATE hosted_events SET sponsor_logo_url=NULLIF($2,''), updated_at=NOW()
			WHERE id=$1::uuid
		`, entityID, url); err != nil {
			return nil, err
		}
	}
	if kind == CompetitionEntityTournament {
		if _, err := s.db.Pool.Exec(ctx, `
			UPDATE tournaments SET sponsor_logo_url=NULLIF($2,''), updated_at=NOW()
			WHERE id=$1::uuid
		`, entityID, url); err != nil {
			return nil, err
		}
	}
	return s.GetByEntity(ctx, kind, entityID)
}

func (s *CupCampaignStore) GetByEntity(ctx context.Context, kind, entityID string) (*CupCampaign, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	kind = strings.TrimSpace(kind)
	entityID = strings.TrimSpace(entityID)
	if (kind != CompetitionEntityTournament && kind != CompetitionEntityEvent) || entityID == "" {
		return nil, ErrCupCampaignInvalid
	}
	c, err := scanCampaign(s.db.Pool.QueryRow(ctx, `SELECT `+campaignCols+` FROM cup_campaigns WHERE entity_kind=$1 AND entity_id=$2::uuid`, kind, entityID))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrCupCampaignNotFound
	}
	return c, err
}

// EntityTitle returns the cup title for a campaign entity. Missing cups return "".
func (s *CupCampaignStore) EntityTitle(ctx context.Context, kind, entityID string) (string, error) {
	if !s.ready() {
		return "", ErrCupCampaignUnavailable
	}
	kind = strings.TrimSpace(kind)
	entityID = strings.TrimSpace(entityID)
	if entityID == "" {
		return "", nil
	}
	var title string
	var err error
	switch kind {
	case CompetitionEntityTournament:
		err = s.db.Pool.QueryRow(ctx, `SELECT COALESCE(title,'') FROM tournaments WHERE id=$1::uuid`, entityID).Scan(&title)
	case CompetitionEntityEvent:
		err = s.db.Pool.QueryRow(ctx, `SELECT COALESCE(title,'') FROM hosted_events WHERE id=$1::uuid`, entityID).Scan(&title)
	default:
		return "", nil
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return title, err
}

func (s *CupCampaignStore) GetByID(ctx context.Context, id string) (*CupCampaign, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	c, err := scanCampaign(s.db.Pool.QueryRow(ctx, `SELECT `+campaignCols+` FROM cup_campaigns WHERE id=$1::uuid`, strings.TrimSpace(id)))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrCupCampaignNotFound
	}
	return c, err
}

func (s *CupCampaignStore) Upsert(ctx context.Context, in CupCampaign) (*CupCampaign, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	in.EntityKind = strings.TrimSpace(in.EntityKind)
	in.EntityID = strings.TrimSpace(in.EntityID)
	if (in.EntityKind != CompetitionEntityTournament && in.EntityKind != CompetitionEntityEvent) || in.EntityID == "" {
		return nil, ErrCupCampaignInvalid
	}
	if in.PointsEnabled && (strings.TrimSpace(in.PointsName) == "" || strings.TrimSpace(in.PointsSymbol) == "") {
		return nil, ErrCupCampaignInvalid
	}
	if in.PointsPerWin < 0 || in.PointsForFinish < 0 || in.PointsForInvite < 0 {
		return nil, ErrCupCampaignInvalid
	}
	if campaignCapInvalid(in.MinMoves) || campaignCapInvalid(in.DailyWinCap) || campaignCapInvalid(in.SameOpponentCap) ||
		campaignCapInvalid(in.DailyPointsCap) || campaignCapInvalid(in.LifetimePointsCap) || campaignCapInvalid(in.ClaimCapPerPlayer) {
		return nil, ErrCupCampaignInvalid
	}
	if in.WelcomeBackEnabled {
		if in.WelcomeBackIdleDays == nil || *in.WelcomeBackIdleDays < 1 || in.WelcomeBackMultiplier == nil || *in.WelcomeBackMultiplier <= 1 {
			return nil, ErrCupCampaignInvalid
		}
	}
	if in.EntityKind == CompetitionEntityEvent {
		in.SponsorUserID = ""
	}
	var sponsor any
	if strings.TrimSpace(in.SponsorUserID) != "" {
		sponsor = strings.TrimSpace(in.SponsorUserID)
	}
	_, err := s.db.Pool.Exec(ctx, `
		INSERT INTO cup_campaigns (
			entity_kind, entity_id, enabled, sponsor_name, sponsor_logo_url, sponsor_user_id,
			sponsor_message, post_game_note, points_enabled, points_name, points_symbol,
			points_per_win, points_for_finish, points_for_invite, min_moves, daily_win_cap, same_opponent_cap,
			daily_points_cap, lifetime_points_cap, welcome_back_enabled, welcome_back_idle_days, welcome_back_multiplier,
			claim_cap_per_player, updated_at
		) VALUES (
			$1,$2::uuid,$3,$4,$5,$6::uuid,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,NOW()
		)
		ON CONFLICT (entity_kind, entity_id) DO UPDATE SET
			enabled=EXCLUDED.enabled, sponsor_name=EXCLUDED.sponsor_name, sponsor_logo_url=EXCLUDED.sponsor_logo_url,
			sponsor_user_id=EXCLUDED.sponsor_user_id, sponsor_message=EXCLUDED.sponsor_message, post_game_note=EXCLUDED.post_game_note,
			points_enabled=EXCLUDED.points_enabled, points_name=EXCLUDED.points_name, points_symbol=EXCLUDED.points_symbol,
			points_per_win=EXCLUDED.points_per_win, points_for_finish=EXCLUDED.points_for_finish, points_for_invite=EXCLUDED.points_for_invite,
			min_moves=EXCLUDED.min_moves, daily_win_cap=EXCLUDED.daily_win_cap, same_opponent_cap=EXCLUDED.same_opponent_cap,
			daily_points_cap=EXCLUDED.daily_points_cap, lifetime_points_cap=EXCLUDED.lifetime_points_cap,
			welcome_back_enabled=EXCLUDED.welcome_back_enabled, welcome_back_idle_days=EXCLUDED.welcome_back_idle_days,
			welcome_back_multiplier=EXCLUDED.welcome_back_multiplier, claim_cap_per_player=EXCLUDED.claim_cap_per_player,
			updated_at=NOW()
	`, in.EntityKind, in.EntityID, in.Enabled, strings.TrimSpace(in.SponsorName), strings.TrimSpace(in.SponsorLogoURL), sponsor,
		strings.TrimSpace(in.SponsorMessage), strings.TrimSpace(in.PostGameNote), in.PointsEnabled, strings.TrimSpace(in.PointsName), strings.TrimSpace(in.PointsSymbol),
		in.PointsPerWin, in.PointsForFinish, in.PointsForInvite, in.MinMoves, in.DailyWinCap, in.SameOpponentCap,
		in.DailyPointsCap, in.LifetimePointsCap, in.WelcomeBackEnabled, in.WelcomeBackIdleDays, in.WelcomeBackMultiplier, in.ClaimCapPerPlayer)
	if err != nil {
		return nil, err
	}
	if in.EntityKind == CompetitionEntityEvent {
		if in.Enabled {
			name := strings.TrimSpace(in.SponsorName)
			logo := strings.TrimSpace(in.SponsorLogoURL)
			if name != "" || logo != "" {
				if _, err := s.db.Pool.Exec(ctx, `
					UPDATE hosted_events SET
						sponsor_name = COALESCE(NULLIF($2,''), sponsor_name),
						sponsor_logo_url = COALESCE(NULLIF($3,''), sponsor_logo_url),
						updated_at=NOW()
					WHERE id=$1::uuid
				`, in.EntityID, name, logo); err != nil {
					return nil, err
				}
			}
		}
	}
	if in.EntityKind == CompetitionEntityTournament {
		if _, err := s.db.Pool.Exec(ctx, `
			UPDATE tournaments SET sponsor_name = NULLIF($2,''), sponsor_logo_url = NULLIF($3,''), sponsor_user_id = $4::uuid, updated_at=NOW()
			WHERE id=$1::uuid
		`, in.EntityID, strings.TrimSpace(in.SponsorName), strings.TrimSpace(in.SponsorLogoURL), sponsor); err != nil {
			return nil, err
		}
	}
	return s.GetByEntity(ctx, in.EntityKind, in.EntityID)
}

func scanOffer(row pgx.Row) (*CupCampaignOffer, error) {
	var o CupCampaignOffer
	err := row.Scan(&o.ID, &o.CampaignID, &o.Title, &o.Description, &o.OfferType, &o.PercentOff, &o.AmountOff, &o.MinSpend,
		&o.PointsCost, &o.MilestoneWins, &o.ExpiryDays, &o.TotalCap, &o.OnePerPlayer, &o.ClaimNote, &o.Active, &o.SortOrder, &o.ExpiryMinutes)
	return &o, err
}

const offerCols = `id::text, campaign_id::text, title, description, offer_type, percent_off, amount_off, min_spend,
	points_cost, milestone_wins, expiry_days, total_cap, one_per_player, claim_note, active, sort_order, expiry_minutes`

func (s *CupCampaignStore) ListOffers(ctx context.Context, campaignID string, activeOnly bool) ([]CupCampaignOffer, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	q := `SELECT ` + offerCols + ` FROM cup_campaign_offers WHERE campaign_id=$1::uuid`
	if activeOnly {
		q += ` AND active`
	}
	q += ` ORDER BY sort_order, created_at`
	rows, err := s.db.Pool.Query(ctx, q, campaignID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []CupCampaignOffer{}
	for rows.Next() {
		o, err := scanOffer(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *o)
	}
	return out, rows.Err()
}

func (s *CupCampaignStore) UpsertOffer(ctx context.Context, o CupCampaignOffer) (*CupCampaignOffer, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	o.Title = strings.TrimSpace(o.Title)
	o.OfferType = strings.TrimSpace(o.OfferType)
	if o.CampaignID == "" || o.Title == "" {
		return nil, ErrCupCampaignInvalid
	}
	switch o.OfferType {
	case "percent_off":
		if o.PercentOff == nil || *o.PercentOff <= 0 || *o.PercentOff > 100 {
			return nil, ErrCupCampaignInvalid
		}
	case "fixed_off":
		if o.AmountOff == nil || *o.AmountOff <= 0 {
			return nil, ErrCupCampaignInvalid
		}
	case "free_item", "perk":
	default:
		return nil, ErrCupCampaignInvalid
	}
	if o.MinSpend != nil && *o.MinSpend < 0 {
		return nil, ErrCupCampaignInvalid
	}
	if o.ExpiryDays != nil && *o.ExpiryDays < 0 {
		return nil, ErrCupCampaignInvalid
	}
	if o.ExpiryMinutes != nil && *o.ExpiryMinutes < 0 {
		return nil, ErrCupCampaignInvalid
	}
	if (o.ExpiryMinutes == nil || *o.ExpiryMinutes <= 0) && o.ExpiryDays != nil && *o.ExpiryDays > 0 {
		mins := *o.ExpiryDays * 1440
		o.ExpiryMinutes = &mins
	}
	if o.ExpiryMinutes != nil && *o.ExpiryMinutes > 0 {
		if *o.ExpiryMinutes%1440 == 0 {
			days := *o.ExpiryMinutes / 1440
			o.ExpiryDays = &days
		} else {
			o.ExpiryDays = nil
		}
	} else {
		o.ExpiryMinutes = nil
		o.ExpiryDays = nil
	}
	if o.TotalCap != nil && *o.TotalCap < 0 {
		return nil, ErrCupCampaignInvalid
	}
	if (o.PointsCost == nil || *o.PointsCost <= 0) && (o.MilestoneWins == nil || *o.MilestoneWins <= 0) {
		return nil, ErrCupCampaignInvalid
	}
	if strings.TrimSpace(o.ID) == "" {
		o.ID = uuid.NewString()
		_, err := s.db.Pool.Exec(ctx, `
			INSERT INTO cup_campaign_offers (
				id, campaign_id, title, description, offer_type, percent_off, amount_off, min_spend,
				points_cost, milestone_wins, expiry_days, total_cap, one_per_player, claim_note, active, sort_order, expiry_minutes
			) VALUES ($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
		`, o.ID, o.CampaignID, o.Title, o.Description, o.OfferType, o.PercentOff, o.AmountOff, o.MinSpend,
			o.PointsCost, o.MilestoneWins, o.ExpiryDays, o.TotalCap, o.OnePerPlayer, o.ClaimNote, o.Active, o.SortOrder, o.ExpiryMinutes)
		if err != nil {
			return nil, err
		}
	} else {
		_, err := s.db.Pool.Exec(ctx, `
			UPDATE cup_campaign_offers SET title=$3, description=$4, offer_type=$5, percent_off=$6, amount_off=$7, min_spend=$8,
				points_cost=$9, milestone_wins=$10, expiry_days=$11, total_cap=$12, one_per_player=$13, claim_note=$14, active=$15, sort_order=$16, expiry_minutes=$17, updated_at=NOW()
			WHERE id=$1::uuid AND campaign_id=$2::uuid
		`, o.ID, o.CampaignID, o.Title, o.Description, o.OfferType, o.PercentOff, o.AmountOff, o.MinSpend,
			o.PointsCost, o.MilestoneWins, o.ExpiryDays, o.TotalCap, o.OnePerPlayer, o.ClaimNote, o.Active, o.SortOrder, o.ExpiryMinutes)
		if err != nil {
			return nil, err
		}
	}
	got, err := scanOffer(s.db.Pool.QueryRow(ctx, `SELECT `+offerCols+` FROM cup_campaign_offers WHERE id=$1::uuid`, o.ID))
	return got, err
}

func (s *CupCampaignStore) DeleteOffer(ctx context.Context, campaignID, offerID string) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	campaignID = strings.TrimSpace(campaignID)
	offerID = strings.TrimSpace(offerID)
	if campaignID == "" || offerID == "" {
		return ErrCupCampaignInvalid
	}
	var n int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_passes WHERE offer_id=$1::uuid`, offerID).Scan(&n); err != nil {
		return err
	}
	if n > 0 {
		return ErrCupCampaignInUse
	}
	tag, err := s.db.Pool.Exec(ctx, `DELETE FROM cup_campaign_offers WHERE id=$1::uuid AND campaign_id=$2::uuid`, offerID, campaignID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrCupCampaignNotFound
	}
	return nil
}

type CampaignWinInput struct {
	GameID     string
	EntityKind string
	EntityID   string
	UserID     string
	OpponentID string
	MoveCount  int
	Resign     bool
	Draw       bool
	Forfeit    bool
}

func (s *CupCampaignStore) RecordWin(ctx context.Context, in CampaignWinInput) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	camp, err := s.GetByEntity(ctx, in.EntityKind, in.EntityID)
	if errors.Is(err, ErrCupCampaignNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	if camp == nil || !camp.Enabled {
		return nil
	}
	in.GameID = strings.TrimSpace(in.GameID)
	in.UserID = strings.TrimSpace(in.UserID)
	if in.GameID == "" || in.UserID == "" {
		return nil
	}
	seated, seatErr := s.seated(ctx, in.EntityKind, in.EntityID, in.UserID)
	if seatErr != nil {
		return seatErr
	}
	if !seated {
		return nil
	}
	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	locked, err := scanCampaign(tx.QueryRow(ctx, `SELECT `+campaignCols+` FROM cup_campaigns WHERE id=$1::uuid FOR UPDATE`, camp.ID))
	if err != nil {
		return err
	}
	if locked == nil || !locked.Enabled {
		return nil
	}
	camp = locked
	skip := ""
	counted := true
	if in.Draw {
		counted, skip = false, "draw"
	} else if in.Resign {
		counted, skip = false, "resign"
	} else if in.Forfeit {
		counted, skip = false, "forfeit"
	} else if camp.MinMoves != nil && in.MoveCount < *camp.MinMoves {
		counted, skip = false, "min_moves"
	}
	if counted && camp.DailyWinCap != nil {
		var n int
		if err := tx.QueryRow(ctx, `
			SELECT COUNT(1) FROM cup_campaign_wins
			WHERE campaign_id=$1::uuid AND user_id=$2::uuid AND counted AND created_at >= date_trunc('day', NOW())
		`, camp.ID, in.UserID).Scan(&n); err != nil {
			return err
		}
		if n >= *camp.DailyWinCap {
			counted, skip = false, "daily_win_cap"
		}
	}
	if counted && camp.SameOpponentCap != nil && strings.TrimSpace(in.OpponentID) != "" {
		cfg, cfgErr := s.DoorSocialSettings(ctx)
		gpsMeters := 0
		if cfgErr == nil {
			gpsMeters = cfg.GPSClusterMeters
		}
		winnerIDs, winLinkErr := s.LinkedUserIDs(ctx, in.UserID, gpsMeters)
		if winLinkErr != nil {
			return winLinkErr
		}
		oppIDs, oppLinkErr := s.LinkedUserIDs(ctx, in.OpponentID, gpsMeters)
		if oppLinkErr != nil {
			return oppLinkErr
		}
		selfFarm := false
		for _, wid := range winnerIDs {
			for _, oid := range oppIDs {
				if wid == oid {
					selfFarm = true
					break
				}
			}
			if selfFarm {
				break
			}
		}
		if selfFarm {
			counted, skip = false, "same_opponent"
		} else {
			var n int
			if err := tx.QueryRow(ctx, `
				SELECT COUNT(1) FROM cup_campaign_wins
				WHERE campaign_id=$1::uuid AND counted
				  AND user_id = ANY($2::uuid[])
				  AND opponent_id = ANY($3::uuid[])
			`, camp.ID, winnerIDs, oppIDs).Scan(&n); err != nil {
				return err
			}
			if n >= *camp.SameOpponentCap {
				counted, skip = false, "same_opponent"
			}
		}
	}
	points := 0
	if counted && camp.PointsEnabled && camp.PointsPerWin > 0 {
		points = camp.PointsPerWin
		points, err = s.applyMultipliersTx(ctx, tx, camp, in.UserID, points)
		if err != nil {
			return err
		}
		points, err = s.capPointsTx(ctx, tx, camp, in.UserID, points)
		if err != nil {
			return err
		}
	}
	tag, err := tx.Exec(ctx, `
		INSERT INTO cup_campaign_wins (campaign_id, game_id, user_id, opponent_id, counted, skip_reason, move_count, points_awarded)
		VALUES ($1::uuid,$2,$3::uuid,NULLIF($4,'')::uuid,$5,$6,$7,$8)
		ON CONFLICT (game_id, user_id) DO NOTHING
	`, camp.ID, in.GameID, in.UserID, strings.TrimSpace(in.OpponentID), counted, skip, in.MoveCount, points)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return tx.Commit(ctx)
	}
	if !counted {
		return tx.Commit(ctx)
	}
	if _, err = tx.Exec(ctx, `
		INSERT INTO cup_campaign_progress (campaign_id, user_id, wins, updated_at)
		VALUES ($1::uuid,$2::uuid,1,NOW())
		ON CONFLICT (campaign_id, user_id) DO UPDATE SET wins = cup_campaign_progress.wins + 1, updated_at=NOW()
	`, camp.ID, in.UserID); err != nil {
		return err
	}
	if points > 0 {
		if err := s.creditPointsTx(ctx, tx, camp.ID, in.UserID, points, "win", in.GameID, "win:"+in.GameID+":"+in.UserID); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (s *CupCampaignStore) applyMultipliersTx(ctx context.Context, tx pgx.Tx, camp *CupCampaign, userID string, points int) (int, error) {
	if points <= 0 || camp == nil {
		return points, nil
	}
	mult := 1.0
	rows, err := tx.Query(ctx, `
		SELECT multiplier, starts_at, ends_at, weekdays FROM cup_campaign_flash
		WHERE campaign_id=$1::uuid AND active AND multiplier > 1
	`, camp.ID)
	if err != nil {
		return 0, err
	}
	defer rows.Close()
	now := time.Now().UTC()
	wd := int(now.Weekday())
	for rows.Next() {
		var m float64
		var start, end *time.Time
		var days []int32
		if err := rows.Scan(&m, &start, &end, &days); err != nil {
			return 0, err
		}
		if start != nil && now.Before(start.UTC()) {
			continue
		}
		if end != nil && now.After(end.UTC()) {
			continue
		}
		if len(days) > 0 {
			ok := false
			for _, d := range days {
				if int(d) == wd {
					ok = true
					break
				}
			}
			if !ok {
				continue
			}
		}
		if m > mult {
			mult = m
		}
	}
	if err := rows.Err(); err != nil {
		return 0, err
	}
	if camp.WelcomeBackEnabled && camp.WelcomeBackIdleDays != nil && camp.WelcomeBackMultiplier != nil {
		var last *time.Time
		err := tx.QueryRow(ctx, `SELECT last_earn_at FROM cup_campaign_wallets WHERE campaign_id=$1::uuid AND user_id=$2::uuid`, camp.ID, userID).Scan(&last)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return 0, err
		}
		if last != nil && time.Since(last.UTC()) >= time.Duration(*camp.WelcomeBackIdleDays)*24*time.Hour {
			mult *= *camp.WelcomeBackMultiplier
		}
	}
	return int(math.Floor(float64(points) * mult)), nil
}

func (s *CupCampaignStore) capPointsTx(ctx context.Context, tx pgx.Tx, camp *CupCampaign, userID string, points int) (int, error) {
	if points <= 0 {
		return 0, nil
	}
	if camp.DailyPointsCap != nil {
		var n int
		if err := tx.QueryRow(ctx, `
			SELECT COALESCE(SUM(points),0) FROM cup_campaign_ledger
			WHERE campaign_id=$1::uuid AND user_id=$2::uuid AND points > 0 AND created_at >= date_trunc('day', NOW())
		`, camp.ID, userID).Scan(&n); err != nil {
			return 0, err
		}
		left := *camp.DailyPointsCap - n
		if left <= 0 {
			return 0, nil
		}
		if points > left {
			points = left
		}
	}
	if camp.LifetimePointsCap != nil {
		var n int
		err := tx.QueryRow(ctx, `SELECT COALESCE(total_earned,0) FROM cup_campaign_wallets WHERE campaign_id=$1::uuid AND user_id=$2::uuid`, camp.ID, userID).Scan(&n)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return 0, err
		}
		left := *camp.LifetimePointsCap - n
		if left <= 0 {
			return 0, nil
		}
		if points > left {
			points = left
		}
	}
	return points, nil
}

func (s *CupCampaignStore) creditPoints(ctx context.Context, campaignID, userID string, points int, source, sourceID, idem string) error {
	if points == 0 {
		return nil
	}
	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := s.creditPointsTx(ctx, tx, campaignID, userID, points, source, sourceID, idem); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *CupCampaignStore) creditPointsTx(ctx context.Context, tx pgx.Tx, campaignID, userID string, points int, source, sourceID, idem string) error {
	if points == 0 {
		return nil
	}
	tag, err := tx.Exec(ctx, `
		INSERT INTO cup_campaign_ledger (campaign_id, user_id, source, source_id, points, idempotency_key)
		VALUES ($1::uuid,$2::uuid,$3,$4,$5,$6)
		ON CONFLICT (idempotency_key) DO NOTHING
	`, campaignID, userID, source, sourceID, points, idem)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return nil
	}
	if points < 0 {
		tag, err = tx.Exec(ctx, `
			UPDATE cup_campaign_wallets
			SET points_balance = points_balance + $3,
				total_spent = total_spent + GREATEST(-$3,0),
				updated_at=NOW()
			WHERE campaign_id=$1::uuid AND user_id=$2::uuid AND points_balance + $3 >= 0
		`, campaignID, userID, points)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return ErrCupCampaignPoints
		}
		return nil
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO cup_campaign_wallets (campaign_id, user_id, points_balance, total_earned, total_spent, last_earn_at, updated_at)
		VALUES ($1::uuid,$2::uuid,$3,$3,0,NOW(),NOW())
		ON CONFLICT (campaign_id, user_id) DO UPDATE SET
			points_balance = cup_campaign_wallets.points_balance + $3,
			total_earned = cup_campaign_wallets.total_earned + $3,
			last_earn_at = NOW(),
			updated_at=NOW()
	`, campaignID, userID, points)
	return err
}

func (s *CupCampaignStore) RecordFinish(ctx context.Context, kind, entityID, userID string) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	camp, err := s.GetByEntity(ctx, kind, entityID)
	if errors.Is(err, ErrCupCampaignNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	if camp == nil || !camp.Enabled {
		return nil
	}
	seated, seatErr := s.seated(ctx, kind, entityID, userID)
	if seatErr != nil {
		return seatErr
	}
	if !seated {
		return nil
	}
	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	locked, err := scanCampaign(tx.QueryRow(ctx, `SELECT `+campaignCols+` FROM cup_campaigns WHERE id=$1::uuid FOR UPDATE`, camp.ID))
	if err != nil {
		return err
	}
	if locked == nil || !locked.Enabled {
		return nil
	}
	camp = locked
	if _, err = tx.Exec(ctx, `
		INSERT INTO cup_campaign_progress (campaign_id, user_id, finished, updated_at)
		VALUES ($1::uuid,$2::uuid,true,NOW())
		ON CONFLICT (campaign_id, user_id) DO UPDATE SET finished=true, updated_at=NOW()
	`, camp.ID, userID); err != nil {
		return err
	}
	if camp.PointsEnabled && camp.PointsForFinish > 0 {
		pts, mulErr := s.applyMultipliersTx(ctx, tx, camp, userID, camp.PointsForFinish)
		if mulErr != nil {
			return mulErr
		}
		pts, capErr := s.capPointsTx(ctx, tx, camp, userID, pts)
		if capErr != nil {
			return capErr
		}
		if pts > 0 {
			if err := s.creditPointsTx(ctx, tx, camp.ID, userID, pts, "finish", entityID, "finish:"+camp.ID+":"+userID); err != nil {
				return err
			}
		}
	}
	return tx.Commit(ctx)
}

func (s *CupCampaignStore) RecordInvite(ctx context.Context, kind, entityID, inviterID, inviteeID string) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	camp, err := s.GetByEntity(ctx, kind, entityID)
	if errors.Is(err, ErrCupCampaignNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	if camp == nil || !camp.Enabled {
		return nil
	}
	inviterID = strings.TrimSpace(inviterID)
	inviteeID = strings.TrimSpace(inviteeID)
	if inviterID == "" || inviteeID == "" || inviterID == inviteeID {
		return nil
	}
	inviterSeated, inviterSeatErr := s.seated(ctx, kind, entityID, inviterID)
	if inviterSeatErr != nil {
		return inviterSeatErr
	}
	inviteeSeated, inviteeSeatErr := s.seated(ctx, kind, entityID, inviteeID)
	if inviteeSeatErr != nil {
		return inviteeSeatErr
	}
	if !inviterSeated || !inviteeSeated {
		return nil
	}
	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	locked, err := scanCampaign(tx.QueryRow(ctx, `SELECT `+campaignCols+` FROM cup_campaigns WHERE id=$1::uuid FOR UPDATE`, camp.ID))
	if err != nil {
		return err
	}
	if locked == nil || !locked.Enabled {
		return nil
	}
	camp = locked
	tag, err := tx.Exec(ctx, `
		INSERT INTO cup_campaign_invites (campaign_id, inviter_id, invitee_id)
		VALUES ($1::uuid,$2::uuid,$3::uuid)
		ON CONFLICT (campaign_id, invitee_id) DO NOTHING
	`, camp.ID, inviterID, inviteeID)
	if err != nil || tag.RowsAffected() == 0 {
		return err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO cup_campaign_progress (campaign_id, user_id, invites, updated_at)
		VALUES ($1::uuid,$2::uuid,1,NOW())
		ON CONFLICT (campaign_id, user_id) DO UPDATE SET invites = cup_campaign_progress.invites + 1, updated_at=NOW()
	`, camp.ID, inviterID); err != nil {
		return err
	}
	if camp.PointsEnabled && camp.PointsForInvite > 0 {
		pts, mulErr := s.applyMultipliersTx(ctx, tx, camp, inviterID, camp.PointsForInvite)
		if mulErr != nil {
			return mulErr
		}
		pts, capErr := s.capPointsTx(ctx, tx, camp, inviterID, pts)
		if capErr != nil {
			return capErr
		}
		if pts > 0 {
			if err := s.creditPointsTx(ctx, tx, camp.ID, inviterID, pts, "invite", inviteeID, "invite:"+camp.ID+":"+inviteeID+":inviter"); err != nil {
				return err
			}
		}
		pts2, mulErr2 := s.applyMultipliersTx(ctx, tx, camp, inviteeID, camp.PointsForInvite)
		if mulErr2 != nil {
			return mulErr2
		}
		pts2, capErr2 := s.capPointsTx(ctx, tx, camp, inviteeID, pts2)
		if capErr2 != nil {
			return capErr2
		}
		if pts2 > 0 {
			if err := s.creditPointsTx(ctx, tx, camp.ID, inviteeID, pts2, "invite", inviterID, "invite:"+camp.ID+":"+inviteeID+":invitee"); err != nil {
				return err
			}
		}
	}
	return tx.Commit(ctx)
}

func (s *CupCampaignStore) seated(ctx context.Context, kind, entityID, userID string) (bool, error) {
	userID = strings.TrimSpace(userID)
	entityID = strings.TrimSpace(entityID)
	if userID == "" || entityID == "" {
		return false, nil
	}
	var n int
	if kind == CompetitionEntityEvent {
		approved := ""
		if s.settings != nil {
			approved = strings.TrimSpace(s.settings.ClientEnums().HostedEventEntryApproved)
		}
		if approved == "" {
			return false, ErrCupCampaignUnavailable
		}
		if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM hosted_event_entries WHERE event_id=$1::uuid AND user_id=$2::uuid AND status=$3`, entityID, userID, approved).Scan(&n); err != nil {
			return false, err
		}
	} else {
		if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM tournament_entries WHERE tournament_id=$1::uuid AND user_id=$2::uuid`, entityID, userID).Scan(&n); err != nil {
			return false, err
		}
	}
	return n > 0, nil
}

func (s *CupCampaignStore) mintCode(ctx context.Context) (string, error) {
	cfg, err := s.Settings(ctx)
	if err != nil {
		return "", err
	}
	alpha := []rune(cfg.PassCodeAlphabet)
	raw := make([]rune, cfg.PassCodeLength)
	for i := 0; i < cfg.PassCodeLength; i++ {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(alpha))))
		if err != nil {
			return "", err
		}
		raw[i] = alpha[n.Int64()]
	}
	if cfg.PassCodeGroup > 0 && cfg.PassCodeGroup < cfg.PassCodeLength {
		var b strings.Builder
		for i, r := range raw {
			if i > 0 && i%cfg.PassCodeGroup == 0 {
				b.WriteByte('-')
			}
			b.WriteRune(r)
		}
		return strings.ToUpper(b.String()), nil
	}
	return strings.ToUpper(string(raw)), nil
}

func (s *CupCampaignStore) Claim(ctx context.Context, kind, entityID, userID, offerID string) (*CupCampaignPass, error) {
	camp, err := s.GetByEntity(ctx, kind, entityID)
	if err != nil {
		return nil, err
	}
	if !camp.Enabled {
		return nil, ErrCupCampaignNotFound
	}
	seated, seatErr := s.seated(ctx, kind, entityID, userID)
	if seatErr != nil {
		return nil, seatErr
	}
	if !seated {
		return nil, ErrCupCampaignForbidden
	}
	code, err := s.mintCode(ctx)
	if err != nil {
		return nil, err
	}
	id := uuid.NewString()
	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	locked, err := scanCampaign(tx.QueryRow(ctx, `SELECT `+campaignCols+` FROM cup_campaigns WHERE id=$1::uuid FOR UPDATE`, camp.ID))
	if err != nil {
		return nil, err
	}
	if locked == nil || !locked.Enabled {
		return nil, ErrCupCampaignNotFound
	}
	camp = locked
	offer, err := scanOffer(tx.QueryRow(ctx, `SELECT `+offerCols+` FROM cup_campaign_offers WHERE id=$1::uuid AND campaign_id=$2::uuid FOR UPDATE`, offerID, camp.ID))
	if err != nil {
		return nil, ErrCupCampaignNotFound
	}
	if !offer.Active {
		return nil, ErrCupCampaignLocked
	}
	needPoints := camp.PointsEnabled && offer.PointsCost != nil && *offer.PointsCost > 0
	needWins := offer.MilestoneWins != nil && *offer.MilestoneWins > 0
	if !needWins && !needPoints {
		return nil, ErrCupCampaignInvalid
	}
	var wins int
	if err := tx.QueryRow(ctx, `SELECT COALESCE(wins,0) FROM cup_campaign_progress WHERE campaign_id=$1::uuid AND user_id=$2::uuid`, camp.ID, userID).Scan(&wins); err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}
	if needWins && wins < *offer.MilestoneWins {
		return nil, ErrCupCampaignLocked
	}
	spent := 0
	if needPoints {
		spent = *offer.PointsCost
		if _, err := tx.Exec(ctx, `
			INSERT INTO cup_campaign_wallets (campaign_id, user_id, points_balance, total_earned, total_spent, updated_at)
			VALUES ($1::uuid,$2::uuid,0,0,0,NOW())
			ON CONFLICT (campaign_id, user_id) DO NOTHING
		`, camp.ID, userID); err != nil {
			return nil, err
		}
		var locked int
		if err := tx.QueryRow(ctx, `
			SELECT points_balance FROM cup_campaign_wallets
			WHERE campaign_id=$1::uuid AND user_id=$2::uuid FOR UPDATE
		`, camp.ID, userID).Scan(&locked); err != nil {
			return nil, err
		}
		if locked < spent {
			return nil, ErrCupCampaignPoints
		}
	}
	if offer.OnePerPlayer {
		var n int
		if err := tx.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_passes WHERE offer_id=$1::uuid AND user_id=$2::uuid`, offer.ID, userID).Scan(&n); err != nil {
			return nil, err
		}
		if n > 0 {
			return nil, ErrCupCampaignOnce
		}
	}
	if camp.ClaimCapPerPlayer != nil {
		var n int
		if err := tx.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_passes WHERE campaign_id=$1::uuid AND user_id=$2::uuid`, camp.ID, userID).Scan(&n); err != nil {
			return nil, err
		}
		if n >= *camp.ClaimCapPerPlayer {
			return nil, ErrCupCampaignCap
		}
	}
	if offer.TotalCap != nil {
		var n int
		if err := tx.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_passes WHERE offer_id=$1::uuid`, offer.ID).Scan(&n); err != nil {
			return nil, err
		}
		if n >= *offer.TotalCap {
			return nil, ErrCupCampaignCap
		}
	}
	var exp *time.Time
	mins := 0
	if offer.ExpiryMinutes != nil && *offer.ExpiryMinutes > 0 {
		mins = *offer.ExpiryMinutes
	} else if offer.ExpiryDays != nil && *offer.ExpiryDays > 0 {
		mins = *offer.ExpiryDays * 1440
	}
	if mins > 0 {
		t := time.Now().UTC().Add(time.Duration(mins) * time.Minute)
		exp = &t
	}
	if needPoints {
		idem := "claim:" + offer.ID + ":" + userID + ":" + id
		if _, err := tx.Exec(ctx, `
			INSERT INTO cup_campaign_ledger (campaign_id, user_id, source, source_id, points, idempotency_key)
			VALUES ($1::uuid,$2::uuid,'claim',$3,$4,$5)
		`, camp.ID, userID, offer.ID, -spent, idem); err != nil {
			return nil, err
		}
		tag, err := tx.Exec(ctx, `
			UPDATE cup_campaign_wallets SET points_balance = points_balance - $3, total_spent = total_spent + $3, updated_at=NOW()
			WHERE campaign_id=$1::uuid AND user_id=$2::uuid AND points_balance >= $3
		`, camp.ID, userID, spent)
		if err != nil {
			return nil, err
		}
		if tag.RowsAffected() == 0 {
			return nil, ErrCupCampaignPoints
		}
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO cup_campaign_passes (id, campaign_id, offer_id, user_id, code, status, points_spent, expires_at)
		VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5,'active',$6,$7)
	`, id, camp.ID, offer.ID, userID, code, spent, exp); err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return s.GetPassByCode(ctx, code)
}

func (s *CupCampaignStore) expireIfNeeded(ctx context.Context, p *CupCampaignPass) error {
	if p == nil || p.Status != "active" || p.ExpiresAt == nil {
		return nil
	}
	if time.Now().UTC().After(p.ExpiresAt.UTC()) {
		if _, err := s.db.Pool.Exec(ctx, `UPDATE cup_campaign_passes SET status='expired', updated_at=NOW() WHERE id=$1::uuid AND status='active'`, p.ID); err != nil {
			return err
		}
		p.Status = "expired"
	}
	return nil
}

func scanPass(row pgx.Row) (*CupCampaignPass, error) {
	var p CupCampaignPass
	var usedBy *string
	err := row.Scan(&p.ID, &p.CampaignID, &p.OfferID, &p.UserID, &p.Code, &p.Status, &p.PointsSpent, &p.ExpiresAt, &p.UsedAt, &usedBy, &p.CreatedAt,
		&p.Title, &p.OfferType, &p.ClaimNote, &p.SponsorName, &p.EntityKind, &p.EntityID, &p.EntityTitle)
	if usedBy != nil {
		p.UsedBy = *usedBy
	}
	return &p, err
}

const passEntityTitleSQL = `COALESCE(CASE WHEN c.entity_kind='tournament' THEN (SELECT COALESCE(t.title,'') FROM tournaments t WHERE t.id=c.entity_id) WHEN c.entity_kind='event' THEN (SELECT COALESCE(ev.title,'') FROM hosted_events ev WHERE ev.id=c.entity_id) ELSE '' END,'')`

const passSelect = `
	p.id::text, p.campaign_id::text, p.offer_id::text, p.user_id::text, p.code, p.status, p.points_spent, p.expires_at, p.used_at, p.used_by::text, p.created_at,
	o.title, o.offer_type, o.claim_note, c.sponsor_name, c.entity_kind, c.entity_id::text, ` + passEntityTitleSQL + `
	FROM cup_campaign_passes p
	JOIN cup_campaign_offers o ON o.id = p.offer_id
	JOIN cup_campaigns c ON c.id = p.campaign_id`

func (s *CupCampaignStore) GetPassByCode(ctx context.Context, code string) (*CupCampaignPass, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	code = strings.ToUpper(strings.TrimSpace(code))
	p, err := scanPass(s.db.Pool.QueryRow(ctx, `SELECT `+passSelect+` WHERE upper(p.code)=$1`, code))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrCupPassNotFound
	}
	if err != nil {
		return nil, err
	}
	if err := s.expireIfNeeded(ctx, p); err != nil {
		return nil, err
	}
	return p, nil
}

func (s *CupCampaignStore) ListPassesForUser(ctx context.Context, userID string, activeOnly bool) ([]CupCampaignPass, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	if _, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaign_passes
		SET status='expired', updated_at=NOW()
		WHERE user_id=$1::uuid AND status='active' AND expires_at IS NOT NULL AND expires_at < NOW()
	`, userID); err != nil {
		return nil, err
	}
	q := `SELECT ` + passSelect + ` WHERE p.user_id=$1::uuid`
	if activeOnly {
		q += ` AND p.status='active'`
	}
	q += ` ORDER BY p.created_at DESC`
	rows, err := s.db.Pool.Query(ctx, q, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []CupCampaignPass{}
	for rows.Next() {
		p, err := scanPass(rows)
		if err != nil {
			return nil, err
		}
		if err := s.expireIfNeeded(ctx, p); err != nil {
			return nil, err
		}
		if activeOnly && p.Status != "active" {
			continue
		}
		out = append(out, *p)
	}
	return out, rows.Err()
}

func (s *CupCampaignStore) ListPassesForCampaign(ctx context.Context, campaignID string) ([]CupCampaignPass, error) {
	if err := s.expireDuePasses(ctx, campaignID); err != nil {
		return nil, err
	}
	rows, err := s.db.Pool.Query(ctx, `SELECT `+passSelect+` WHERE p.campaign_id=$1::uuid ORDER BY p.created_at DESC`, campaignID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []CupCampaignPass{}
	for rows.Next() {
		p, err := scanPass(rows)
		if err != nil {
			return nil, err
		}
		if err := s.expireIfNeeded(ctx, p); err != nil {
			return nil, err
		}
		out = append(out, *p)
	}
	return out, rows.Err()
}

func (s *CupCampaignStore) MarkUsed(ctx context.Context, code, actorID string) (*CupCampaignPass, error) {
	p, err := s.GetPassByCode(ctx, code)
	if err != nil {
		return nil, err
	}
	if p.Status == "used" {
		return p, ErrCupPassUsed
	}
	if p.Status == "expired" {
		return p, ErrCupPassExpired
	}
	tag, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaign_passes SET status='used', used_at=NOW(), used_by=$2::uuid, updated_at=NOW()
		WHERE id=$1::uuid AND status='active'
	`, p.ID, actorID)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		p2, getErr := s.GetPassByCode(ctx, code)
		if getErr != nil {
			return nil, getErr
		}
		if p2.Status == "used" {
			return p2, ErrCupPassUsed
		}
		if p2.Status == "expired" {
			return p2, ErrCupPassExpired
		}
		return nil, ErrCupCampaignInvalid
	}
	return s.GetPassByCode(ctx, code)
}

func (s *CupCampaignStore) PlayerSummary(ctx context.Context, kind, entityID, userID string) (map[string]any, error) {
	camp, err := s.GetByEntity(ctx, kind, entityID)
	if err != nil {
		if errors.Is(err, ErrCupCampaignNotFound) {
			return map[string]any{"enabled": false}, nil
		}
		return nil, err
	}
	if !camp.Enabled {
		return map[string]any{"enabled": false, "campaign": camp}, nil
	}
	wins, invites := 0, 0
	finished := false
	if err := s.db.Pool.QueryRow(ctx, `SELECT wins, invites, finished FROM cup_campaign_progress WHERE campaign_id=$1::uuid AND user_id=$2::uuid`, camp.ID, userID).Scan(&wins, &invites, &finished); err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}
	balance, earned, spent := 0, 0, 0
	if err := s.db.Pool.QueryRow(ctx, `SELECT points_balance, total_earned, total_spent FROM cup_campaign_wallets WHERE campaign_id=$1::uuid AND user_id=$2::uuid`, camp.ID, userID).Scan(&balance, &earned, &spent); err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}
	offers, err := s.ListOffers(ctx, camp.ID, true)
	if err != nil {
		return nil, err
	}
	passes, err := s.ListPassesForUser(ctx, userID, true)
	if err != nil {
		return nil, err
	}
	mine := []CupCampaignPass{}
	for _, p := range passes {
		if p.CampaignID == camp.ID {
			mine = append(mine, p)
		}
	}
	return map[string]any{
		"enabled":  true,
		"campaign": camp,
		"wins":     wins,
		"invites":  invites,
		"finished": finished,
		"balance":  balance,
		"earned":   earned,
		"spent":    spent,
		"offers":   offers,
		"passes":   mine,
	}, nil
}

func (s *CupCampaignStore) expireDuePasses(ctx context.Context, campaignID string) error {
	if !s.ready() || strings.TrimSpace(campaignID) == "" {
		return ErrCupCampaignUnavailable
	}
	_, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaign_passes
		SET status='expired', updated_at=NOW()
		WHERE campaign_id=$1::uuid AND status='active' AND expires_at IS NOT NULL AND expires_at < NOW()
	`, campaignID)
	return err
}

func (s *CupCampaignStore) ListMembers(ctx context.Context, campaignID string) ([]map[string]any, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT p.user_id::text, COALESCE(u.username,''), p.wins, p.invites, p.finished,
			COALESCE(w.points_balance,0), COALESCE(w.total_earned,0), COALESCE(w.total_spent,0)
		FROM cup_campaign_progress p
		LEFT JOIN users u ON u.id = p.user_id
		LEFT JOIN cup_campaign_wallets w ON w.campaign_id = p.campaign_id AND w.user_id = p.user_id
		WHERE p.campaign_id=$1::uuid
		ORDER BY p.wins DESC, p.updated_at DESC
	`, campaignID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var userID, username string
		var wins, invites, balance, earned, spent int
		var finished bool
		if err := rows.Scan(&userID, &username, &wins, &invites, &finished, &balance, &earned, &spent); err != nil {
			return nil, err
		}
		out = append(out, map[string]any{
			"user_id": userID, "username": username, "wins": wins, "invites": invites,
			"finished": finished, "points_balance": balance, "total_earned": earned, "total_spent": spent,
		})
	}
	return out, rows.Err()
}

func (s *CupCampaignStore) ListInvites(ctx context.Context, campaignID string) ([]map[string]any, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT i.inviter_id::text, COALESCE(a.username,''), i.invitee_id::text, COALESCE(b.username,''), i.created_at
		FROM cup_campaign_invites i
		LEFT JOIN users a ON a.id = i.inviter_id
		LEFT JOIN users b ON b.id = i.invitee_id
		WHERE i.campaign_id=$1::uuid
		ORDER BY i.created_at DESC
	`, campaignID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var inviterID, inviterName, inviteeID, inviteeName string
		var created time.Time
		if err := rows.Scan(&inviterID, &inviterName, &inviteeID, &inviteeName, &created); err != nil {
			return nil, err
		}
		out = append(out, map[string]any{
			"inviter_id": inviterID, "inviter_username": inviterName,
			"invitee_id": inviteeID, "invitee_username": inviteeName,
			"created_at": created,
		})
	}
	return out, rows.Err()
}

func (s *CupCampaignStore) ListLedger(ctx context.Context, campaignID string) ([]map[string]any, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT l.user_id::text, COALESCE(u.username,''), l.source, COALESCE(l.source_id,''), l.points, l.created_at
		FROM cup_campaign_ledger l
		LEFT JOIN users u ON u.id = l.user_id
		WHERE l.campaign_id=$1::uuid
		ORDER BY l.created_at DESC
	`, campaignID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var userID, username, source, sourceID string
		var points int
		var created time.Time
		if err := rows.Scan(&userID, &username, &source, &sourceID, &points, &created); err != nil {
			return nil, err
		}
		out = append(out, map[string]any{
			"user_id": userID, "username": username, "source": source, "source_id": sourceID,
			"points": points, "created_at": created,
		})
	}
	return out, rows.Err()
}

func (s *CupCampaignStore) Insights(ctx context.Context, camp *CupCampaign) (map[string]any, error) {
	if camp == nil {
		return nil, ErrCupCampaignInvalid
	}
	if err := s.expireDuePasses(ctx, camp.ID); err != nil {
		return nil, err
	}
	var joined, played, unlocked, redeemed, leads int
	if camp.EntityKind == CompetitionEntityEvent {
		approved := ""
		if s.settings != nil {
			approved = strings.TrimSpace(s.settings.ClientEnums().HostedEventEntryApproved)
		}
		if approved == "" {
			return nil, ErrCupCampaignUnavailable
		}
		if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM hosted_event_entries WHERE event_id=$1::uuid AND status=$2`, camp.EntityID, approved).Scan(&joined); err != nil {
			return nil, err
		}
		if err := s.db.Pool.QueryRow(ctx, `
			SELECT COUNT(DISTINCT uid) FROM (
				SELECT player_a_id AS uid FROM hosted_event_bracket_matches
				WHERE event_id=$1::uuid AND COALESCE(is_bye,false)=false AND (game_id IS NOT NULL OR winner_id IS NOT NULL)
				UNION
				SELECT player_b_id FROM hosted_event_bracket_matches
				WHERE event_id=$1::uuid AND COALESCE(is_bye,false)=false AND (game_id IS NOT NULL OR winner_id IS NOT NULL)
			) p WHERE uid IS NOT NULL
		`, camp.EntityID).Scan(&played); err != nil {
			return nil, err
		}
		if err := s.db.Pool.QueryRow(ctx, `
			SELECT COUNT(DISTINCT e.user_id)
			FROM hosted_event_entries e
			WHERE e.event_id=$1::uuid AND e.status=$2 AND e.user_id IN (
				SELECT player_a_id FROM hosted_event_bracket_matches
				WHERE event_id=$1::uuid AND COALESCE(is_bye,false)=false AND (game_id IS NOT NULL OR winner_id IS NOT NULL)
				UNION
				SELECT player_b_id FROM hosted_event_bracket_matches
				WHERE event_id=$1::uuid AND COALESCE(is_bye,false)=false AND (game_id IS NOT NULL OR winner_id IS NOT NULL)
			)
		`, camp.EntityID, approved).Scan(&leads); err != nil {
			return nil, err
		}
	} else {
		if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM tournament_entries WHERE tournament_id=$1::uuid`, camp.EntityID).Scan(&joined); err != nil {
			return nil, err
		}
		if err := s.db.Pool.QueryRow(ctx, `
			SELECT COUNT(DISTINCT uid) FROM (
				SELECT player_a_id AS uid FROM tournament_bracket_matches
				WHERE tournament_id=$1::uuid AND COALESCE(is_bye,false)=false AND (game_id IS NOT NULL OR winner_id IS NOT NULL)
				UNION
				SELECT player_b_id FROM tournament_bracket_matches
				WHERE tournament_id=$1::uuid AND COALESCE(is_bye,false)=false AND (game_id IS NOT NULL OR winner_id IS NOT NULL)
			) p WHERE uid IS NOT NULL
		`, camp.EntityID).Scan(&played); err != nil {
			return nil, err
		}
		if err := s.db.Pool.QueryRow(ctx, `
			SELECT COUNT(DISTINCT e.user_id)
			FROM tournament_entries e
			WHERE e.tournament_id=$1::uuid AND e.user_id IN (
				SELECT player_a_id FROM tournament_bracket_matches
				WHERE tournament_id=$1::uuid AND COALESCE(is_bye,false)=false AND (game_id IS NOT NULL OR winner_id IS NOT NULL)
				UNION
				SELECT player_b_id FROM tournament_bracket_matches
				WHERE tournament_id=$1::uuid AND COALESCE(is_bye,false)=false AND (game_id IS NOT NULL OR winner_id IS NOT NULL)
			)
		`, camp.EntityID).Scan(&leads); err != nil {
			return nil, err
		}
	}
	games := 0
	if camp.EntityKind == CompetitionEntityEvent {
		if err := s.db.Pool.QueryRow(ctx, `
			SELECT COUNT(DISTINCT game_id) FROM hosted_event_bracket_matches
			WHERE event_id=$1::uuid AND COALESCE(is_bye,false)=false AND game_id IS NOT NULL
		`, camp.EntityID).Scan(&games); err != nil {
			return nil, err
		}
	} else {
		if err := s.db.Pool.QueryRow(ctx, `
			SELECT COUNT(DISTINCT game_id) FROM tournament_bracket_matches
			WHERE tournament_id=$1::uuid AND COALESCE(is_bye,false)=false AND game_id IS NOT NULL
		`, camp.EntityID).Scan(&games); err != nil {
			return nil, err
		}
	}
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_passes WHERE campaign_id=$1::uuid`, camp.ID).Scan(&unlocked); err != nil {
		return nil, err
	}
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_passes WHERE campaign_id=$1::uuid AND status='used'`, camp.ID).Scan(&redeemed); err != nil {
		return nil, err
	}
	customers := 0
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(DISTINCT user_id) FROM cup_campaign_passes WHERE campaign_id=$1::uuid AND status='used'`, camp.ID).Scan(&customers); err != nil {
		return nil, err
	}
	remaining, active, players := 0, 0, 0
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_passes WHERE campaign_id=$1::uuid AND status='active'`, camp.ID).Scan(&active); err != nil {
		return nil, err
	}
	remaining = unlocked - redeemed
	if remaining < 0 {
		remaining = 0
	}
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_progress WHERE campaign_id=$1::uuid`, camp.ID).Scan(&players); err != nil {
		return nil, err
	}
	return map[string]any{
		"joined":           joined,
		"played":           played,
		"games":            games,
		"leads":            leads,
		"unlocked":         unlocked,
		"redeemed":         redeemed,
		"customers":        customers,
		"remaining":        remaining,
		"active_passes":    active,
		"campaign_players": players,
	}, nil
}

func (s *CupCampaignStore) ExpirePass(ctx context.Context, code, actorID string) (*CupCampaignPass, error) {
	_ = actorID
	p, err := s.GetPassByCode(ctx, code)
	if err != nil {
		return nil, err
	}
	if p.Status == "used" {
		return p, ErrCupPassUsed
	}
	if p.Status == "expired" {
		return p, ErrCupPassExpired
	}
	tag, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaign_passes SET status='expired', updated_at=NOW()
		WHERE id=$1::uuid AND status='active'
	`, p.ID)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		p2, getErr := s.GetPassByCode(ctx, code)
		if getErr != nil {
			return nil, getErr
		}
		if p2.Status == "used" {
			return p2, ErrCupPassUsed
		}
		if p2.Status == "expired" {
			return p2, ErrCupPassExpired
		}
		return nil, ErrCupCampaignInvalid
	}
	return s.GetPassByCode(ctx, code)
}

func (s *CupCampaignStore) ReversePass(ctx context.Context, code, actorID, reason string) (*CupCampaignPass, error) {
	reason = strings.TrimSpace(reason)
	if reason == "" {
		return nil, ErrCupCampaignInvalid
	}
	p, err := s.GetPassByCode(ctx, code)
	if err != nil {
		return nil, err
	}
	if p.Status != "used" {
		return nil, ErrCupCampaignInvalid
	}
	if p.ExpiresAt != nil && time.Now().UTC().After(p.ExpiresAt.UTC()) {
		if _, err := s.db.Pool.Exec(ctx, `UPDATE cup_campaign_passes SET status='expired', updated_at=NOW() WHERE id=$1::uuid`, p.ID); err != nil {
			return nil, err
		}
		return nil, ErrCupPassExpired
	}
	tag, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaign_passes
		SET status='active', used_at=NULL, used_by=NULL, reverse_reason=$3, reversed_by=$2::uuid, reversed_at=NOW(), updated_at=NOW()
		WHERE id=$1::uuid AND status='used'
	`, p.ID, actorID, reason)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		p2, getErr := s.GetPassByCode(ctx, code)
		if getErr != nil {
			return nil, getErr
		}
		if p2.Status == "expired" {
			return nil, ErrCupPassExpired
		}
		return nil, ErrCupCampaignInvalid
	}
	return s.GetPassByCode(ctx, code)
}

func campaignCapInvalid(v *int) bool {
	return v != nil && *v < 0
}

func (s *CupCampaignStore) OrganizerCampaignStats(ctx context.Context, organizerID string) (cups, unlocked, redeemed, active, players int, err error) {
	organizerID = strings.TrimSpace(organizerID)
	if organizerID == "" {
		return 0, 0, 0, 0, 0, ErrCupCampaignInvalid
	}
	err = s.db.Pool.QueryRow(ctx, `
		SELECT
			(SELECT COUNT(1) FROM cup_campaigns c JOIN hosted_events e ON e.id=c.entity_id
			 WHERE c.entity_kind='event' AND c.enabled AND e.organizer_id=$1::uuid),
			(SELECT COUNT(1) FROM cup_campaign_passes p
			 JOIN cup_campaigns c ON c.id=p.campaign_id
			 JOIN hosted_events e ON e.id=c.entity_id
			 WHERE c.entity_kind='event' AND c.enabled AND e.organizer_id=$1::uuid),
			(SELECT COUNT(1) FROM cup_campaign_passes p
			 JOIN cup_campaigns c ON c.id=p.campaign_id
			 JOIN hosted_events e ON e.id=c.entity_id
			 WHERE c.entity_kind='event' AND c.enabled AND e.organizer_id=$1::uuid AND p.status='used'),
			(SELECT COUNT(1) FROM cup_campaign_passes p
			 JOIN cup_campaigns c ON c.id=p.campaign_id
			 JOIN hosted_events e ON e.id=c.entity_id
			 WHERE c.entity_kind='event' AND c.enabled AND e.organizer_id=$1::uuid AND p.status='active'),
			(SELECT COUNT(DISTINCT prog.user_id) FROM cup_campaign_progress prog
			 JOIN cup_campaigns c ON c.id=prog.campaign_id
			 JOIN hosted_events e ON e.id=c.entity_id
			 WHERE c.entity_kind='event' AND c.enabled AND e.organizer_id=$1::uuid)
	`, organizerID).Scan(&cups, &unlocked, &redeemed, &active, &players)
	return
}

func (s *CupCampaignStore) EventCampaignStamp(ctx context.Context, eventID string) (enabled bool, sponsor string, unlocked, redeemed int, err error) {
	return s.EntityCampaignStamp(ctx, CompetitionEntityEvent, eventID)
}

func (s *CupCampaignStore) EntityCampaignStamp(ctx context.Context, kind, entityID string) (enabled bool, sponsor string, unlocked, redeemed int, err error) {
	camp, err := s.GetByEntity(ctx, kind, entityID)
	if errors.Is(err, ErrCupCampaignNotFound) {
		return false, "", 0, 0, nil
	}
	if err != nil {
		return false, "", 0, 0, err
	}
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_passes WHERE campaign_id=$1::uuid`, camp.ID).Scan(&unlocked); err != nil {
		return false, "", 0, 0, err
	}
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(1) FROM cup_campaign_passes WHERE campaign_id=$1::uuid AND status='used'`, camp.ID).Scan(&redeemed); err != nil {
		return false, "", 0, 0, err
	}
	return camp.Enabled, camp.SponsorName, unlocked, redeemed, nil
}

func (s *CupCampaignStore) AdjustPoints(ctx context.Context, campaignID, userID string, delta int, reason string) error {
	reason = strings.TrimSpace(reason)
	if reason == "" || delta == 0 {
		return ErrCupCampaignInvalid
	}
	return s.creditPoints(ctx, campaignID, userID, delta, "adjust", reason, "adjust:"+campaignID+":"+userID+":"+uuid.NewString())
}

func (s *CupCampaignStore) ListFlash(ctx context.Context, campaignID string) ([]CupCampaignFlash, error) {
	rows, err := s.db.Pool.Query(ctx, `
		SELECT id::text, campaign_id::text, title, multiplier, starts_at, ends_at, weekdays, active
		FROM cup_campaign_flash WHERE campaign_id=$1::uuid ORDER BY created_at
	`, campaignID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []CupCampaignFlash{}
	for rows.Next() {
		var f CupCampaignFlash
		var days []int32
		if err := rows.Scan(&f.ID, &f.CampaignID, &f.Title, &f.Multiplier, &f.StartsAt, &f.EndsAt, &days, &f.Active); err != nil {
			return nil, err
		}
		for _, d := range days {
			f.Weekdays = append(f.Weekdays, int(d))
		}
		out = append(out, f)
	}
	return out, rows.Err()
}

func (s *CupCampaignStore) UpsertFlash(ctx context.Context, f CupCampaignFlash) error {
	if strings.TrimSpace(f.Title) == "" || f.Multiplier <= 1 {
		return ErrCupCampaignInvalid
	}
	if f.Weekdays == nil {
		f.Weekdays = []int{}
	}
	if strings.TrimSpace(f.ID) == "" {
		f.ID = uuid.NewString()
		_, err := s.db.Pool.Exec(ctx, `
			INSERT INTO cup_campaign_flash (id, campaign_id, title, multiplier, starts_at, ends_at, weekdays, active)
			VALUES ($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8)
		`, f.ID, f.CampaignID, f.Title, f.Multiplier, f.StartsAt, f.EndsAt, f.Weekdays, f.Active)
		return err
	}
	_, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaign_flash SET title=$3, multiplier=$4, starts_at=$5, ends_at=$6, weekdays=$7, active=$8
		WHERE id=$1::uuid AND campaign_id=$2::uuid
	`, f.ID, f.CampaignID, f.Title, f.Multiplier, f.StartsAt, f.EndsAt, f.Weekdays, f.Active)
	return err
}

func (s *CupCampaignStore) DeleteFlash(ctx context.Context, campaignID, flashID string) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	campaignID = strings.TrimSpace(campaignID)
	flashID = strings.TrimSpace(flashID)
	if campaignID == "" || flashID == "" {
		return ErrCupCampaignInvalid
	}
	tag, err := s.db.Pool.Exec(ctx, `DELETE FROM cup_campaign_flash WHERE id=$1::uuid AND campaign_id=$2::uuid`, flashID, campaignID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrCupCampaignNotFound
	}
	return nil
}

func (s *CupCampaignStore) RecordCommission(ctx context.Context, kind, entityID, payer string, prize, pct, commission float64, currency string, cycle int) error {
	return s.recordCommission(ctx, s.db.Pool, kind, entityID, payer, prize, pct, commission, currency, cycle)
}

func (s *CupCampaignStore) RecordCommissionTx(ctx context.Context, tx pgx.Tx, kind, entityID, payer string, prize, pct, commission float64, currency string, cycle int) error {
	return s.recordCommission(ctx, tx, kind, entityID, payer, prize, pct, commission, currency, cycle)
}

type commissionExec interface {
	Exec(ctx context.Context, sql string, arguments ...any) (pgconn.CommandTag, error)
}

func (s *CupCampaignStore) recordCommission(ctx context.Context, exec commissionExec, kind, entityID, payer string, prize, pct, commission float64, currency string, cycle int) error {
	if cycle < 1 {
		cycle = 1
	}
	_, err := exec.Exec(ctx, `
		INSERT INTO cup_prize_commissions (entity_kind, entity_id, payer_user_id, prize_amount, commission_percent, commission_amount, currency, cycle, held)
		VALUES ($1,$2::uuid,$3::uuid,$4,$5,$6,$7,$8,true)
		ON CONFLICT (entity_kind, entity_id, cycle) DO UPDATE SET
			payer_user_id=EXCLUDED.payer_user_id,
			prize_amount=EXCLUDED.prize_amount,
			commission_percent=EXCLUDED.commission_percent,
			commission_amount=EXCLUDED.commission_amount,
			currency=EXCLUDED.currency,
			held=true,
			updated_at=NOW()
		WHERE cup_prize_commissions.captured=false AND cup_prize_commissions.released=false
	`, kind, entityID, payer, prize, pct, commission, currency, cycle)
	return err
}

func (s *CupCampaignStore) CommissionRow(ctx context.Context, kind, entityID string, cycle int) (payer string, amount float64, currency string, held, captured, released bool, err error) {
	if cycle < 1 {
		cycle = 1
	}
	err = s.db.Pool.QueryRow(ctx, `
		SELECT payer_user_id::text, commission_amount, currency, held, captured, released
		FROM cup_prize_commissions WHERE entity_kind=$1 AND entity_id=$2::uuid AND cycle=$3
	`, kind, entityID, cycle).Scan(&payer, &amount, &currency, &held, &captured, &released)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", 0, "", false, false, false, nil
	}
	return
}

func (s *CupCampaignStore) CommissionHold(ctx context.Context, kind, entityID string, cycle int) (payer string, prize, commission float64, currency string, held, captured, released bool, err error) {
	if cycle < 1 {
		cycle = 1
	}
	err = s.db.Pool.QueryRow(ctx, `
		SELECT payer_user_id::text, prize_amount, commission_amount, currency, held, captured, released
		FROM cup_prize_commissions WHERE entity_kind=$1 AND entity_id=$2::uuid AND cycle=$3
	`, kind, entityID, cycle).Scan(&payer, &prize, &commission, &currency, &held, &captured, &released)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", 0, 0, "", false, false, false, nil
	}
	return
}

func (s *CupCampaignStore) LatestCommissionCycle(ctx context.Context, kind, entityID string) (cycle int, held, captured, released bool, err error) {
	err = s.db.Pool.QueryRow(ctx, `
		SELECT cycle, held, captured, released
		FROM cup_prize_commissions
		WHERE entity_kind=$1 AND entity_id=$2::uuid
		ORDER BY cycle DESC
		LIMIT 1
	`, kind, entityID).Scan(&cycle, &held, &captured, &released)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, false, false, false, nil
	}
	return
}

func (s *CupCampaignStore) NextOfficialHoldCycle(ctx context.Context, entityID string) (int, error) {
	cycle, held, captured, released, err := s.LatestCommissionCycle(ctx, CompetitionEntityTournament, entityID)
	if err != nil {
		return 0, err
	}
	if cycle < 1 {
		return 1, nil
	}
	if captured {
		return cycle, nil
	}
	if released || !held {
		return cycle + 1, nil
	}
	return cycle, nil
}

func (s *CupCampaignStore) MarkCommission(ctx context.Context, kind, entityID string, cycle int, captured, released bool) error {
	if cycle < 1 {
		cycle = 1
	}
	_, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_prize_commissions SET captured=$4, released=$5, updated_at=NOW()
		WHERE entity_kind=$1 AND entity_id=$2::uuid AND cycle=$3
	`, kind, entityID, cycle, captured, released)
	return err
}

func (s *CupCampaignStore) ListCampaigns(ctx context.Context) ([]CupCampaign, error) {
	rows, err := s.db.Pool.Query(ctx, `SELECT `+campaignCols+` FROM cup_campaigns ORDER BY updated_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []CupCampaign{}
	for rows.Next() {
		c, err := scanCampaign(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *c)
	}
	return out, rows.Err()
}

func (s *CupCampaignStore) SetEnabled(ctx context.Context, kind, entityID string, enabled bool) (*CupCampaign, error) {
	camp, err := s.EnsureDraft(ctx, kind, entityID)
	if err != nil {
		return nil, err
	}
	if _, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaigns SET enabled=$2, updated_at=NOW()
		WHERE id=$1::uuid
	`, camp.ID, enabled); err != nil {
		return nil, err
	}
	return s.GetByEntity(ctx, kind, entityID)
}

func (s *CupCampaignStore) DeleteCampaign(ctx context.Context, kind, entityID string) error {
	camp, err := s.GetByEntity(ctx, kind, entityID)
	if errors.Is(err, ErrCupCampaignNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	var used int
	if err := s.db.Pool.QueryRow(ctx, `
		SELECT COUNT(1) FROM cup_campaign_passes WHERE campaign_id=$1::uuid AND status='used'
	`, camp.ID).Scan(&used); err != nil {
		return err
	}
	if used > 0 {
		return ErrCupCampaignInUse
	}
	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `DELETE FROM cup_campaign_passes WHERE campaign_id=$1::uuid`, camp.ID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM cup_campaigns WHERE id=$1::uuid`, camp.ID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
