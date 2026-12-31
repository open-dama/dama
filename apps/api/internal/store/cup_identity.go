package store

import (
	"context"
	"math"
	"strings"
)

type CupIdentitySignal struct {
	UserID      string
	Fingerprint string
	VisitorID   string
	UserAgent   string
	IPHint      string
	Latitude    *float64
	Longitude   *float64
}

func (s *CupCampaignStore) UpsertIdentity(ctx context.Context, in CupIdentitySignal) error {
	if !s.ready() {
		return ErrCupCampaignUnavailable
	}
	in.UserID = strings.TrimSpace(in.UserID)
	if in.UserID == "" {
		return ErrCupCampaignInvalid
	}
	_, err := s.db.Pool.Exec(ctx, `
		INSERT INTO cup_identity_signals (user_id, fingerprint, visitor_id, user_agent, ip_hint, latitude, longitude, updated_at)
		VALUES ($1::uuid,$2,$3,$4,$5,$6,$7,NOW())
		ON CONFLICT (user_id) DO UPDATE SET
			fingerprint=CASE WHEN EXCLUDED.fingerprint <> '' THEN EXCLUDED.fingerprint ELSE cup_identity_signals.fingerprint END,
			visitor_id=CASE WHEN EXCLUDED.visitor_id <> '' THEN EXCLUDED.visitor_id ELSE cup_identity_signals.visitor_id END,
			user_agent=CASE WHEN EXCLUDED.user_agent <> '' THEN EXCLUDED.user_agent ELSE cup_identity_signals.user_agent END,
			ip_hint=CASE WHEN EXCLUDED.ip_hint <> '' THEN EXCLUDED.ip_hint ELSE cup_identity_signals.ip_hint END,
			latitude=COALESCE(EXCLUDED.latitude, cup_identity_signals.latitude),
			longitude=COALESCE(EXCLUDED.longitude, cup_identity_signals.longitude),
			updated_at=NOW()
	`, in.UserID, strings.TrimSpace(in.Fingerprint), strings.TrimSpace(in.VisitorID), strings.TrimSpace(in.UserAgent), strings.TrimSpace(in.IPHint), in.Latitude, in.Longitude)
	return err
}

func (s *CupCampaignStore) IdentityOf(ctx context.Context, userID string) (CupIdentitySignal, error) {
	var out CupIdentitySignal
	if !s.ready() {
		return out, ErrCupCampaignUnavailable
	}
	userID = strings.TrimSpace(userID)
	if userID == "" {
		return out, nil
	}
	var lat, lng *float64
	err := s.db.Pool.QueryRow(ctx, `
		SELECT user_id::text, COALESCE(fingerprint,''), COALESCE(visitor_id,''), COALESCE(user_agent,''), COALESCE(ip_hint,''), latitude, longitude
		FROM cup_identity_signals WHERE user_id=$1::uuid
	`, userID).Scan(&out.UserID, &out.Fingerprint, &out.VisitorID, &out.UserAgent, &out.IPHint, &lat, &lng)
	if err != nil {
		_ = s.db.Pool.QueryRow(ctx, `
			SELECT user_id::text, COALESCE(fingerprint,''), '', COALESCE(user_agent,''), COALESCE(ip_hint,'')
			FROM device_fingerprints WHERE user_id=$1::uuid
			ORDER BY last_seen_at DESC LIMIT 1
		`, userID).Scan(&out.UserID, &out.Fingerprint, &out.VisitorID, &out.UserAgent, &out.IPHint)
		return out, nil
	}
	out.Latitude, out.Longitude = lat, lng
	return out, nil
}

func gpsClustered(a, b CupIdentitySignal, meters int) bool {
	if a.Latitude == nil || a.Longitude == nil || b.Latitude == nil || b.Longitude == nil || meters < 1 {
		return false
	}
	return haversineMeters(*a.Latitude, *a.Longitude, *b.Latitude, *b.Longitude) <= float64(meters)
}

func haversineMeters(lat1, lon1, lat2, lon2 float64) float64 {
	const earth = 6371000.0
	toRad := math.Pi / 180
	dLat := (lat2 - lat1) * toRad
	dLon := (lon2 - lon1) * toRad
	la1 := lat1 * toRad
	la2 := lat2 * toRad
	h := math.Sin(dLat/2)*math.Sin(dLat/2) + math.Cos(la1)*math.Cos(la2)*math.Sin(dLon/2)*math.Sin(dLon/2)
	return 2 * earth * math.Asin(math.Min(1, math.Sqrt(h)))
}

func identityOverlapPlay(a, b CupIdentitySignal, gpsMeters int) bool {
	if strings.TrimSpace(a.UserID) != "" && a.UserID == b.UserID {
		return true
	}
	fpA, fpB := strings.TrimSpace(a.Fingerprint), strings.TrimSpace(b.Fingerprint)
	ipA, ipB := strings.TrimSpace(a.IPHint), strings.TrimSpace(b.IPHint)
	uaA, uaB := strings.TrimSpace(a.UserAgent), strings.TrimSpace(b.UserAgent)
	vidA, vidB := strings.TrimSpace(a.VisitorID), strings.TrimSpace(b.VisitorID)
	if fpA != "" && fpA == fpB {
		return true
	}
	if vidA != "" && vidA == vidB {
		return true
	}
	if ipA != "" && fpA != "" && ipA == ipB && fpA == fpB {
		return true
	}
	if fpA != "" && uaA != "" && fpA == fpB && uaA == uaB {
		return true
	}
	if ipA != "" && fpA != "" && uaA != "" && ipA == ipB && fpA == fpB && uaA == uaB {
		return true
	}
	// GPS corroborates a device signal. Nearby cafe players stay separate accounts.
	if gpsClustered(a, b, gpsMeters) {
		if fpA != "" && fpA == fpB {
			return true
		}
		if vidA != "" && vidA == vidB {
			return true
		}
	}
	return false
}

func identityOverlapSocial(a, b CupIdentitySignal, gpsMeters int) bool {
	if identityOverlapPlay(a, b, gpsMeters) {
		return true
	}
	ipA, ipB := strings.TrimSpace(a.IPHint), strings.TrimSpace(b.IPHint)
	uaA, uaB := strings.TrimSpace(a.UserAgent), strings.TrimSpace(b.UserAgent)
	if ipA != "" && ipA == ipB {
		return true
	}
	if ipA != "" && uaA != "" && ipA == ipB && uaA == uaB {
		return true
	}
	if uaA != "" && uaA == uaB && ipA != "" && ipA == ipB {
		return true
	}
	return false
}

func emailsSimilar(a, b string) bool {
	a = strings.ToLower(strings.TrimSpace(a))
	b = strings.ToLower(strings.TrimSpace(b))
	if a == "" || b == "" {
		return false
	}
	if a == b {
		return true
	}
	local := func(v string) string {
		if i := strings.IndexByte(v, '@'); i > 0 {
			return v[:i]
		}
		return v
	}
	la, lb := local(a), local(b)
	if la == "" || lb == "" {
		return false
	}
	if la == lb {
		return true
	}
	trimNum := func(v string) string {
		return strings.TrimRight(v, "0123456789")
	}
	return trimNum(la) != "" && trimNum(la) == trimNum(lb)
}

func phonesSimilar(a, b string) bool {
	digits := func(v string) string {
		var bld strings.Builder
		for _, r := range v {
			if r >= '0' && r <= '9' {
				bld.WriteRune(r)
			}
		}
		return bld.String()
	}
	da, db := digits(a), digits(b)
	if da == "" || db == "" {
		return false
	}
	if da == db {
		return true
	}
	if len(da) >= 8 && len(db) >= 8 && da[len(da)-8:] == db[len(db)-8:] {
		return true
	}
	return false
}

func (s *CupCampaignStore) LinkedUserIDs(ctx context.Context, userID string, gpsMeters int) ([]string, error) {
	userID = strings.TrimSpace(userID)
	if userID == "" {
		return nil, nil
	}
	mine, err := s.IdentityOf(ctx, userID)
	if err != nil {
		return nil, err
	}
	mine.UserID = userID
	rows, err := s.db.Pool.Query(ctx, `
		SELECT user_id::text, COALESCE(fingerprint,''), COALESCE(visitor_id,''), COALESCE(user_agent,''), COALESCE(ip_hint,''), latitude, longitude
		FROM cup_identity_signals
		WHERE user_id <> $1::uuid
	`, userID)
	if err != nil {
		return []string{userID}, nil
	}
	defer rows.Close()
	out := []string{userID}
	seen := map[string]bool{userID: true}
	for rows.Next() {
		var rec CupIdentitySignal
		var lat, lng *float64
		if err := rows.Scan(&rec.UserID, &rec.Fingerprint, &rec.VisitorID, &rec.UserAgent, &rec.IPHint, &lat, &lng); err != nil {
			return out, err
		}
		rec.Latitude, rec.Longitude = lat, lng
		if identityOverlapPlay(mine, rec, gpsMeters) && !seen[rec.UserID] {
			seen[rec.UserID] = true
			out = append(out, rec.UserID)
		}
	}
	fpRows, err := s.db.Pool.Query(ctx, `
		SELECT user_id::text, COALESCE(fingerprint,''), COALESCE(user_agent,''), COALESCE(ip_hint,'')
		FROM device_fingerprints WHERE user_id <> $1::uuid
	`, userID)
	if err != nil {
		return out, nil
	}
	defer fpRows.Close()
	for fpRows.Next() {
		var rec CupIdentitySignal
		if err := fpRows.Scan(&rec.UserID, &rec.Fingerprint, &rec.UserAgent, &rec.IPHint); err != nil {
			return out, err
		}
		if identityOverlapPlay(mine, rec, gpsMeters) && !seen[rec.UserID] {
			seen[rec.UserID] = true
			out = append(out, rec.UserID)
		}
	}
	return out, nil
}
