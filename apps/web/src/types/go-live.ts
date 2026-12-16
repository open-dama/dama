import type { GamePayload } from "@/types/game";

export type GoLiveSession = {
  id: string;
  event_id: string;
  expires_at: string;
  active: boolean;
  created_at: string;
  game_id?: string;
  revoked_at?: string;
  board_url?: string;
  overlay_url?: string;
  chat_url?: string;
  vote_url?: string;
  ticker_url?: string;
  intermission_url?: string;
  director_url?: string;
  board_token?: string;
  overlay_token?: string;
  chat_token?: string;
  vote_token?: string;
  ticker_token?: string;
  intermission_token?: string;
  director_token?: string;
};

export type GoLiveSettingsSlice = {
  default_expiry_hours: number;
  max_expiry_hours: number;
  poll_interval_ms: number;
};

export type GoLiveStatusResponse = {
  enabled: boolean;
  verified_required: boolean;
  host_verified: boolean;
  settings?: GoLiveSettingsSlice;
  session: GoLiveSession | null;
};

export type GoLiveChatMessage = {
  id: string;
  username: string;
  body?: string;
  image_url?: string;
  created_at?: string;
};

export type GoLiveChatSlice = {
  game_id?: string;
  chat_enabled?: boolean;
  messages?: GoLiveChatMessage[];
  message_count?: number;
};

export type GoLiveVotePlayer = {
  player_id?: string;
  username?: string;
  count: number;
  percent: number;
};

export type GoLiveVoteSlice = {
  game_id?: string;
  total: number;
  players: GoLiveVotePlayer[];
};

export type GoLiveIntermissionSlice = {
  active?: boolean;
  title?: string;
  subtitle?: string;
  next_match_label?: string;
  waiting_blurb?: string;
};

export type GoLiveSnapshot = {
  kind: "board" | "overlay" | "chat" | "vote" | "ticker" | "intermission" | "director" | string;
  event_id: string;
  event_title: string;
  poll_interval_ms: number;
  expires_at: string;
  has_live_match: boolean;
  game_id?: string;
  player_a_username?: string;
  player_b_username?: string;
  game?: GamePayload;
  chat?: GoLiveChatSlice;
  votes?: GoLiveVoteSlice;
  ticker_text?: string;
  next_match_label?: string;
  intermission?: GoLiveIntermissionSlice;
  error?: string;
};
