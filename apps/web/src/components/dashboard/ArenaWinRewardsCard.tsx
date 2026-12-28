"use client";

import { Button } from "@/components/ui/button";
import { authHeaders, restClient } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

type RewardChrome = Record<string, string | undefined>;

type RewardSummary = {
  enabled?: boolean;
  account_wins?: number;
  account_unlock_wins?: number;
  account_unlocked?: boolean;
  account_wins_left?: number;
  cup_title?: string;
  cup_wins?: number;
  cup_gate_wins?: number;
  cup_wins_left?: number;
  cup_gate_cleared?: boolean;
  cup_finished?: boolean;
  cup_entity_kind?: string;
  cup_entity_id?: string;
  eligible_wins?: number;
  rate?: number;
  currency?: string;
  pending_cup_amount?: number;
  pending_settle_amount?: number;
  settled_amount?: number;
  threshold?: number;
  status?: string;
  max_paid_wins?: number;
  max_paid_wins_unlimited?: boolean;
  max_reward?: string;
  max_reward_unlimited?: boolean;
  same_opponent_limit?: number;
  same_opponent_unlimited?: boolean;
  min_moves?: number;
  min_moves_unlimited?: boolean;
};

function limitText(chrome: RewardChrome, unlimited: boolean | undefined, value: string): string {
  if (unlimited) return (chrome.unlimited_label || "").trim();
  return value;
}

const REQUIRED_CHROME_KEYS = [
  "card_title",
  "card_blurb",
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
  "wallet_label",
  "threshold_label",
  "threshold_left_fmt",
  "withdrawal_ready",
  "action_join_arena",
  "action_continue_arena",
  "action_open_wallet",
  "join_href",
  "wallet_href",
  "continue_official_href_fmt",
  "continue_community_href_fmt",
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

export function rewardChromeReady(chrome: RewardChrome | undefined): boolean {
  if (!chrome) return false;
  return REQUIRED_CHROME_KEYS.every((key) => (chrome[key] || "").trim() !== "");
}

function fmt(template: string | undefined, pairs: Record<string, string>): string {
  let out = (template || "").trim();
  for (const [k, v] of Object.entries(pairs)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out.trim();
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[var(--dama-border)]">
      <div
        className="h-full rounded-full bg-[image:var(--dama-brand-gradient)]"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function ArenaWinRewardsCard({
  token,
  currency,
  walletBalance,
}: {
  token: string | null | undefined;
  currency: string;
  walletBalance: number | null;
}) {
  const query = useQuery({
    queryKey: ["arena-win-rewards-me", token ?? "", currency],
    enabled: Boolean(token),
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 8000,
    queryFn: async () => {
      const { data } = await restClient.get<{
        chrome: RewardChrome;
        summary: RewardSummary;
        wallet_balance: number;
      }>("/me/arena-win-rewards", {
        headers: authHeaders(token),
        params: { currency },
      });
      return data;
    },
  });

  const chrome = query.data?.chrome;
  const summary = query.data?.summary;
  if (!token || query.isLoading || !chrome || !rewardChromeReady(chrome) || !summary) return null;

  const programOn = summary.enabled === true;
  const cur = (summary.currency || currency || "").trim();
  const balance = walletBalance ?? query.data?.wallet_balance ?? 0;
  const threshold = summary.threshold ?? 0;
  const leftMoney = Math.max(0, threshold - balance);
  const liveCup = Boolean((summary.cup_entity_id || "").trim()) && summary.cup_finished !== true;
  const liveCupId = (summary.cup_entity_id || "").trim();
  const liveCupKind = (summary.cup_entity_kind || "").trim();
  const continueFmt =
    liveCupKind === "event"
      ? (chrome.continue_community_href_fmt || "").trim()
      : (chrome.continue_official_href_fmt || "").trim();
  const continueHref =
    liveCup && liveCupId && continueFmt
      ? continueFmt.replaceAll("{id}", encodeURIComponent(liveCupId))
      : "";
  const action = liveCup
    ? { href: continueHref, label: chrome.action_continue_arena }
    : programOn && threshold > 0 && balance >= threshold
      ? { href: chrome.wallet_href, label: chrome.action_open_wallet }
      : { href: chrome.join_href, label: chrome.action_join_arena };

  return (
    <section className="overflow-hidden rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] shadow-[var(--dama-card-shadow)]">
      <div className="h-1.5 bg-[image:var(--dama-brand-gradient)]" />
      <div className="space-y-4 p-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            {(chrome.card_title || "").trim()}
          </h2>
          <p className="mt-1 text-sm text-[var(--dama-muted)]">
            {(chrome.card_blurb || "").trim()}
          </p>
        </div>
        {summary.status === "off" ? (
          <p className="text-sm text-[var(--dama-muted)]">
            {(chrome.status_off || chrome.program_off || "").trim()}
          </p>
        ) : null}
        {summary.status === "empty" ? (
          <p className="text-sm text-[var(--dama-muted)]">{(chrome.empty_state || "").trim()}</p>
        ) : null}
        {summary.status === "locked" ? (
          <p className="text-sm text-[var(--dama-muted)]">{(chrome.status_locked || "").trim()}</p>
        ) : null}
        {summary.status === "cup_gate" ? (
          <p className="text-sm text-[var(--dama-muted)]">
            {(chrome.status_cup_gate || "").trim()}
          </p>
        ) : null}
        {summary.status === "cleared" ? (
          <p className="text-sm text-[var(--dama-muted)]">{(chrome.status_cleared || "").trim()}</p>
        ) : null}
        {summary.status === "pending_settle" ? (
          <p className="text-sm text-[var(--dama-muted)]">
            {(chrome.status_pending_settle || "").trim()}
          </p>
        ) : null}
        {summary.status === "settled" ? (
          <p className="text-sm text-[var(--dama-muted)]">{(chrome.status_settled || "").trim()}</p>
        ) : null}
        {summary.status === "no_reward" ? (
          <p className="text-sm text-[var(--dama-muted)]">
            {(chrome.status_no_reward || "").trim()}
          </p>
        ) : null}
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--dama-muted)]">
            {(chrome.account_gate_label || "").trim()}
          </p>
          <p className="text-sm text-[var(--dama-text)]">
            {fmt(chrome.wins_progress_fmt, {
              done: String(summary.account_wins ?? 0),
              need: String(summary.account_unlock_wins ?? 0),
            })}
          </p>
          <ProgressBar value={summary.account_wins ?? 0} max={summary.account_unlock_wins ?? 0} />
          {!summary.account_unlocked ? (
            <p className="text-xs text-[var(--dama-muted)]">
              {fmt(chrome.wins_left_fmt, { left: String(summary.account_wins_left ?? 0) })}
            </p>
          ) : null}
        </div>
        {summary.cup_entity_id ? (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--dama-muted)]">
              {(chrome.cup_gate_label || "").trim()}
            </p>
            <p className="text-sm text-[var(--dama-text)]">{(summary.cup_title || "").trim()}</p>
            <p className="text-sm text-[var(--dama-text)]">
              {fmt(chrome.wins_progress_fmt, {
                done: String(summary.cup_wins ?? 0),
                need: String(summary.cup_gate_wins ?? 0),
              })}
            </p>
            <ProgressBar value={summary.cup_wins ?? 0} max={summary.cup_gate_wins ?? 0} />
            {!summary.cup_gate_cleared ? (
              <p className="text-xs text-[var(--dama-muted)]">
                {fmt(chrome.wins_left_fmt, { left: String(summary.cup_wins_left ?? 0) })}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="grid gap-2 sm:grid-cols-2">
          <p className="text-sm text-[var(--dama-text)]">
            {fmt(chrome.rate_fmt, { rate: Number(summary.rate ?? 0).toFixed(2), currency: cur })}
          </p>
          <p className="text-sm text-[var(--dama-text)]">
            {(chrome.eligible_wins_label || "").trim()} {summary.eligible_wins ?? 0}
          </p>
          {(chrome.limits_title || "").trim() &&
          (chrome.unlimited_label || "").trim() &&
          (chrome.same_opponent_fmt || "").trim() &&
          (chrome.min_moves_fmt || "").trim() &&
          typeof summary.same_opponent_limit === "number" &&
          typeof summary.same_opponent_unlimited === "boolean" &&
          typeof summary.min_moves === "number" &&
          typeof summary.min_moves_unlimited === "boolean" ? (
            <div className="space-y-1 sm:col-span-2">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--dama-muted)]">
                {(chrome.limits_title || "").trim()}
              </p>
              {typeof summary.max_paid_wins === "number" &&
              typeof summary.max_paid_wins_unlimited === "boolean" &&
              (chrome.max_paid_wins_fmt || "").trim() &&
              (chrome.max_reward_fmt || "").trim() ? (
                <>
                  <p className="text-xs text-[var(--dama-muted)]">
                    {fmt(chrome.max_paid_wins_fmt, {
                      value: limitText(
                        chrome,
                        summary.max_paid_wins_unlimited,
                        String(summary.max_paid_wins ?? 0),
                      ),
                    })}
                  </p>
                  <p className="text-xs text-[var(--dama-muted)]">
                    {fmt(chrome.max_reward_fmt, {
                      value: limitText(
                        chrome,
                        summary.max_reward_unlimited,
                        (summary.max_reward || "").trim() || "0.00",
                      ),
                      currency: cur,
                    })}
                  </p>
                </>
              ) : null}
              <p className="text-xs text-[var(--dama-muted)]">
                {fmt(chrome.same_opponent_fmt, {
                  value: limitText(
                    chrome,
                    summary.same_opponent_unlimited,
                    String(summary.same_opponent_limit ?? 0),
                  ),
                })}
              </p>
              <p className="text-xs text-[var(--dama-muted)]">
                {fmt(chrome.min_moves_fmt, {
                  value: limitText(
                    chrome,
                    summary.min_moves_unlimited,
                    String(summary.min_moves ?? 0),
                  ),
                })}
              </p>
            </div>
          ) : null}
          <p className="text-sm text-[var(--dama-muted)]">
            {(chrome.pending_cup_label || "").trim()}{" "}
            {Number(summary.pending_cup_amount ?? 0).toFixed(2)} {cur}
          </p>
          <p className="text-sm text-[var(--dama-muted)]">
            {(chrome.pending_settle_label || "").trim()}{" "}
            {Number(summary.pending_settle_amount ?? 0).toFixed(2)} {cur}
          </p>
          <p className="text-sm text-[var(--dama-muted)]">
            {(chrome.settled_label || "").trim()} {Number(summary.settled_amount ?? 0).toFixed(2)}{" "}
            {cur}
          </p>
        </div>
        <div className="space-y-2">
          <p className="text-sm text-[var(--dama-text)]">
            {(chrome.wallet_label || "").trim()} {balance.toFixed(2)} {cur}
          </p>
          {programOn ? (
            <>
              <p className="text-sm text-[var(--dama-muted)]">
                {(chrome.threshold_label || "").trim()} {threshold.toFixed(2)} {cur}
              </p>
              <ProgressBar value={balance} max={threshold || 1} />
              {threshold > 0 && balance < threshold ? (
                <p className="text-xs text-[var(--dama-muted)]">
                  {fmt(chrome.threshold_left_fmt, { amount: leftMoney.toFixed(2), currency: cur })}
                </p>
              ) : (
                <p className="text-xs text-[var(--dama-muted)]">
                  {(chrome.withdrawal_ready || "").trim()}
                </p>
              )}
            </>
          ) : null}
        </div>
        {(action.href || "").trim() && (action.label || "").trim() ? (
          <Button asChild variant="brand" size="sm">
            <Link href={(action.href || "").trim()}>{(action.label || "").trim()}</Link>
          </Button>
        ) : null}
      </div>
    </section>
  );
}
