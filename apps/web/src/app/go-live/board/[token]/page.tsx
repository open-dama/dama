"use client";

import DraughtsBoard2D from "@/components/game/DraughtsBoard2D";
import { apiRestUrl } from "@/lib/env";
import type { BoardCell, GamePayload } from "@/types/game";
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

function SeatBar({
  name,
  clockMs,
  active,
}: {
  name: string;
  clockMs?: number;
  active?: boolean;
}) {
  return (
    <div
      className="flex items-center justify-between gap-3 px-3 py-2"
      style={{
        background: active ? "rgba(20,20,24,0.92)" : "rgba(12,12,16,0.85)",
        color: "#f5f5f5",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      <span className="truncate text-sm font-semibold tracking-wide">{name || "-"}</span>
      <span
        className="shrink-0 font-mono text-sm tabular-nums"
        style={{ color: active ? "#f5d76e" : "#c8c8c8" }}
      >
        {formatClockMs(clockMs)}
      </span>
    </div>
  );
}

export default function GoLiveBoardPage() {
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
  const board = (game?.board || []) as BoardCell[][];
  const p1 = (snap?.player_a_username || "").trim() || "Player 1";
  const p2 = (snap?.player_b_username || "").trim() || "Player 2";

  return (
    <div
      className="flex min-h-screen w-full flex-col"
      style={{ background: "#0a0a0c", margin: 0, overflow: "hidden" }}
    >
      {err ? (
        <p className="p-6 text-center text-sm text-white/70">{err}</p>
      ) : !snap?.has_live_match || !game || board.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-white/80">
          <p className="text-lg font-semibold">{(snap?.event_title || "").trim() || "Go Live"}</p>
          <p className="text-sm text-white/50">Waiting for a live match...</p>
        </div>
      ) : (
        <>
          <SeatBar
            name={p2}
            clockMs={game.clock_p2_remaining_ms}
            active={game.turn === 2 && !game.paused}
          />
          <div className="relative min-h-0 flex-1">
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
          </div>
          <SeatBar
            name={p1}
            clockMs={game.clock_p1_remaining_ms}
            active={game.turn === 1 && !game.paused}
          />
        </>
      )}
    </div>
  );
}
