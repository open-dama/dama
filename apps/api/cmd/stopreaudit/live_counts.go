package main

import (
	"bufio"
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

func loadLiveURL() string {
	if v := strings.TrimSpace(os.Getenv("DAMA_DATABASE_URL")); v != "" && !strings.Contains(v, "pgbouncer") && !strings.Contains(v, "localhost") && !strings.Contains(v, "127.0.0.1") {
		return v
	}
	for _, candidate := range envCandidates() {
		if url := readDatabaseURL(candidate); url != "" {
			return url
		}
	}
	return ""
}

func envCandidates() []string {
	out := make([]string, 0, 4)
	if cwd, err := os.Getwd(); err == nil {
		out = append(out, filepath.Join(cwd, ".env"))
		out = append(out, filepath.Join(cwd, "..", ".env"))
		out = append(out, filepath.Join(cwd, "..", "..", ".env"))
		out = append(out, filepath.Join(cwd, "..", "..", "..", ".env"))
	}
	return out
}

func readDatabaseURL(path string) string {
	f, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if strings.HasPrefix(line, "DAMA_DATABASE_URL=") {
			url := strings.TrimSpace(strings.TrimPrefix(line, "DAMA_DATABASE_URL="))
			url = strings.Trim(url, `"'`)
			if url == "" || strings.Contains(url, "pgbouncer") || strings.Contains(url, "localhost") || strings.Contains(url, "127.0.0.1") {
				return ""
			}
			return url
		}
	}
	return ""
}

func main() {
	url := loadLiveURL()
	if url == "" {
		fmt.Println("live_url_missing")
		os.Exit(1)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	conn, err := pgx.Connect(ctx, url)
	if err != nil {
		fmt.Println("live_connect_failed")
		os.Exit(1)
	}
	defer conn.Close(ctx)
	queries := []struct {
		name string
		sql  string
	}{
		{"history_stop_with_winner", `SELECT COUNT(*) FROM match_history WHERE COALESCE(end_reason,'') IN ('abort','resign') AND winner_id IS NOT NULL`},
		{"history_stop_draw", `SELECT COUNT(*) FROM match_history WHERE COALESCE(end_reason,'') IN ('abort','resign') AND is_draw = true`},
		{"tour_pair_stop_winner", `SELECT COUNT(*) FROM tournament_bracket_matches m JOIN match_history mh ON mh.game_id = m.game_id WHERE COALESCE(mh.end_reason,'') IN ('abort','resign') AND m.winner_id IS NOT NULL`},
		{"event_pair_stop_winner", `SELECT COUNT(*) FROM hosted_event_bracket_matches m JOIN match_history mh ON mh.game_id = m.game_id WHERE COALESCE(mh.end_reason,'') IN ('abort','resign') AND m.winner_id IS NOT NULL`},
		{"board_ends_stop_winner", `SELECT COUNT(*) FROM arena_win_reward_board_ends WHERE COALESCE(end_reason,'') IN ('abort','resign') AND NULLIF(trim(winner_id),'') IS NOT NULL`},
		{"unfinished_tour_place", `SELECT COUNT(*) FROM tournament_entries e JOIN tournaments t ON t.id = e.tournament_id WHERE t.finished_at IS NULL AND e.placement IS NOT NULL`},
		{"unfinished_event_place", `SELECT COUNT(*) FROM hosted_event_entries e JOIN hosted_events ev ON ev.id = e.event_id WHERE ev.finished_at IS NULL AND e.placement IS NOT NULL`},
		{"chrome_unplayed", `SELECT CASE WHEN trim(COALESCE(value->>'stop_game_confirm_unplayed_description','')) <> '' THEN 1 ELSE 0 END FROM platform_settings WHERE key='play_chrome'`},
		{"chrome_resign", `SELECT CASE WHEN trim(COALESCE(value->>'match_resigned_message','')) <> '' AND trim(COALESCE(value->>'match_opponent_resigned_message','')) <> '' AND trim(COALESCE(value->>'match_resign_status_message','')) <> '' THEN 1 ELSE 0 END FROM platform_settings WHERE key='play_chrome'`},
		{"played_confirm_says_opponent_wins", `SELECT CASE WHEN COALESCE(value->>'stop_game_confirm_description','') ILIKE '%opponent wins%' THEN 1 ELSE 0 END FROM platform_settings WHERE key='play_chrome'`},
		{"hosted_winner_missing_history", `SELECT COUNT(*) FROM hosted_event_bracket_matches m WHERE m.winner_id IS NOT NULL AND m.game_id IS NOT NULL AND COALESCE(m.is_bye,false)=false AND NOT EXISTS (SELECT 1 FROM match_history mh WHERE mh.game_id=m.game_id)`},
		{"tour_winner_missing_history", `SELECT COUNT(*) FROM tournament_bracket_matches m WHERE m.winner_id IS NOT NULL AND m.game_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM match_history mh WHERE mh.game_id=m.game_id)`},
	}
	for _, q := range queries {
		var n int64
		if err := conn.QueryRow(ctx, q.sql).Scan(&n); err != nil {
			fmt.Printf("%s=query_failed\n", q.name)
			continue
		}
		fmt.Printf("%s=%d\n", q.name, n)
	}
	var confirm string
	if err := conn.QueryRow(ctx, `SELECT COALESCE(value->>'stop_game_confirm_description','') FROM platform_settings WHERE key='play_chrome'`).Scan(&confirm); err == nil {
		fmt.Printf("played_confirm_len=%d\n", len(confirm))
		if strings.Contains(strings.ToLower(confirm), "not a played win") {
			fmt.Println("played_confirm_says_not_played_win=1")
		} else {
			fmt.Println("played_confirm_says_not_played_win=0")
		}
	}
}
