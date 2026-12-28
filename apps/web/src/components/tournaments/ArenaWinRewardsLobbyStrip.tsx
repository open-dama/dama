"use client";

import { authHeaders, restClient } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";

const REQUIRED_CHROME_KEYS = [
  "lobby_title",
  "account_gate_label",
  "cup_gate_label",
  "wins_progress_fmt",
  "wins_left_fmt",
  "rate_fmt",
  "eligible_wins_label",
  "pending_cup_label",
  "pending_settle_label",
  "settled_label",
  "status_locked",
  "status_cup_gate",
  "status_cleared",
  "status_pending_settle",
  "status_settled",
  "status_no_reward",
  "status_off",
  "program_off",
  "empty_state",
] as const;

function rewardChromeReady(chrome: Record<string, string | undefined> | undefined): boolean {
  if (!chrome) return false;
  return REQUIRED_CHROME_KEYS.every((key) => (chrome[key] || "").trim() !== "");
}

export function ArenaWinRewardsLobbyStrip({
  token,
  entityId,
  entityKind,
}: {
  token?: string | null;
  entityId?: string | null;
  entityKind: "tournament" | "event";
}) {
  const query = useQuery({
    queryKey: ["arena-win-rewards-lobby", token ?? "", entityKind, entityId ?? ""],
    enabled: Boolean(token) && Boolean((entityId || "").trim()),
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 8000,
    queryFn: async () => {
      const { data } = await restClient.get<{
        chrome: Record<string, string | undefined>;
        summary: {
          enabled?: boolean;
          cup_entity_id?: string;
          cup_wins?: number;
          cup_gate_wins?: number;
          cup_wins_left?: number;
          pending_cup_amount?: number;
          pending_settle_amount?: number;
          settled_amount?: number;
          cup_finished?: boolean;
          currency?: string;
          rate?: number;
          account_wins?: number;
          account_unlock_wins?: number;
          account_unlocked?: boolean;
          eligible_wins?: number;
          max_paid_wins?: number;
          max_paid_wins_unlimited?: boolean;
          max_reward?: string;
          max_reward_unlimited?: boolean;
          same_opponent_limit?: number;
          same_opponent_unlimited?: boolean;
          min_moves?: number;
          min_moves_unlimited?: boolean;
          status?: string;
        };
      }>("/me/arena-win-rewards", {
        headers: authHeaders(token),
        params: { entity_kind: entityKind, entity_id: entityId },
      });
      return data;
    },
  });
  const chrome = query.data?.chrome;
  const summary = query.data?.summary;
  if (!summary || !chrome || !rewardChromeReady(chrome)) return null;
  if ((summary.cup_entity_id || "") !== (entityId || "").trim()) return null;
  const fill = (template: string | undefined, pairs: Record<string, string>) => {
    let out = (template || "").trim();
    for (const [k, v] of Object.entries(pairs)) out = out.replaceAll(`{${k}}`, v);
    return out.trim();
  };
  const cur = (summary.currency || "").trim();
  const status = (summary.status || "").trim();
  const statusText =
    status === "locked"
      ? (chrome.status_locked || "").trim()
      : status === "cup_gate"
        ? (chrome.status_cup_gate || "").trim()
        : status === "cleared"
          ? (chrome.status_cleared || "").trim()
          : status === "pending_settle"
            ? (chrome.status_pending_settle || "").trim()
            : status === "settled"
              ? (chrome.status_settled || "").trim()
              : status === "no_reward"
                ? (chrome.status_no_reward || "").trim()
                : status === "empty"
                  ? (chrome.empty_state || "").trim()
                  : status === "off"
                    ? (chrome.status_off || chrome.program_off || "").trim()
                    : "";
  const limitsReady =
    (chrome.limits_title || "").trim() &&
    (chrome.unlimited_label || "").trim() &&
    (chrome.same_opponent_fmt || "").trim() &&
    (chrome.min_moves_fmt || "").trim() &&
    typeof summary.same_opponent_limit === "number" &&
    typeof summary.same_opponent_unlimited === "boolean" &&
    typeof summary.min_moves === "number" &&
    typeof summary.min_moves_unlimited === "boolean";
  const maxLimitsReady =
    Boolean(limitsReady) &&
    typeof summary.max_paid_wins === "number" &&
    typeof summary.max_paid_wins_unlimited === "boolean" &&
    Boolean((chrome.max_paid_wins_fmt || "").trim()) &&
    Boolean((chrome.max_reward_fmt || "").trim());
  return (
    <div className="space-y-2 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] p-3">
      <div className="h-1 rounded-full bg-[image:var(--dama-brand-gradient)]" />
      <p className="text-sm font-medium text-[var(--dama-text)]">
        {(chrome.lobby_title || "").trim()}
      </p>
      {statusText ? <p className="text-xs text-[var(--dama-muted)]">{statusText}</p> : null}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-xs text-[var(--dama-muted)]">
            {(chrome.account_gate_label || "").trim()}
          </p>
          <p className="text-sm text-[var(--dama-muted)]">
            {fill(chrome.wins_progress_fmt, {
              done: String(summary.account_wins ?? 0),
              need: String(summary.account_unlock_wins ?? 0),
            })}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-[var(--dama-muted)]">{(chrome.cup_gate_label || "").trim()}</p>
          <p className="text-sm text-[var(--dama-muted)]">
            {fill(chrome.wins_progress_fmt, {
              done: String(summary.cup_wins ?? 0),
              need: String(summary.cup_gate_wins ?? 0),
            })}
          </p>
        </div>
        {!summary.account_unlocked ? (
          <p className="min-w-0 text-xs text-[var(--dama-muted)]">
            {fill(chrome.wins_left_fmt, {
              left: String(
                Math.max(0, (summary.account_unlock_wins ?? 0) - (summary.account_wins ?? 0)),
              ),
            })}
          </p>
        ) : (summary.cup_wins_left ?? 0) > 0 ? (
          <p className="min-w-0 text-xs text-[var(--dama-muted)]">
            {fill(chrome.wins_left_fmt, { left: String(summary.cup_wins_left ?? 0) })}
          </p>
        ) : null}
        <p className="min-w-0 text-xs text-[var(--dama-muted)]">
          {fill(chrome.rate_fmt, { rate: Number(summary.rate ?? 0).toFixed(2), currency: cur })}
        </p>
        <p className="min-w-0 text-xs text-[var(--dama-muted)]">
          {(chrome.eligible_wins_label || "").trim()} {summary.eligible_wins ?? 0}
        </p>
        <p className="min-w-0 text-xs text-[var(--dama-muted)]">
          {(chrome.pending_cup_label || "").trim()}{" "}
          {Number(summary.pending_cup_amount ?? 0).toFixed(2)} {cur}
        </p>
        {limitsReady ? (
          <>
            <p className="col-span-2 text-xs text-[var(--dama-muted)]">
              {(chrome.limits_title || "").trim()}
            </p>
            {maxLimitsReady ? (
              <>
                <p className="min-w-0 text-xs text-[var(--dama-muted)]">
                  {fill(chrome.max_paid_wins_fmt, {
                    value: summary.max_paid_wins_unlimited
                      ? (chrome.unlimited_label || "").trim()
                      : String(summary.max_paid_wins ?? 0),
                  })}
                </p>
                <p className="min-w-0 text-xs text-[var(--dama-muted)]">
                  {fill(chrome.max_reward_fmt, {
                    value: summary.max_reward_unlimited
                      ? (chrome.unlimited_label || "").trim()
                      : (summary.max_reward || "").trim() || "0.00",
                    currency: cur,
                  })}
                </p>
              </>
            ) : null}
            <p className="min-w-0 text-xs text-[var(--dama-muted)]">
              {fill(chrome.same_opponent_fmt, {
                value: summary.same_opponent_unlimited
                  ? (chrome.unlimited_label || "").trim()
                  : String(summary.same_opponent_limit ?? 0),
              })}
            </p>
            <p className="min-w-0 text-xs text-[var(--dama-muted)]">
              {fill(chrome.min_moves_fmt, {
                value: summary.min_moves_unlimited
                  ? (chrome.unlimited_label || "").trim()
                  : String(summary.min_moves ?? 0),
              })}
            </p>
          </>
        ) : null}
        {summary.cup_finished ? (
          <>
            <p className="min-w-0 text-xs text-[var(--dama-muted)]">
              {(chrome.pending_settle_label || "").trim()}{" "}
              {Number(summary.pending_settle_amount ?? 0).toFixed(2)} {cur}
            </p>
            <p className="min-w-0 text-xs text-[var(--dama-muted)]">
              {(chrome.settled_label || "").trim()} {Number(summary.settled_amount ?? 0).toFixed(2)}{" "}
              {cur}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
