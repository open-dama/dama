"use client";

/**
 * OBS Browser Source: live chat strip (transparent).
 * Not the full app shell - messages only for the pinned / live match.
 */

import { useGoLiveSnapshot } from "@/hooks/useGoLiveSnapshot";
import { useParams } from "next/navigation";

export default function GoLiveChatPage() {
  const params = useParams<{ token: string }>();
  const token = decodeURIComponent((params?.token || "").trim());
  const { snap, err } = useGoLiveSnapshot(token);
  const messages = snap?.chat?.messages || [];
  const enabled = snap?.chat?.chat_enabled !== false;

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        margin: 0,
        padding: 16,
        background: "transparent",
        overflow: "hidden",
        fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
        color: "#f4f4f5",
        boxSizing: "border-box",
      }}
    >
      {err ? (
        <p style={{ opacity: 0.7, textAlign: "center" }}>{err}</p>
      ) : !snap?.has_live_match ? (
        <p style={{ opacity: 0.55, textAlign: "center", fontSize: 14 }}>
          Waiting for a live match...
        </p>
      ) : !enabled ? (
        <p style={{ opacity: 0.55, textAlign: "center", fontSize: 14 }}>
          Chat is off for this match
        </p>
      ) : messages.length === 0 ? (
        <p style={{ opacity: 0.45, textAlign: "center", fontSize: 14 }}>No chat yet</p>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            justifyContent: "flex-end",
            minHeight: "calc(100vh - 32px)",
          }}
        >
          {messages.slice(-16).map((m) => (
            <div
              key={m.id}
              style={{
                padding: "8px 10px",
                borderRadius: 4,
                background: "rgba(8,10,14,0.72)",
                maxWidth: "100%",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.9 }}>
                {m.username || "Player"}
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.35, marginTop: 2 }}>
                {(m.body || "").trim() || (m.image_url ? "[image]" : "")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
