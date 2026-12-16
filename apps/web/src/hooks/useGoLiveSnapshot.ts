"use client";

import { apiRestUrl } from "@/lib/env";
import type { GoLiveSnapshot } from "@/types/go-live";
import { useCallback, useEffect, useState } from "react";

export function useGoLiveSnapshot(token: string) {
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

  return { snap, err };
}
