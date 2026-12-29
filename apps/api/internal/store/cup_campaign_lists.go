package store

import (
	"context"
	"strings"
	"time"
)

type CupCampaignListFilter struct {
	Q       string
	Kind    string
	Enabled *bool
	Skip    int
	Limit   int
}

type CupCampaignListRow struct {
	CupCampaign
	EntityTitle  string `json:"entity_title"`
	Unlocked     int    `json:"unlocked"`
	Redeemed     int    `json:"redeemed"`
	ActivePasses int    `json:"active_passes"`
}

// ConsoleCampaignListRow is one cup on the console Campaigns page.
// Cups without a saved campaign still appear so admins can open setup.
type ConsoleCampaignListRow struct {
	ID           string `json:"id"`
	EntityKind   string `json:"entity_kind"`
	EntityID     string `json:"entity_id"`
	EntityTitle  string `json:"entity_title"`
	Enabled      bool   `json:"enabled"`
	SponsorName  string `json:"sponsor_name"`
	Unlocked     int    `json:"unlocked"`
	Redeemed     int    `json:"redeemed"`
	ActivePasses int    `json:"active_passes"`
}

type HostCampaignListRow struct {
	EntityKind   string `json:"entity_kind"`
	EntityID     string `json:"entity_id"`
	EntityTitle  string `json:"entity_title"`
	CampaignID   string `json:"campaign_id,omitempty"`
	Enabled      bool   `json:"enabled"`
	SponsorName  string `json:"sponsor_name"`
	Unlocked     int    `json:"unlocked"`
	Redeemed     int    `json:"redeemed"`
	ActivePasses int    `json:"active_passes"`
}

// PlayerCampaignCupRow is one joined cup with an enabled campaign.
type PlayerCampaignCupRow struct {
	EntityKind  string `json:"entity_kind"`
	EntityID    string `json:"entity_id"`
	EntityTitle string `json:"entity_title"`
	SponsorName string `json:"sponsor_name"`
	Enabled     bool   `json:"enabled"`
	Wins        int    `json:"wins"`
}

type CupCampaignPassListRow struct {
	CupCampaignPass
	Username string `json:"username,omitempty"`
}

func (s *CupCampaignStore) expireDuePassesGlobal(ctx context.Context) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	_, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaign_passes
		SET status='expired', updated_at=NOW()
		WHERE status='active' AND expires_at IS NOT NULL AND expires_at < NOW()
	`)
	return err
}

func likeQuery(q string) string {
	q = strings.TrimSpace(q)
	if q == "" {
		return ""
	}
	return "%" + strings.ReplaceAll(strings.ReplaceAll(q, `%`, `\%`), `_`, `\_`) + "%"
}

func (s *CupCampaignStore) ListCampaignsPaged(ctx context.Context, f CupCampaignListFilter) ([]ConsoleCampaignListRow, int, error) {
	if !s.ready() {
		return nil, 0, ErrCupCampaignUnavailable
	}
	if err := s.expireDuePassesGlobal(ctx); err != nil {
		return nil, 0, err
	}
	kind := strings.TrimSpace(f.Kind)
	like := likeQuery(f.Q)
	from := `
		FROM (
			SELECT 'tournament'::text AS entity_kind, t.id AS entity_id, COALESCE(t.title,'') AS entity_title, t.created_at AS created_at
			FROM tournaments t
			UNION ALL
			SELECT 'event'::text, e.id, COALESCE(e.title,''), e.created_at
			FROM hosted_events e
		) u
		LEFT JOIN cup_campaigns c ON c.entity_kind=u.entity_kind AND c.entity_id=u.entity_id`
	where := ` WHERE 1=1`
	args := []any{}
	n := 1
	if kind == CompetitionEntityEvent || kind == CompetitionEntityTournament {
		where += ` AND u.entity_kind=$` + itoa(n)
		args = append(args, kind)
		n++
	}
	if f.Enabled != nil {
		where += ` AND COALESCE(c.enabled,false)=$` + itoa(n)
		args = append(args, *f.Enabled)
		n++
	}
	if like != "" {
		where += ` AND (COALESCE(c.sponsor_name,'') ILIKE $` + itoa(n) + ` ESCAPE '\' OR u.entity_title ILIKE $` + itoa(n) + ` ESCAPE '\')`
		args = append(args, like)
		n++
	}
	var total int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(*) `+from+where, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	listSQL := `
		SELECT COALESCE(c.id::text,''), u.entity_kind, u.entity_id::text, u.entity_title,
			COALESCE(c.enabled,false), COALESCE(c.sponsor_name,''),
			COALESCE((SELECT COUNT(*) FROM cup_campaign_passes p WHERE p.campaign_id=c.id),0),
			COALESCE((SELECT COUNT(*) FROM cup_campaign_passes p WHERE p.campaign_id=c.id AND p.status='used'),0),
			COALESCE((SELECT COUNT(*) FROM cup_campaign_passes p WHERE p.campaign_id=c.id AND p.status='active'),0)
		` + from + where + `
		ORDER BY COALESCE(c.updated_at, u.created_at) DESC
		LIMIT $` + itoa(n) + ` OFFSET $` + itoa(n+1)
	args = append(args, f.Limit, f.Skip)
	rows, err := s.db.Pool.Query(ctx, listSQL, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []ConsoleCampaignListRow{}
	for rows.Next() {
		var row ConsoleCampaignListRow
		if err := rows.Scan(&row.ID, &row.EntityKind, &row.EntityID, &row.EntityTitle, &row.Enabled, &row.SponsorName, &row.Unlocked, &row.Redeemed, &row.ActivePasses); err != nil {
			return nil, 0, err
		}
		out = append(out, row)
	}
	return out, total, rows.Err()
}

func campaignColsPrefixed(alias string) string {
	a := alias + "."
	return a + `id, ` + a + `entity_kind, ` + a + `entity_id::text, ` + a + `enabled, ` + a + `sponsor_name, ` + a + `sponsor_logo_url, ` + a + `sponsor_user_id::text, ` +
		a + `sponsor_message, ` + a + `post_game_note, ` + a + `points_enabled, ` + a + `points_name, ` + a + `points_symbol, ` +
		a + `points_per_win, ` + a + `points_for_finish, ` + a + `points_for_invite, ` + a + `min_moves, ` + a + `daily_win_cap, ` + a + `same_opponent_cap, ` +
		a + `daily_points_cap, ` + a + `lifetime_points_cap, ` + a + `welcome_back_enabled, ` + a + `welcome_back_idle_days, ` + a + `welcome_back_multiplier, ` +
		a + `claim_cap_per_player, ` + a + `updated_at`
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var b [12]byte
	i := len(b)
	for n > 0 {
		i--
		b[i] = byte('0' + n%10)
		n /= 10
	}
	return string(b[i:])
}

func (s *CupCampaignStore) ListHostCampaignsPaged(ctx context.Context, organizerID string, f CupCampaignListFilter) ([]HostCampaignListRow, int, error) {
	if !s.ready() {
		return nil, 0, ErrCupCampaignUnavailable
	}
	organizerID = strings.TrimSpace(organizerID)
	if organizerID == "" {
		return []HostCampaignListRow{}, 0, nil
	}
	if err := s.expireDuePassesGlobal(ctx); err != nil {
		return nil, 0, err
	}
	like := likeQuery(f.Q)
	where := `WHERE e.organizer_id=$1::uuid`
	args := []any{organizerID}
	n := 2
	if f.Enabled != nil {
		where += ` AND COALESCE(c.enabled,false)=$` + itoa(n)
		args = append(args, *f.Enabled)
		n++
	}
	if like != "" {
		where += ` AND (COALESCE(e.title,'') ILIKE $` + itoa(n) + ` ESCAPE '\' OR COALESCE(c.sponsor_name,'') ILIKE $` + itoa(n) + ` ESCAPE '\')`
		args = append(args, like)
		n++
	}
	from := `
		FROM hosted_events e
		LEFT JOIN cup_campaigns c ON c.entity_kind='event' AND c.entity_id=e.id
		` + where
	var total int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(*) `+from, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	listSQL := `
		SELECT 'event', e.id::text, COALESCE(e.title,''), COALESCE(c.id::text,''), COALESCE(c.enabled,false), COALESCE(c.sponsor_name,''),
			COALESCE((SELECT COUNT(*) FROM cup_campaign_passes p WHERE p.campaign_id=c.id),0),
			COALESCE((SELECT COUNT(*) FROM cup_campaign_passes p WHERE p.campaign_id=c.id AND p.status='used'),0),
			COALESCE((SELECT COUNT(*) FROM cup_campaign_passes p WHERE p.campaign_id=c.id AND p.status='active'),0)
		` + from + `
		ORDER BY e.created_at DESC
		LIMIT $` + itoa(n) + ` OFFSET $` + itoa(n+1)
	args = append(args, f.Limit, f.Skip)
	rows, err := s.db.Pool.Query(ctx, listSQL, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []HostCampaignListRow{}
	for rows.Next() {
		var row HostCampaignListRow
		if err := rows.Scan(&row.EntityKind, &row.EntityID, &row.EntityTitle, &row.CampaignID, &row.Enabled, &row.SponsorName, &row.Unlocked, &row.Redeemed, &row.ActivePasses); err != nil {
			return nil, 0, err
		}
		out = append(out, row)
	}
	return out, total, rows.Err()
}

func (s *CupCampaignStore) ListPassesForUserPaged(ctx context.Context, userID, status, kind, entityID, q string, skip, limit int) ([]CupCampaignPass, int, error) {
	if !s.ready() {
		return nil, 0, ErrCupCampaignUnavailable
	}
	userID = strings.TrimSpace(userID)
	kind = strings.TrimSpace(kind)
	entityID = strings.TrimSpace(entityID)
	if _, err := s.db.Pool.Exec(ctx, `
		UPDATE cup_campaign_passes
		SET status='expired', updated_at=NOW()
		WHERE user_id=$1::uuid AND status='active' AND expires_at IS NOT NULL AND expires_at < NOW()
	`, userID); err != nil {
		return nil, 0, err
	}
	from := ` FROM cup_campaign_passes p JOIN cup_campaign_offers o ON o.id = p.offer_id JOIN cup_campaigns c ON c.id = p.campaign_id`
	where := ` WHERE p.user_id=$1::uuid`
	args := []any{userID}
	n := 2
	status = strings.TrimSpace(status)
	if status == "active" || status == "used" || status == "expired" {
		where += ` AND p.status=$` + itoa(n)
		args = append(args, status)
		n++
	}
	if kind != "" && entityID != "" {
		where += ` AND c.entity_kind=$` + itoa(n) + ` AND c.entity_id=$` + itoa(n+1) + `::uuid`
		args = append(args, kind, entityID)
		n += 2
	}
	like := likeQuery(q)
	if like != "" {
		where += ` AND (p.code ILIKE $` + itoa(n) + ` ESCAPE '\' OR COALESCE(o.title,'') ILIKE $` + itoa(n) + ` ESCAPE '\' OR COALESCE(c.sponsor_name,'') ILIKE $` + itoa(n) + ` ESCAPE '\' OR ` + passEntityTitleSQL + ` ILIKE $` + itoa(n) + ` ESCAPE '\')`
		args = append(args, like)
		n++
	}
	var total int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(*)`+from+where, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	listSQL := `SELECT ` + passSelect + where + ` ORDER BY p.created_at DESC LIMIT $` + itoa(n) + ` OFFSET $` + itoa(n+1)
	args = append(args, limit, skip)
	rows, err := s.db.Pool.Query(ctx, listSQL, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []CupCampaignPass{}
	for rows.Next() {
		p, err := scanPass(rows)
		if err != nil {
			return nil, 0, err
		}
		if err := s.expireIfNeeded(ctx, p); err != nil {
			return nil, 0, err
		}
		out = append(out, *p)
	}
	return out, total, rows.Err()
}

func (s *CupCampaignStore) ListPassesForCampaignPaged(ctx context.Context, campaignID, status, q string, skip, limit int) ([]CupCampaignPassListRow, int, error) {
	if err := s.expireDuePasses(ctx, campaignID); err != nil {
		return nil, 0, err
	}
	where := ` WHERE p.campaign_id=$1::uuid`
	args := []any{campaignID}
	n := 2
	status = strings.TrimSpace(status)
	if status == "active" || status == "used" || status == "expired" {
		where += ` AND p.status=$` + itoa(n)
		args = append(args, status)
		n++
	}
	like := likeQuery(q)
	if like != "" {
		where += ` AND (p.code ILIKE $` + itoa(n) + ` ESCAPE '\' OR COALESCE(o.title,'') ILIKE $` + itoa(n) + ` ESCAPE '\' OR COALESCE(u.username,'') ILIKE $` + itoa(n) + ` ESCAPE '\')`
		args = append(args, like)
		n++
	}
	from := `
		FROM cup_campaign_passes p
		JOIN cup_campaign_offers o ON o.id = p.offer_id
		JOIN cup_campaigns c ON c.id = p.campaign_id
		LEFT JOIN users u ON u.id = p.user_id`
	var total int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(*) `+from+where, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	listSQL := `SELECT ` + passSelectCols + `, COALESCE(u.username,'') ` + from + where +
		` ORDER BY p.created_at DESC LIMIT $` + itoa(n) + ` OFFSET $` + itoa(n+1)
	args = append(args, limit, skip)
	rows, err := s.db.Pool.Query(ctx, listSQL, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []CupCampaignPassListRow{}
	for rows.Next() {
		var row CupCampaignPassListRow
		var usedBy *string
		if err := rows.Scan(&row.ID, &row.CampaignID, &row.OfferID, &row.UserID, &row.Code, &row.Status, &row.PointsSpent, &row.ExpiresAt, &row.UsedAt, &usedBy, &row.CreatedAt,
			&row.Title, &row.OfferType, &row.ClaimNote, &row.SponsorName, &row.EntityKind, &row.EntityID, &row.EntityTitle, &row.Username); err != nil {
			return nil, 0, err
		}
		if usedBy != nil {
			row.UsedBy = *usedBy
		}
		out = append(out, row)
	}
	return out, total, rows.Err()
}

const passSelectCols = `
	p.id::text, p.campaign_id::text, p.offer_id::text, p.user_id::text, p.code, p.status, p.points_spent, p.expires_at, p.used_at, p.used_by::text, p.created_at,
	o.title, o.offer_type, o.claim_note, c.sponsor_name, c.entity_kind, c.entity_id::text, ` + passEntityTitleSQL

func (s *CupCampaignStore) ListRedeemedPassesPaged(ctx context.Context, actorID string, admin bool, q string, skip, limit int) ([]CupCampaignPassListRow, int, error) {
	if err := s.expireDuePassesGlobal(ctx); err != nil {
		return nil, 0, err
	}
	where := ` WHERE p.status='used'`
	args := []any{}
	n := 1
	if !admin {
		where += ` AND e.organizer_id=$` + itoa(n) + `::uuid AND c.entity_kind='event'`
		args = append(args, actorID)
		n++
	}
	like := likeQuery(q)
	if like != "" {
		where += ` AND (p.code ILIKE $` + itoa(n) + ` ESCAPE '\' OR COALESCE(o.title,'') ILIKE $` + itoa(n) + ` ESCAPE '\' OR COALESCE(u.username,'') ILIKE $` + itoa(n) + ` ESCAPE '\' OR COALESCE(c.sponsor_name,'') ILIKE $` + itoa(n) + ` ESCAPE '\' OR (` + passEntityTitleSQL + `) ILIKE $` + itoa(n) + ` ESCAPE '\')`
		args = append(args, like)
		n++
	}
	from := `
		FROM cup_campaign_passes p
		JOIN cup_campaign_offers o ON o.id = p.offer_id
		JOIN cup_campaigns c ON c.id = p.campaign_id
		LEFT JOIN users u ON u.id = p.user_id
		LEFT JOIN hosted_events e ON c.entity_kind='event' AND e.id=c.entity_id`
	var total int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(*) `+from+where, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	listSQL := `SELECT ` + passSelectCols + `, COALESCE(u.username,'') ` + from + where +
		` ORDER BY p.used_at DESC NULLS LAST, p.created_at DESC LIMIT $` + itoa(n) + ` OFFSET $` + itoa(n+1)
	args = append(args, limit, skip)
	rows, err := s.db.Pool.Query(ctx, listSQL, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []CupCampaignPassListRow{}
	for rows.Next() {
		var row CupCampaignPassListRow
		var usedBy *string
		if err := rows.Scan(&row.ID, &row.CampaignID, &row.OfferID, &row.UserID, &row.Code, &row.Status, &row.PointsSpent, &row.ExpiresAt, &row.UsedAt, &usedBy, &row.CreatedAt,
			&row.Title, &row.OfferType, &row.ClaimNote, &row.SponsorName, &row.EntityKind, &row.EntityID, &row.EntityTitle, &row.Username); err != nil {
			return nil, 0, err
		}
		if usedBy != nil {
			row.UsedBy = *usedBy
		}
		out = append(out, row)
	}
	return out, total, rows.Err()
}

func (s *CupCampaignStore) ListMembersPaged(ctx context.Context, campaignID string, skip, limit int) ([]map[string]any, int, error) {
	if !s.ready() {
		return nil, 0, ErrCupCampaignUnavailable
	}
	var total int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(*) FROM cup_campaign_progress WHERE campaign_id=$1::uuid`, campaignID).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT p.user_id::text, COALESCE(u.username,''), p.wins, p.invites, p.finished,
			COALESCE(w.points_balance,0), COALESCE(w.total_earned,0), COALESCE(w.total_spent,0)
		FROM cup_campaign_progress p
		LEFT JOIN users u ON u.id = p.user_id
		LEFT JOIN cup_campaign_wallets w ON w.campaign_id = p.campaign_id AND w.user_id = p.user_id
		WHERE p.campaign_id=$1::uuid
		ORDER BY p.wins DESC, p.updated_at DESC
		LIMIT $2 OFFSET $3
	`, campaignID, limit, skip)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var userID, username string
		var wins, invites, balance, earned, spent int
		var finished bool
		if err := rows.Scan(&userID, &username, &wins, &invites, &finished, &balance, &earned, &spent); err != nil {
			return nil, 0, err
		}
		out = append(out, map[string]any{
			"user_id": userID, "username": username, "wins": wins, "invites": invites,
			"finished": finished, "points_balance": balance, "total_earned": earned, "total_spent": spent,
		})
	}
	return out, total, rows.Err()
}

func (s *CupCampaignStore) ListInvitesPaged(ctx context.Context, campaignID string, skip, limit int) ([]map[string]any, int, error) {
	if !s.ready() {
		return nil, 0, ErrCupCampaignUnavailable
	}
	var total int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(*) FROM cup_campaign_invites WHERE campaign_id=$1::uuid`, campaignID).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT i.inviter_id::text, COALESCE(a.username,''), i.invitee_id::text, COALESCE(b.username,''), i.created_at
		FROM cup_campaign_invites i
		LEFT JOIN users a ON a.id = i.inviter_id
		LEFT JOIN users b ON b.id = i.invitee_id
		WHERE i.campaign_id=$1::uuid
		ORDER BY i.created_at DESC
		LIMIT $2 OFFSET $3
	`, campaignID, limit, skip)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var inviterID, inviterName, inviteeID, inviteeName string
		var created time.Time
		if err := rows.Scan(&inviterID, &inviterName, &inviteeID, &inviteeName, &created); err != nil {
			return nil, 0, err
		}
		out = append(out, map[string]any{
			"inviter_id": inviterID, "inviter_username": inviterName,
			"invitee_id": inviteeID, "invitee_username": inviteeName,
			"created_at": created,
		})
	}
	return out, total, rows.Err()
}

func (s *CupCampaignStore) ListLedgerPaged(ctx context.Context, campaignID string, skip, limit int) ([]map[string]any, int, error) {
	if !s.ready() {
		return nil, 0, ErrCupCampaignUnavailable
	}
	var total int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(*) FROM cup_campaign_ledger WHERE campaign_id=$1::uuid`, campaignID).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := s.db.Pool.Query(ctx, `
		SELECT l.user_id::text, COALESCE(u.username,''), l.source, COALESCE(l.source_id,''), l.points, l.created_at
		FROM cup_campaign_ledger l
		LEFT JOIN users u ON u.id = l.user_id
		WHERE l.campaign_id=$1::uuid
		ORDER BY l.created_at DESC
		LIMIT $2 OFFSET $3
	`, campaignID, limit, skip)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var userID, username, source, sourceID string
		var points int
		var created time.Time
		if err := rows.Scan(&userID, &username, &source, &sourceID, &points, &created); err != nil {
			return nil, 0, err
		}
		out = append(out, map[string]any{
			"user_id": userID, "username": username, "source": source, "source_id": sourceID,
			"points": points, "created_at": created,
		})
	}
	return out, total, rows.Err()
}

func (s *CupCampaignStore) ListPlayerCampaignCupsPaged(ctx context.Context, userID, q string, skip, limit int) ([]PlayerCampaignCupRow, int, error) {
	if !s.ready() {
		return nil, 0, ErrCupCampaignUnavailable
	}
	userID = strings.TrimSpace(userID)
	if userID == "" {
		return []PlayerCampaignCupRow{}, 0, nil
	}
	approved := ""
	if s.settings != nil {
		approved = strings.TrimSpace(s.settings.ClientEnums().HostedEventEntryApproved)
	}
	if approved == "" {
		return nil, 0, ErrCupCampaignUnavailable
	}
	from := `
		FROM (
			SELECT 'tournament'::text AS entity_kind, t.id AS entity_id, COALESCE(t.title,'') AS entity_title, COALESCE(c.sponsor_name,'') AS sponsor_name, c.enabled, COALESCE(p.wins,0) AS wins
			FROM tournament_entries e
			JOIN tournaments t ON t.id = e.tournament_id
			JOIN cup_campaigns c ON c.entity_kind='tournament' AND c.entity_id=t.id AND c.enabled=true
			LEFT JOIN cup_campaign_progress p ON p.campaign_id=c.id AND p.user_id=e.user_id
			WHERE e.user_id=$1::uuid
			UNION
			SELECT 'event'::text, ev.id, COALESCE(ev.title,''), COALESCE(c.sponsor_name,''), c.enabled, COALESCE(p.wins,0)
			FROM hosted_event_entries e
			JOIN hosted_events ev ON ev.id = e.event_id
			JOIN cup_campaigns c ON c.entity_kind='event' AND c.entity_id=ev.id AND c.enabled=true
			LEFT JOIN cup_campaign_progress p ON p.campaign_id=c.id AND p.user_id=e.user_id
			WHERE e.user_id=$1::uuid AND e.status=$2
		) u`
	where := ""
	args := []any{userID, approved}
	n := 3
	like := likeQuery(q)
	if like != "" {
		where = ` WHERE (u.entity_title ILIKE $3 ESCAPE '\' OR u.sponsor_name ILIKE $3 ESCAPE '\')`
		args = append(args, like)
		n = 4
	}
	var total int
	if err := s.db.Pool.QueryRow(ctx, `SELECT COUNT(*) `+from+where, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	listArgs := append(append([]any{}, args...), limit, skip)
	rows, err := s.db.Pool.Query(ctx, `
		SELECT u.entity_kind, u.entity_id::text, u.entity_title, u.sponsor_name, u.enabled, u.wins
		`+from+where+`
		ORDER BY u.entity_title ASC, u.entity_id ASC
		LIMIT $`+itoa(n)+` OFFSET $`+itoa(n+1)+`
	`, listArgs...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []PlayerCampaignCupRow{}
	for rows.Next() {
		var row PlayerCampaignCupRow
		if err := rows.Scan(&row.EntityKind, &row.EntityID, &row.EntityTitle, &row.SponsorName, &row.Enabled, &row.Wins); err != nil {
			return nil, 0, err
		}
		out = append(out, row)
	}
	return out, total, rows.Err()
}
