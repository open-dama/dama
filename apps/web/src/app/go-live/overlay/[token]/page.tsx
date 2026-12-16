"use client";

/**
 * OBS Browser Source overlay: names + clocks only.
 * Transparent page background so OBS default CSS (rgba(0,0,0,0)) composites over camera.
 * Official OBS Browser Source docs: https://obsproject.com/kb/browser-source
 */

import { apiRestUrl } from "@/lib/env";
import type { GamePayload } from "@/types/game";
import type { GoLiveSnapshot } from "@/types/go-live";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

function formatClockMs(ms: number | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "--:--";
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function PlayerChip({
  name,
  clockMs,
  align,
  active,
}: {
  name: string;
  clockMs?: number;
  align: "left" | "right";
  active?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: align === "left" ? "row" : "row-reverse",
        alignItems: "center",
        gap: 12,
        minWidth: 280,
        maxWidth: 420,
        padding: "10px 16px",
        borderRadius: 4,
        background: "rgba(8, 10, 14, 0.78)",
        color: "#f4f4f5",
        boxShadow: "0 2px 12px rgba(0,0,0,0.35)",
      }}
    >
      <div style={{ minWidth: 0, flex: 1, textAlign: align }}>
        <div
          style={{
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: "0.02em",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {name || "-"}
        </div>
      </div>
      <div
        style={{
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
          fontSize: 22,
          fontWeight: 600,
          fontVariantNumeric: "tabular-nums",
          color: active ? "#f0d060" : "#e8e8ea",
          flexShrink: 0,
        }}
      >
        {formatClockMs(clockMs)}
      </div>
    </div>
  );
}

export default function GoLiveOverlayPage() {
  const params = useParams<{ token: string }>();
  const token = decodeURIComponent((params?.token || "").trim());
  const [snap, setSnap] = useState<GoLiveSnapshot | null>(null);
  const [err, setErr] = useState("");
  const [pollMs, setPollMs] = useState(1000);

  const load = useCallback(async () => {
    const base = apiRestUrl().replace(/\/$/, "");
    if (!base || !token) {
      setErr("unavailable");
      return;
    }
    try {
      const res = await fetch(`${base}/public/go-live/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as GoLiveSnapshot & { error?: string };
      if (!res.ok) {
        setErr((data.error || "").trim() || "unavailable");
        setSnap(null);
        return;
      }
      setErr("");
      setSnap(data);
      if (data.poll_interval_ms >= 250) setPollMs(data.poll_interval_ms);
    } catch {
      setErr("unavailable");
    }
  }, [token]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), pollMs);
    return () => window.clearInterval(id);
  }, [load, pollMs]);

  const game = snap?.game as GamePayload | undefined;
  const p1 = (snap?.player_a_username || "").trim() || "Player 1";
  const p2 = (snap?.player_b_username || "").trim() || "Player 2";
  const title = (snap?.event_title || "").trim();

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        margin: 0,
        padding: 0,
        background: "transparent",
        overflow: "hidden",
        position: "relative",
        fontFamily: '"IBM Plex Sans", system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
      }}
    >
      {err ? (
        <p style={{ color: "rgba(255,255,255,0.7)", padding: 24, textAlign: "center" }}>{err}</p>
      ) : (
        <>
          {title ? (
            <div
              style={{
                position: "absolute",
                top: 28,
                left: 0,
                right: 0,
                textAlign: "center",
                pointerEvents: "none",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  padding: "6px 14px",
                  borderRadius: 4,
                  background: "rgba(8,10,14,0.72)",
                  color: "#f4f4f5",
                  fontSize: 14,
                  fontWeight: 600,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                {title}
              </span>
            </div>
          ) : null}

          <div
            style={{
              position: "absolute",
              left: 40,
              right: 40,
              bottom: 48,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              gap: 24,
              pointerEvents: "none",
            }}
          >
            <PlayerChip
              name={p1}
              clockMs={game?.clock_p1_remaining_ms}
              align="left"
              active={game?.turn === 1 && !game?.paused}
            />
            <PlayerChip
              name={p2}
              clockMs={game?.clock_p2_remaining_ms}
              align="right"
              active={game?.turn === 2 && !game?.paused}
            />
          </div>

          {!snap?.has_live_match ? (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                pointerEvents: "none",
              }}
            >
              <span
                style={{
                  padding: "8px 14px",
                  borderRadius: 4,
                  background: "rgba(8,10,14,0.65)",
                  color: "rgba(255,255,255,0.75)",
                  fontSize: 14,
                }}
              >
                Waiting for a live match...
              </span>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
