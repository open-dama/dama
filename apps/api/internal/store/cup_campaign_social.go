package store

import (
	"context"
	"errors"
	"net/url"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

type CupCampaignSocialLink struct {
	ID          string `json:"id"`
	CampaignID  string `json:"campaign_id"`
	PlatformKey string `json:"platform_key"`
	Name        string `json:"name"`
	URL         string `json:"url"`
	Icon        string `json:"icon"`
	Points      int    `json:"points"`
	Active      bool   `json:"active"`
	SortOrder   int    `json:"sort_order"`
	Claimed     bool   `json:"claimed,omitempty"`
}

type CupCampaignSocialSession struct {
	ID          string     `json:"id"`
	CampaignID  string     `json:"campaign_id"`
	LinkID      string     `json:"link_id"`
	UserID      string     `json:"user_id"`
	PlatformKey string     `json:"platform_key"`
	State       string     `json:"state"`
	OpenedAt    time.Time  `json:"opened_at"`
	ReadyAt     *time.Time `json:"ready_at,omitempty"`
	ExpiresAt   time.Time  `json:"expires_at"`
	ClaimedAt   *time.Time `json:"claimed_at,omitempty"`
}

func normalizeSocialKey(raw string) string {
	key := strings.ToLower(strings.TrimSpace(raw))
	key = strings.ReplaceAll(key, " ", "_")
	return key
}

func validSocialURL(raw string) bool {
	u, err := url.Parse(strings.TrimSpace(raw))
	return err == nil && (u.Scheme == "https" || u.Scheme == "http") && strings.TrimSpace(u.Host) != ""
}

func (s *CupCampaignStore) ListSocialLinks(ctx context.Context, campaignID string, activeOnly bool) ([]CupCampaignSocialLink, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	q := `
		SELECT id::text, campaign_id::text, platform_key, name, url, icon, points, active, sort_order
		FROM cup_campaign_social_links WHERE campaign_id=$1::uuid`
	if activeOnly {
		q += ` AND active`
	}
	q += ` ORDER BY sort_order, created_at`
	rows, err := s.db.Pool.Query(ctx, q, campaignID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []CupCampaignSocialLink{}
	for rows.Next() {
		var rec CupCampaignSocialLink
		if err := rows.Scan(&rec.ID, &rec.CampaignID, &rec.PlatformKey, &rec.Name, &rec.URL, &rec.Icon, &rec.Points, &rec.Active, &rec.SortOrder); err != nil {
			return nil, err
		}
		out = append(out, rec)
	}
	return out, rows.Err()
}

// ListSocialLinksPaged returns host-managed social links with skip/limit totals.
func (s *CupCampaignStore) ListSocialLinksPaged(ctx context.Context, campaignID string, skip, limit int) ([]CupCampaignSocialLink, int, error) {
	if !s.ready() {
		return nil, 0, ErrCupCampaignUnavailable
	}
	if skip < 0 {
		skip = 0
	}
	if limit < 1 {
		return []CupCampaignSocialLink{}, 0, nil
	}
	var total int
	if err := s.db.Pool.QueryRow(ctx, `
		SELECT COUNT(*) FROM cup_campaign_social_links WHERE campaign_id=$1::uuid
	`, campaignID).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT id::text, campaign_id::text, platform_key, name, url, icon, points, active, sort_order
		FROM cup_campaign_social_links WHERE campaign_id=$1::uuid
		ORDER BY sort_order, created_at
		LIMIT $2 OFFSET $3
	`, campaignID, limit, skip)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []CupCampaignSocialLink{}
	for rows.Next() {
		var rec CupCampaignSocialLink
		if err := rows.Scan(&rec.ID, &rec.CampaignID, &rec.PlatformKey, &rec.Name, &rec.URL, &rec.Icon, &rec.Points, &rec.Active, &rec.SortOrder); err != nil {
			return nil, 0, err
		}
		out = append(out, rec)
	}
	return out, total, rows.Err()
}

func (s *CupCampaignStore) UpsertSocialLink(ctx context.Context, campaignID string, in CupCampaignSocialLink) (*CupCampaignSocialLink, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	in.PlatformKey = normalizeSocialKey(in.PlatformKey)
	in.Name = strings.TrimSpace(in.Name)
	in.URL = strings.TrimSpace(in.URL)
	if in.PlatformKey == "" || in.Name == "" || !validSocialURL(in.URL) || in.Points < 0 {
		return nil, ErrCupCampaignInvalid
	}
	id := strings.TrimSpace(in.ID)
	if id == "" {
		id = uuid.NewString()
	}
	_, err := s.db.Pool.Exec(ctx, `
		INSERT INTO cup_campaign_social_links (id, campaign_id, platform_key, name, url, icon, points, active, sort_order, updated_at)
		VALUES ($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8,$9,NOW())
		ON CONFLICT (campaign_id, platform_key) DO UPDATE SET
			name=EXCLUDED.name, url=EXCLUDED.url, icon=EXCLUDED.icon, points=EXCLUDED.points,
			active=EXCLUDED.active, sort_order=EXCLUDED.sort_order, updated_at=NOW()
	`, id, campaignID, in.PlatformKey, in.Name, in.URL, strings.TrimSpace(in.Icon), in.Points, in.Active, in.SortOrder)
	if err != nil {
		return nil, err
	}
	links, err := s.ListSocialLinks(ctx, campaignID, false)
	if err != nil {
		return nil, err
	}
	for i := range links {
		if links[i].PlatformKey == in.PlatformKey {
			return &links[i], nil
		}
	}
	return nil, ErrCupCampaignNotFound
}

func (s *CupCampaignStore) DeleteSocialLink(ctx context.Context, campaignID, linkID string) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	tag, err := s.db.Pool.Exec(ctx, `DELETE FROM cup_campaign_social_links WHERE campaign_id=$1::uuid AND id=$2::uuid`, campaignID, linkID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrCupCampaignNotFound
	}
	return nil
}

func (s *CupCampaignStore) StartSocialSession(ctx context.Context, campaignID, userID, platformKey string) (*CupCampaignSocialSession, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	cfg, err := s.DoorSocialSettings(ctx)
	if err != nil {
		return nil, err
	}
	platformKey = normalizeSocialKey(platformKey)
	var link CupCampaignSocialLink
	err = s.db.Pool.QueryRow(ctx, `
		SELECT id::text, campaign_id::text, platform_key, name, url, icon, points, active, sort_order
		FROM cup_campaign_social_links
		WHERE campaign_id=$1::uuid AND platform_key=$2 AND active
	`, campaignID, platformKey).Scan(&link.ID, &link.CampaignID, &link.PlatformKey, &link.Name, &link.URL, &link.Icon, &link.Points, &link.Active, &link.SortOrder)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrCupCampaignNotFound
	}
	if err != nil {
		return nil, err
	}
	id := uuid.NewString()
	expires := time.Now().UTC().Add(time.Duration(cfg.SocialSessionTTLSeconds) * time.Second)
	_, err = s.db.Pool.Exec(ctx, `
		INSERT INTO cup_campaign_social_sessions (id, campaign_id, link_id, user_id, platform_key, state, expires_at)
		VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5,'opened',$6)
	`, id, campaignID, link.ID, userID, platformKey, expires)
	if err != nil {
		return nil, err
	}
	return s.GetSocialSession(ctx, id, userID)
}

func (s *CupCampaignStore) GetSocialSession(ctx context.Context, sessionID, userID string) (*CupCampaignSocialSession, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	cfg, err := s.DoorSocialSettings(ctx)
	if err != nil {
		return nil, err
	}
	var rec CupCampaignSocialSession
	err = s.db.Pool.QueryRow(ctx, `
		SELECT id::text, campaign_id::text, link_id::text, user_id::text, platform_key, state, opened_at, ready_at, expires_at, claimed_at
		FROM cup_campaign_social_sessions WHERE id=$1::uuid AND user_id=$2::uuid
	`, sessionID, userID).Scan(&rec.ID, &rec.CampaignID, &rec.LinkID, &rec.UserID, &rec.PlatformKey, &rec.State, &rec.OpenedAt, &rec.ReadyAt, &rec.ExpiresAt, &rec.ClaimedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrCupCampaignNotFound
	}
	if err != nil {
		return nil, err
	}
	now := time.Now().UTC()
	if rec.State != "claimed" && now.After(rec.ExpiresAt) {
		rec.State = "expired"
		_, _ = s.db.Pool.Exec(ctx, `UPDATE cup_campaign_social_sessions SET state='expired' WHERE id=$1::uuid AND state <> 'claimed'`, rec.ID)
		return &rec, nil
	}
	if rec.State == "opened" || rec.State == "away" {
		if now.Sub(rec.OpenedAt) >= time.Duration(cfg.SocialMinAwaySeconds)*time.Second {
			rec.State = "ready"
			_, _ = s.db.Pool.Exec(ctx, `UPDATE cup_campaign_social_sessions SET state='ready', ready_at=NOW() WHERE id=$1::uuid AND state IN ('opened','away')`, rec.ID)
		} else if rec.State == "opened" && now.Sub(rec.OpenedAt) >= time.Second {
			rec.State = "away"
			_, _ = s.db.Pool.Exec(ctx, `UPDATE cup_campaign_social_sessions SET state='away' WHERE id=$1::uuid AND state='opened'`, rec.ID)
		}
	}
	return &rec, nil
}

func (s *CupCampaignStore) socialAlreadyClaimed(ctx context.Context, campaignID, platformKey string, ident CupIdentitySignal, gpsMeters int) (bool, error) {
	rows, err := s.db.Pool.Query(ctx, `
		SELECT user_id::text, COALESCE(fingerprint,''), COALESCE(visitor_id,''), COALESCE(user_agent,''), COALESCE(ip_hint,''), latitude, longitude
		FROM cup_campaign_social_claims
		WHERE campaign_id=$1::uuid AND platform_key=$2
	`, campaignID, platformKey)
	if err != nil {
		return false, err
	}
	defer rows.Close()
	for rows.Next() {
		var rec CupIdentitySignal
		var lat, lng *float64
		if err := rows.Scan(&rec.UserID, &rec.Fingerprint, &rec.VisitorID, &rec.UserAgent, &rec.IPHint, &lat, &lng); err != nil {
			return false, err
		}
		rec.Latitude, rec.Longitude = lat, lng
		if identityOverlapSocial(ident, rec, gpsMeters) {
			return true, nil
		}
	}
	return false, rows.Err()
}

func (s *CupCampaignStore) ClaimSocial(ctx context.Context, camp *CupCampaign, userID, sessionID string, ident CupIdentitySignal, ownerUserID, email, phone string, similarEmails, similarPhones [][2]string) (int, error) {
	if !s.ready() || camp == nil || !camp.Enabled || !camp.PointsEnabled {
		return 0, ErrCupCampaignInvalid
	}
	cfg, err := s.DoorSocialSettings(ctx)
	if err != nil {
		return 0, err
	}
	sess, err := s.GetSocialSession(ctx, sessionID, userID)
	if err != nil {
		return 0, err
	}
	if sess.CampaignID != camp.ID {
		return 0, ErrCupCampaignForbidden
	}
	if sess.State != "ready" {
		return 0, ErrCupCampaignLocked
	}
	if strings.TrimSpace(ident.Fingerprint) == "" || strings.TrimSpace(ident.IPHint) == "" {
		return 0, ErrCupCampaignInvalid
	}
	if strings.TrimSpace(ownerUserID) != "" && ownerUserID == userID {
		return 0, ErrCupCampaignForbidden
	}
	claimed, err := s.socialAlreadyClaimed(ctx, camp.ID, sess.PlatformKey, ident, cfg.GPSClusterMeters)
	if err != nil {
		return 0, err
	}
	if claimed {
		return 0, ErrCupCampaignOnce
	}
	prevEmails, prevPhones, contactErr := s.SocialClaimantContacts(ctx, camp.ID, sess.PlatformKey)
	if contactErr != nil {
		return 0, contactErr
	}
	for _, pair := range prevEmails {
		if emailsSimilar(email, pair[0]) {
			return 0, ErrCupCampaignOnce
		}
	}
	for _, pair := range prevPhones {
		if phonesSimilar(phone, pair[0]) {
			return 0, ErrCupCampaignOnce
		}
	}
	_ = similarEmails
	_ = similarPhones
	var link CupCampaignSocialLink
	err = s.db.Pool.QueryRow(ctx, `
		SELECT id::text, campaign_id::text, platform_key, name, url, icon, points, active, sort_order
		FROM cup_campaign_social_links WHERE id=$1::uuid
	`, sess.LinkID).Scan(&link.ID, &link.CampaignID, &link.PlatformKey, &link.Name, &link.URL, &link.Icon, &link.Points, &link.Active, &link.SortOrder)
	if err != nil {
		return 0, err
	}
	tx, err := s.db.Pool.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	points := link.Points
	if camp.PointsEnabled {
		points, err = s.applyMultipliersTx(ctx, tx, camp, userID, points)
		if err != nil {
			return 0, err
		}
		points, err = s.capPointsTx(ctx, tx, camp, userID, points)
		if err != nil {
			return 0, err
		}
	} else {
		points = 0
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO cup_campaign_social_claims (campaign_id, link_id, user_id, platform_key, fingerprint, visitor_id, user_agent, ip_hint, latitude, longitude, points_awarded)
		VALUES ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,$7,$8,$9,$10,$11)
	`, camp.ID, link.ID, userID, sess.PlatformKey, ident.Fingerprint, ident.VisitorID, ident.UserAgent, ident.IPHint, ident.Latitude, ident.Longitude, points)
	if err != nil {
		return 0, err
	}
	_, err = tx.Exec(ctx, `UPDATE cup_campaign_social_sessions SET state='claimed', claimed_at=NOW() WHERE id=$1::uuid`, sess.ID)
	if err != nil {
		return 0, err
	}
	if points > 0 {
		if err := s.creditPointsTx(ctx, tx, camp.ID, userID, points, cfg.SocialPointsSource, sess.PlatformKey, "social:"+camp.ID+":"+userID+":"+sess.PlatformKey); err != nil {
			return 0, err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return points, nil
}

func (s *CupCampaignStore) ClaimedSocialKeys(ctx context.Context, campaignID, userID string) (map[string]bool, error) {
	out := map[string]bool{}
	if !s.ready() {
		return out, ErrCupCampaignUnavailable
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT platform_key FROM cup_campaign_social_claims WHERE campaign_id=$1::uuid AND user_id=$2::uuid
	`, campaignID, userID)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	for rows.Next() {
		var key string
		if err := rows.Scan(&key); err != nil {
			return out, err
		}
		out[key] = true
	}
	return out, rows.Err()
}

func (s *CupCampaignStore) SocialClaimantContacts(ctx context.Context, campaignID, platformKey string) ([][2]string, [][2]string, error) {
	rows, err := s.db.Pool.Query(ctx, `
		SELECT COALESCE(u.email,''), COALESCE(u.primary_phone,'')
		FROM cup_campaign_social_claims c
		JOIN users u ON u.id = c.user_id
		WHERE c.campaign_id=$1::uuid AND c.platform_key=$2
	`, campaignID, platformKey)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()
	emails, phones := [][2]string{}, [][2]string{}
	for rows.Next() {
		var email, phone string
		if err := rows.Scan(&email, &phone); err != nil {
			return nil, nil, err
		}
		emails = append(emails, [2]string{email, ""})
		phones = append(phones, [2]string{phone, ""})
	}
	return emails, phones, rows.Err()
}
