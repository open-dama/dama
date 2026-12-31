package store

import (
	"context"
	"crypto/rand"
	"errors"
	"math/big"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

const (
	CupDoorCommunity     = "community"
	CupDoorOfficial      = "official"
	CupDoorOfficialOwner = "platform"
)

type CupHostDoor struct {
	ID        string     `json:"id"`
	OwnerKind string     `json:"owner_kind"`
	OwnerID   string     `json:"owner_id"`
	Token     string     `json:"token"`
	CreatedAt time.Time  `json:"created_at"`
	RotatedAt *time.Time `json:"rotated_at,omitempty"`
}

type CupDoorCup struct {
	EntityKind string `json:"entity_kind"`
	EntityID   string `json:"entity_id"`
	Title      string `json:"title"`
	Visibility string `json:"visibility"`
	Status     string `json:"status"`
	JoinCode   string `json:"join_code,omitempty"`
}

func (s *CupCampaignStore) randomDoorToken(length int, alphabet string) (string, error) {
	alphabet = strings.TrimSpace(alphabet)
	if length < 8 || alphabet == "" {
		return "", ErrCupCampaignInvalid
	}
	var b strings.Builder
	max := big.NewInt(int64(len(alphabet)))
	for i := 0; i < length; i++ {
		n, err := rand.Int(rand.Reader, max)
		if err != nil {
			return "", err
		}
		b.WriteByte(alphabet[n.Int64()])
	}
	return b.String(), nil
}

func (s *CupCampaignStore) EnsureDoor(ctx context.Context, ownerKind, ownerID string) (*CupHostDoor, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	ownerKind = strings.TrimSpace(ownerKind)
	ownerID = strings.TrimSpace(ownerID)
	if (ownerKind != CupDoorCommunity && ownerKind != CupDoorOfficial) || ownerID == "" {
		return nil, ErrCupCampaignInvalid
	}
	if rec, err := s.GetDoorByOwner(ctx, ownerKind, ownerID); err == nil && rec != nil {
		return rec, nil
	} else if err != nil && !errors.Is(err, ErrCupCampaignNotFound) {
		return nil, err
	}
	cfg, err := s.DoorSocialSettings(ctx)
	if err != nil {
		return nil, err
	}
	token, err := s.randomDoorToken(cfg.DoorTokenLength, cfg.PassCodeAlphabet)
	if err != nil {
		return nil, err
	}
	id := uuid.NewString()
	_, err = s.db.Pool.Exec(ctx, `
		INSERT INTO cup_host_doors (id, owner_kind, owner_id, token)
		VALUES ($1::uuid,$2,$3,$4)
		ON CONFLICT (owner_kind, owner_id) DO NOTHING
	`, id, ownerKind, ownerID, token)
	if err != nil {
		return nil, err
	}
	return s.GetDoorByOwner(ctx, ownerKind, ownerID)
}

func (s *CupCampaignStore) GetDoorByOwner(ctx context.Context, ownerKind, ownerID string) (*CupHostDoor, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	var rec CupHostDoor
	err := s.db.Pool.QueryRow(ctx, `
		SELECT id::text, owner_kind, owner_id, token, created_at, rotated_at
		FROM cup_host_doors WHERE owner_kind=$1 AND owner_id=$2
	`, strings.TrimSpace(ownerKind), strings.TrimSpace(ownerID)).Scan(&rec.ID, &rec.OwnerKind, &rec.OwnerID, &rec.Token, &rec.CreatedAt, &rec.RotatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrCupCampaignNotFound
	}
	if err != nil {
		return nil, err
	}
	return &rec, nil
}

func (s *CupCampaignStore) GetDoorByToken(ctx context.Context, token string) (*CupHostDoor, error) {
	if !s.ready() {
		return nil, ErrCupCampaignUnavailable
	}
	token = strings.ToUpper(strings.TrimSpace(token))
	if token == "" {
		return nil, ErrCupCampaignNotFound
	}
	var rec CupHostDoor
	err := s.db.Pool.QueryRow(ctx, `
		SELECT id::text, owner_kind, owner_id, token, created_at, rotated_at
		FROM cup_host_doors WHERE token=$1
	`, token).Scan(&rec.ID, &rec.OwnerKind, &rec.OwnerID, &rec.Token, &rec.CreatedAt, &rec.RotatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrCupCampaignNotFound
	}
	if err != nil {
		return nil, err
	}
	return &rec, nil
}

func (s *CupCampaignStore) RotateDoor(ctx context.Context, ownerKind, ownerID string) (*CupHostDoor, error) {
	door, err := s.EnsureDoor(ctx, ownerKind, ownerID)
	if err != nil {
		return nil, err
	}
	cfg, err := s.DoorSocialSettings(ctx)
	if err != nil {
		return nil, err
	}
	token, err := s.randomDoorToken(cfg.DoorTokenLength, cfg.PassCodeAlphabet)
	if err != nil {
		return nil, err
	}
	_, err = s.db.Pool.Exec(ctx, `
		UPDATE cup_host_doors SET token=$2, rotated_at=NOW() WHERE id=$1::uuid
	`, door.ID, token)
	if err != nil {
		return nil, err
	}
	return s.GetDoorByOwner(ctx, ownerKind, ownerID)
}

func (s *CupCampaignStore) RememberPrivateMember(ctx context.Context, ownerKind, ownerID, userID, sourceKind, sourceID string) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	ownerKind = strings.TrimSpace(ownerKind)
	ownerID = strings.TrimSpace(ownerID)
	userID = strings.TrimSpace(userID)
	if ownerKind == "" || ownerID == "" || userID == "" {
		return nil
	}
	_, err := s.db.Pool.Exec(ctx, `
		INSERT INTO cup_host_members (owner_kind, owner_id, user_id, source_kind, source_id)
		VALUES ($1,$2,$3::uuid,$4,$5)
		ON CONFLICT (owner_kind, owner_id, user_id) DO NOTHING
	`, ownerKind, ownerID, userID, strings.TrimSpace(sourceKind), strings.TrimSpace(sourceID))
	return err
}

func (s *CupCampaignStore) IsPrivateMember(ctx context.Context, ownerKind, ownerID, userID string) (bool, error) {
	if !s.ready() {
		return false, ErrCupCampaignUnavailable
	}
	userID = strings.TrimSpace(userID)
	if userID == "" {
		return false, nil
	}
	var n int
	err := s.db.Pool.QueryRow(ctx, `
		SELECT COUNT(1) FROM cup_host_members
		WHERE owner_kind=$1 AND owner_id=$2 AND user_id=$3::uuid
	`, strings.TrimSpace(ownerKind), strings.TrimSpace(ownerID), userID).Scan(&n)
	return n > 0, err
}

func (s *CupCampaignStore) ListDoorCups(ctx context.Context, door *CupHostDoor, viewerID, publicVis, privateVis string, joinableEvent []string, enrollableTournament string, includePrivate bool) ([]CupDoorCup, error) {
	if !s.ready() || door == nil {
		return nil, ErrCupCampaignUnavailable
	}
	out := []CupDoorCup{}
	if door.OwnerKind == CupDoorCommunity {
		vis := []string{strings.TrimSpace(publicVis)}
		if includePrivate && strings.TrimSpace(privateVis) != "" {
			vis = append(vis, strings.TrimSpace(privateVis))
		}
		rows, err := s.db.Pool.Query(ctx, `
			SELECT id::text, title, COALESCE(visibility,''), status, COALESCE(join_code,'')
			FROM hosted_events
			WHERE organizer_id=$1::uuid
			  AND COALESCE(NULLIF(trim(visibility), ''), $2) = ANY($3::text[])
			  AND status = ANY($4::text[])
			ORDER BY created_at DESC
		`, door.OwnerID, publicVis, vis, joinableEvent)
		if err != nil {
			return nil, err
		}
		defer rows.Close()
		for rows.Next() {
			var cup CupDoorCup
			if err := rows.Scan(&cup.EntityID, &cup.Title, &cup.Visibility, &cup.Status, &cup.JoinCode); err != nil {
				return nil, err
			}
			cup.EntityKind = CompetitionEntityEvent
			if strings.TrimSpace(cup.Visibility) == "" {
				cup.Visibility = publicVis
			}
			out = append(out, cup)
		}
		return out, rows.Err()
	}
	vis := []string{strings.TrimSpace(publicVis)}
	if includePrivate && strings.TrimSpace(privateVis) != "" {
		vis = append(vis, strings.TrimSpace(privateVis))
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT id::text, title, COALESCE(NULLIF(trim(visibility), ''), $1), status, COALESCE(join_code,'')
		FROM tournaments
		WHERE COALESCE(NULLIF(trim(visibility), ''), $1) = ANY($2::text[])
		  AND status = $3
		ORDER BY created_at DESC
	`, publicVis, vis, enrollableTournament)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var cup CupDoorCup
		if err := rows.Scan(&cup.EntityID, &cup.Title, &cup.Visibility, &cup.Status, &cup.JoinCode); err != nil {
			return nil, err
		}
		cup.EntityKind = CompetitionEntityTournament
		out = append(out, cup)
	}
	_ = viewerID
	return out, rows.Err()
}

func (s *CupCampaignStore) LatestSponsorLogo(ctx context.Context, ownerKind, ownerID string) string {
	if !s.ready() {
		return ""
	}
	var logo string
	if ownerKind == CupDoorCommunity {
		_ = s.db.Pool.QueryRow(ctx, `
			SELECT COALESCE(c.sponsor_logo_url,'')
			FROM cup_campaigns c
			JOIN hosted_events e ON e.id = c.entity_id
			WHERE c.entity_kind='event' AND e.organizer_id=$1::uuid AND COALESCE(c.sponsor_logo_url,'') <> ''
			ORDER BY c.updated_at DESC LIMIT 1
		`, ownerID).Scan(&logo)
		if strings.TrimSpace(logo) != "" {
			return strings.TrimSpace(logo)
		}
		_ = s.db.Pool.QueryRow(ctx, `
			SELECT COALESCE(logo_url,'') FROM hosted_events
			WHERE organizer_id=$1::uuid AND COALESCE(logo_url,'') <> ''
			ORDER BY created_at DESC LIMIT 1
		`, ownerID).Scan(&logo)
		return strings.TrimSpace(logo)
	}
	_ = s.db.Pool.QueryRow(ctx, `
		SELECT COALESCE(c.sponsor_logo_url,'')
		FROM cup_campaigns c
		WHERE c.entity_kind='tournament' AND COALESCE(c.sponsor_logo_url,'') <> ''
		ORDER BY c.updated_at DESC LIMIT 1
	`).Scan(&logo)
	if strings.TrimSpace(logo) != "" {
		return strings.TrimSpace(logo)
	}
	_ = s.db.Pool.QueryRow(ctx, `
		SELECT COALESCE(sponsor_logo_url,'') FROM tournaments
		WHERE COALESCE(sponsor_logo_url,'') <> ''
		ORDER BY created_at DESC LIMIT 1
	`).Scan(&logo)
	return strings.TrimSpace(logo)
}

func (s *CupCampaignStore) CampaignSponsorLogo(ctx context.Context, kind, entityID string) string {
	if !s.ready() {
		return ""
	}
	camp, err := s.GetByEntity(ctx, kind, entityID)
	if err == nil && camp != nil && strings.TrimSpace(camp.SponsorLogoURL) != "" {
		return strings.TrimSpace(camp.SponsorLogoURL)
	}
	if kind == CompetitionEntityEvent {
		var logo string
		_ = s.db.Pool.QueryRow(ctx, `SELECT COALESCE(sponsor_logo_url, COALESCE(logo_url,'')) FROM hosted_events WHERE id=$1::uuid`, entityID).Scan(&logo)
		return strings.TrimSpace(logo)
	}
	var logo string
	_ = s.db.Pool.QueryRow(ctx, `SELECT COALESCE(sponsor_logo_url,'') FROM tournaments WHERE id=$1::uuid`, entityID).Scan(&logo)
	return strings.TrimSpace(logo)
}
