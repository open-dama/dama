"use client";

/**
 * OBS Browser Source: lower rail / ticker (transparent).
 */

import { useGoLiveSnapshot } from "@/hooks/useGoLiveSnapshot";
import { useParams } from "next/navigation";

export default function GoLiveTickerPage() {
  const params = useParams<{ token: string }>();
  const token = decodeURIComponent((params?.token || "").trim());
  const { snap, err } = useGoLiveSnapshot(token);
  const text = (snap?.ticker_text || snap?.event_title || "").trim();

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        margin: 0,
        padding: 0,
        background: "transparent",
        overflow: "hidden",
        fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
        display: "flex",
        alignItems: "flex-end",
      }}
    >
      {err ? (
        <p style={{ color: "rgba(255,255,255,0.7)", padding: 16 }}>{err}</p>
      ) : (
        <div
          style={{
            width: "100%",
            padding: "10px 20px",
            background: "rgba(8,10,14,0.82)",
            color: "#f4f4f5",
            fontSize: 16,
            fontWeight: 600,
            letterSpacing: "0.02em",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {text || "Digital Dama"}
        </div>
      )}
    </div>
  );
}
