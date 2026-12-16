"use client";

/**
 * OBS Browser Source: intermission / break / next round card.
 */

import { useGoLiveSnapshot } from "@/hooks/useGoLiveSnapshot";
import { useParams } from "next/navigation";

export default function GoLiveIntermissionPage() {
  const params = useParams<{ token: string }>();
  const token = decodeURIComponent((params?.token || "").trim());
  const { snap, err } = useGoLiveSnapshot(token);
  const inter = snap?.intermission;
  const title = (inter?.title || snap?.event_title || "").trim() || "Go Live";
  const next = (inter?.next_match_label || snap?.next_match_label || "").trim();
  const live = snap?.has_live_match === true;

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        margin: 0,
        padding: 32,
        background: "#0a0a0c",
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
      ) : (
        <div style={{ textAlign: "center", maxWidth: 720 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              opacity: 0.65,
              marginBottom: 12,
            }}
          >
            {live ? "Live now" : inter?.subtitle || "Intermission"}
          </div>
          <h1 style={{ fontSize: 36, fontWeight: 700, margin: "0 0 12px", lineHeight: 1.15 }}>
            {title}
          </h1>
          {live ? (
            <p style={{ fontSize: 18, opacity: 0.8, margin: 0 }}>
              {(snap?.player_a_username || "?").trim()} vs {(snap?.player_b_username || "?").trim()}
            </p>
          ) : (
            <>
              <p style={{ fontSize: 16, opacity: 0.7, margin: "0 0 8px" }}>
                {(inter?.waiting_blurb || "Break / next round").trim()}
              </p>
              {next ? (
                <p style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Next: {next}</p>
              ) : (
                <p style={{ fontSize: 16, opacity: 0.55, margin: 0 }}>
                  Waiting for the next match...
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
