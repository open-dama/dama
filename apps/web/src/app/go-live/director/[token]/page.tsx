"use client";

/**
 * OBS Browser Source: optional Director composite (1920x1080 safe zones).
 * Built from the same modules as separate packs - not the full app shell.
 */

import DraughtsBoard2D from "@/components/game/DraughtsBoard2D";
import { useGoLiveSnapshot } from "@/hooks/useGoLiveSnapshot";
import type { BoardCell, GamePayload } from "@/types/game";
import { useParams } from "next/navigation";

function formatClockMs(ms: number | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "--:--";
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function GoLiveDirectorPage() {
  const params = useParams<{ token: string }>();
  const token = decodeURIComponent((params?.token || "").trim());
  const { snap, err } = useGoLiveSnapshot(token);
  const game = snap?.game as GamePayload | undefined;
  const board = (game?.board || []) as BoardCell[][];
  const p1 = (snap?.player_a_username || "").trim() || "Player 1";
  const p2 = (snap?.player_b_username || "").trim() || "Player 2";
  const messages = snap?.chat?.messages || [];
  const players = snap?.votes?.players || [];
  const ticker = (snap?.ticker_text || snap?.event_title || "").trim();

  return (
    <div
      style={{
        width: 1920,
        height: 1080,
        margin: 0,
        padding: 0,
        background: "#0a0a0c",
        overflow: "hidden",
        position: "relative",
        fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
        color: "#f4f4f5",
      }}
    >
      {err ? (
        <p style={{ padding: 40, opacity: 0.7 }}>{err}</p>
      ) : (
        <>
          {/* Board zone (center-left) */}
          <div
            style={{
              position: "absolute",
              left: 80,
              top: 80,
              width: 920,
              height: 820,
              display: "flex",
              flexDirection: "column",
              background: "#101014",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "10px 14px",
                background: "rgba(20,20,24,0.95)",
                fontWeight: 600,
              }}
            >
              <span>{p2}</span>
              <span style={{ fontVariantNumeric: "tabular-nums" }}>
                {formatClockMs(game?.clock_p2_remaining_ms)}
              </span>
            </div>
            <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
              {snap?.has_live_match && game && board.length > 0 ? (
                <DraughtsBoard2D
                  board={board}
                  legalMoves={[]}
                  selected={null}
                  onSelectSquare={() => {}}
                  interactive={false}
                  mustContinue={null}
                  flipBoard={false}
                  moveHistory={game.move_history || []}
                  yourPlayer={1}
                  replayMode
                />
              ) : (
                <div
                  style={{
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: 0.6,
                  }}
                >
                  Waiting for a live match...
                </div>
              )}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "10px 14px",
                background: "rgba(20,20,24,0.95)",
                fontWeight: 600,
              }}
            >
              <span>{p1}</span>
              <span style={{ fontVariantNumeric: "tabular-nums" }}>
                {formatClockMs(game?.clock_p1_remaining_ms)}
              </span>
            </div>
          </div>

          {/* Vote zone (top-right) */}
          <div
            style={{
              position: "absolute",
              right: 80,
              top: 80,
              width: 760,
              padding: 16,
              borderRadius: 6,
              background: "rgba(16,16,20,0.92)",
            }}
          >
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                opacity: 0.7,
                marginBottom: 10,
              }}
            >
              Audience vote
            </div>
            {players.length === 0 ? (
              <p style={{ opacity: 0.55, margin: 0 }}>No votes yet</p>
            ) : (
              players.map((p, idx) => {
                const name = (p.username || "").trim() || `Player ${idx + 1}`;
                const pct = Number.isFinite(p.percent) ? Math.max(0, Math.min(100, p.percent)) : 0;
                const rowKey = (p.player_id || "").trim() || name;
                return (
                  <div key={rowKey} style={{ marginBottom: 10 }}>
                    <div
                      style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}
                    >
                      <span>{name}</span>
                      <span style={{ fontVariantNumeric: "tabular-nums" }}>{Math.round(pct)}%</span>
                    </div>
                    <div
                      style={{
                        height: 8,
                        borderRadius: 4,
                        background: "rgba(255,255,255,0.12)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: "100%",
                          background: idx % 2 === 0 ? "#f0d060" : "#7eb6ff",
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Chat zone (bottom-right) */}
          <div
            style={{
              position: "absolute",
              right: 80,
              top: 360,
              width: 760,
              height: 480,
              padding: 16,
              borderRadius: 6,
              background: "rgba(16,16,20,0.92)",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              justifyContent: "flex-end",
            }}
          >
            {messages.slice(-10).map((m) => (
              <div key={m.id} style={{ fontSize: 14, lineHeight: 1.35 }}>
                <strong>{m.username || "Player"}</strong>
                <span style={{ opacity: 0.85 }}>
                  {" "}
                  {(m.body || "").trim() || (m.image_url ? "[image]" : "")}
                </span>
              </div>
            ))}
            {messages.length === 0 ? (
              <p style={{ opacity: 0.5, margin: 0 }}>Chat will appear here</p>
            ) : null}
          </div>

          {/* Ticker rail */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 56,
              padding: "0 24px",
              display: "flex",
              alignItems: "center",
              background: "rgba(8,10,14,0.92)",
              fontSize: 18,
              fontWeight: 600,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {ticker || "Digital Dama"}
          </div>
        </>
      )}
    </div>
  );
}
