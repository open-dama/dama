"use client";

import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

export type MatchResultTone = "win" | "loss" | "draw";

type Props = {
  active: boolean;
  tone: MatchResultTone;
  title: string;
  message: string;
  ariaLabel: string;
  durationMs: number;
  /** Stop and resign use the finished card, with light-mode text contrast. */
  stopped?: boolean;
  onDone?: () => void;
  onShow?: () => void;
};

/** Full-board cinematic result: win celebration / loss / draw, then dismisses. */
export function MatchResultOverlay({
  active,
  tone,
  title,
  message,
  ariaLabel,
  durationMs,
  stopped = false,
  onDone,
  onShow,
}: Props) {
  // Paint the cover on the first active frame. Waiting for the effect left a blank
  // beat after Stop, and a later backdrop-filter frame sampled an empty plane.
  const [visible, setVisible] = useState(
    () => Boolean(active) && Number.isFinite(durationMs) && durationMs > 0,
  );
  const onDoneRef = useRef(onDone);
  const onShowRef = useRef(onShow);
  onDoneRef.current = onDone;
  onShowRef.current = onShow;

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    if (!Number.isFinite(durationMs) || durationMs <= 0) {
      setVisible(false);
      onDoneRef.current?.();
      return;
    }
    setVisible(true);
    onShowRef.current?.();
    const tDone = window.setTimeout(() => {
      setVisible(false);
      onDoneRef.current?.();
    }, durationMs);
    return () => window.clearTimeout(tDone);
  }, [active, durationMs]);

  if (!visible) return null;

  const win = tone === "win";
  const loss = tone === "loss";

  return (
    <output
      className={cn(
        // Same full-board cover as MatchIntroOverlay: /90 scrim + backdrop blur.
        // Parent board plane clips overflow so dismiss cannot paint a seam.
        "pointer-events-auto absolute inset-0 z-50 flex h-full min-h-full w-full min-w-full flex-col items-center justify-center overflow-hidden bg-[var(--dama-bg)]/90 backdrop-blur-md",
      )}
      aria-label={ariaLabel || message || title}
    >
      <span
        className="pointer-events-none absolute inset-0"
        style={{
          background: win
            ? "radial-gradient(ellipse 70% 55% at 50% 40%, color-mix(in srgb, var(--dama-brand) 45%, transparent), transparent 72%)"
            : loss
              ? "radial-gradient(ellipse 70% 55% at 50% 40%, rgba(80,16,24,0.55), transparent 72%)"
              : "radial-gradient(ellipse 70% 55% at 50% 40%, color-mix(in srgb, var(--dama-muted) 25%, transparent), transparent 72%)",
        }}
        aria-hidden
      />

      {win ? (
        <span
          className="pointer-events-none absolute h-40 w-40 animate-ping rounded-full bg-[var(--dama-brand)]/20"
          aria-hidden
        />
      ) : null}

      <div
        className={cn(
          "relative flex max-w-[90%] flex-col items-center gap-2 rounded-2xl border px-8 py-7 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-500",
          win &&
            "border-[var(--dama-brand)] bg-[var(--dama-panel)]/90 shadow-[0_0_40px_color-mix(in_srgb,var(--dama-brand)_40%,transparent)]",
          loss && "border-red-900/60 bg-zinc-950/90 shadow-[0_0_36px_rgba(80,0,0,0.45)]",
          tone === "draw" && !stopped && "border-[var(--dama-border)] bg-[var(--dama-panel)]/90",
          stopped && "border-[var(--dama-border)] bg-[var(--dama-card)]",
        )}
      >
        <p
          className={cn(
            "text-[10px] font-bold uppercase tracking-[0.3em]",
            win && "text-[var(--dama-brand)]",
            loss && "text-red-300/80",
            tone === "draw" && !stopped && "text-[var(--dama-muted)]",
            // Start card eyebrow is brand in light mode. Dark keeps the finished muted label.
            stopped && "text-[var(--dama-brand)] dark:text-[var(--dama-muted)]",
          )}
        >
          {title}
        </p>
        <p
          className={cn(
            "font-display font-black tracking-tight break-words",
            message.trim().length > 28 ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl",
            win &&
              "text-[var(--dama-text)] drop-shadow-[0_0_16px_color-mix(in_srgb,var(--dama-brand)_55%,transparent)]",
            loss && "text-red-100",
            tone === "draw" && !stopped && "text-[var(--dama-text)]",
            // Finished card message color, solid on the theme card so light mode stays readable.
            stopped && "text-[var(--dama-ink)]",
          )}
          style={
            stopped
              ? {
                  WebkitTextStroke: "0.4px var(--dama-card)",
                  paintOrder: "stroke fill",
                }
              : undefined
          }
        >
          {message}
        </p>
      </div>
    </output>
  );
}
