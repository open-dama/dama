"use client";

/**
 * OBS Browser Source: active vote / poll graphic (transparent).
 */

import { useGoLiveSnapshot } from "@/hooks/useGoLiveSnapshot";
import { useParams } from "next/navigation";

export default function GoLiveVotePage() {
  const params = useParams<{ token: string }>();
  const token = decodeURIComponent((params?.token || "").trim());
  const { snap, err } = useGoLiveSnapshot(token);
  const votes = snap?.votes;
  const players = votes?.players || [];
  const total = votes?.total ?? 0;
  const p1 = (snap?.player_a_username || "").trim();
  const p2 = (snap?.player_b_username || "").trim();

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        margin: 0,
        padding: 24,
        background: "transparent",
        overflow: "hidden",
        fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
        color: "#f4f4f5",
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {err ? (
        <p style={{ opacity: 0.7 }}>{err}</p>
      ) : !snap?.has_live_match ? (
        <p style={{ opacity: 0.55, fontSize: 14 }}>Waiting for a live match...</p>
      ) : (
        <div
          style={{
            width: "100%",
            maxWidth: 560,
            padding: "16px 18px",
            borderRadius: 6,
            background: "rgba(8,10,14,0.78)",
            boxShadow: "0 2px 16px rgba(0,0,0,0.35)",
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              opacity: 0.75,
              marginBottom: 12,
            }}
          >
            Audience vote{total > 0 ? ` | ${total}` : ""}
          </div>
          {players.length === 0 ? (
            <p style={{ opacity: 0.6, fontSize: 14 }}>
              {p1 || p2 ? `${p1 || "?"} vs ${p2 || "?"}` : "No votes yet"}
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {players.map((p, idx) => {
                const name = (p.username || "").trim() || `Player ${idx + 1}`;
                const pct = Number.isFinite(p.percent) ? Math.max(0, Math.min(100, p.percent)) : 0;
                const rowKey = (p.player_id || "").trim() || name;
                return (
                  <div key={rowKey}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 12,
                        fontSize: 14,
                        fontWeight: 600,
                        marginBottom: 4,
                      }}
                    >
                      <span
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {name}
                      </span>
                      <span style={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                        {Math.round(pct)}%
                      </span>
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
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
