package store

// standingHasEarnedResult is true when a seat has a played score.
func standingHasEarnedResult(row HostedStandingRow) bool {
	return row.Played > 0 || row.Wins > 0 || row.Losses > 0 || row.Points > 0
}

func standingsHaveEarnedResult(rows []HostedStandingRow) bool {
	for _, row := range rows {
		if standingHasEarnedResult(row) {
			return true
		}
	}
	return false
}

func sameClassicStandingRank(a, b HostedStandingRow) bool {
	return a.GroupIndex == b.GroupIndex && a.Points == b.Points && a.Wins == b.Wins
}

// assignCompetitionPlaces writes shared places for tied scores.
// Places stay empty until a seat has an earned result. A seat with no result stays blank.
func assignCompetitionPlaces(rows []HostedStandingRow) {
	if !standingsHaveEarnedResult(rows) {
		for i := range rows {
			rows[i].Placement = nil
		}
		return
	}
	placeInGroup := map[int]int{}
	seenInGroup := map[int]int{}
	prevEarned := map[int]HostedStandingRow{}
	havePrev := map[int]bool{}
	for i := range rows {
		if !standingHasEarnedResult(rows[i]) {
			rows[i].Placement = nil
			continue
		}
		g := rows[i].GroupIndex
		seenInGroup[g]++
		if !havePrev[g] || !sameClassicStandingRank(prevEarned[g], rows[i]) {
			placeInGroup[g] = seenInGroup[g]
		}
		p := placeInGroup[g]
		rows[i].Placement = &p
		prevEarned[g] = rows[i]
		havePrev[g] = true
	}
}

// groupCutoffTied reports whether the last advancing seat shares rank with the next seat.
// A user_id sort must not decide who advances.
func groupCutoffTied(rows []HostedStandingRow, advance int) bool {
	if advance < 1 || advance >= len(rows) {
		return false
	}
	return sameClassicStandingRank(rows[advance-1], rows[advance])
}

func sameArenaStandingRank(a, b ArenaStandingRow) bool {
	return a.Points == b.Points && a.BestStreak == b.BestStreak && a.Wins == b.Wins && a.Losses == b.Losses
}

func arenaStandingsHaveEarnedResult(rows []ArenaStandingRow) bool {
	for _, row := range rows {
		if row.Wins+row.Losses+row.Draws > 0 || row.Points > 0 {
			return true
		}
	}
	return false
}

// assignArenaCompetitionPlaces writes shared arena places.
// user_id order is display only and never creates a unique place.
// A seat with no arena result stays blank even after others have scored.
func assignArenaCompetitionPlaces(rows []ArenaStandingRow) {
	if !arenaStandingsHaveEarnedResult(rows) {
		for i := range rows {
			rows[i].Placement = nil
		}
		return
	}
	place := 0
	seen := 0
	var prev ArenaStandingRow
	havePrev := false
	for i := range rows {
		earned := rows[i].Wins+rows[i].Losses+rows[i].Draws > 0 || rows[i].Points > 0
		if !earned {
			rows[i].Placement = nil
			continue
		}
		seen++
		if !havePrev || !sameArenaStandingRank(prev, rows[i]) {
			place = seen
		}
		p := place
		rows[i].Placement = &p
		prev = rows[i]
		havePrev = true
	}
}

// uniquePlaceOneWinner returns the only seat in place 1.
// A shared or missing place 1 leaves the cup with no winner.
func uniquePlaceOneWinner(rows []HostedStandingRow) string {
	winner := ""
	n := 0
	for _, row := range rows {
		if row.Placement == nil || *row.Placement != 1 {
			continue
		}
		n++
		winner = row.UserID
	}
	if n != 1 {
		return ""
	}
	return winner
}

func placementSQLValue(place *int) any {
	if place == nil {
		return nil
	}
	return *place
}
