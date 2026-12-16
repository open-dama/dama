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
  board_token?: string;
  overlay_token?: string;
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

export type GoLiveSnapshot = {
  kind: "board" | "overlay" | string;
  event_id: string;
  event_title: string;
  poll_interval_ms: number;
  expires_at: string;
  has_live_match: boolean;
  game_id?: string;
  player_a_username?: string;
  player_b_username?: string;
  game?: GamePayload;
  error?: string;
};
