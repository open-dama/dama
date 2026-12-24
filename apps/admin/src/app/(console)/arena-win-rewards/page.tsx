"use client";

import { SignInLink } from "@/components/auth/SignInLink";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  useSaveArenaWinRewardChromeMutation,
  useSaveArenaWinRewardsMutation,
  useSettleArenaWinRewardsMutation,
} from "@/hooks/mutation/useSaveArenaWinRewardsMutation";
import { useAdminConsoleChromeQuery } from "@/hooks/query/useAdminConsoleChromeQuery";
import {
  type ArenaWinRewardSettings,
  useArenaWinRewardPayoutsQuery,
  useArenaWinRewardsQuery,
} from "@/hooks/query/useArenaWinRewardsQuery";
import { useIsConsoleRole } from "@/hooks/useIsConsoleRole";
import { adminConsoleChromeUnavailable } from "@/lib/chrome-unavailable";
import { restClient } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { isAdminConsoleChromeReady } from "@/types/admin-console-chrome";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type Tab = "program" | "rates" | "gates" | "safety" | "cups" | "copy" | "progress" | "payouts";

function rewardStatusLabel(
  chrome: Record<string, string | undefined>,
  status: string | undefined,
): string {
  const key = (status || "").trim();
  if (key === "pending") return (chrome.status_pending_label || "").trim();
  if (key === "settled") return (chrome.status_settled_label || "").trim();
  if (key === "failed") return (chrome.status_failed_label || "").trim();
  if (key === "skipped") return (chrome.status_skipped_label || "").trim();
  return "";
}

function rewardSkipLabel(
  chrome: Record<string, string | undefined>,
  reason: string | undefined,
): string {
  const key = (reason || "").trim();
  if (!key) return "";
  if (key === "account_locked") return (chrome.skip_account_locked_label || "").trim();
  if (key === "cup_gate") return (chrome.skip_cup_gate_label || "").trim();
  if (key === "cash_off") return (chrome.skip_cash_off_label || "").trim();
  if (key === "prize_share") return (chrome.skip_prize_share_label || "").trim();
  if (key === "podium_prize_only") return (chrome.skip_podium_prize_only_label || "").trim();
  if (key === "same_opponent") return (chrome.skip_same_opponent_label || "").trim();
  if (key === "zero_amount") return (chrome.skip_zero_amount_label || "").trim();
  if (key === "budget") return (chrome.skip_budget_label || "").trim();
  return "";
}

export default function AdminArenaWinRewardsPage() {
  const token = useAuthStore((s) => s.token);
  const { isConsole: isAdmin, isLoading: roleLoading } = useIsConsoleRole();
  const chromeQuery = useAdminConsoleChromeQuery(true);
  const chrome = isAdminConsoleChromeReady(chromeQuery.data)
    ? chromeQuery.data.arena_win_rewards
    : undefined;
  const settingsQuery = useArenaWinRewardsQuery(token, Boolean(isAdmin));
  const save = useSaveArenaWinRewardsMutation(token);
  const saveChrome = useSaveArenaWinRewardChromeMutation(token);
  const settle = useSettleArenaWinRewardsMutation(token);
  const [tab, setTab] = useState<Tab>("program");
  const [form, setForm] = useState<ArenaWinRewardSettings | null>(null);
  const [copy, setCopy] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [userId, setUserId] = useState("");
  const [progress, setProgress] = useState<{
    summary?: {
      account_wins?: number;
      account_unlock_wins?: number;
      cup_title?: string;
      cup_wins?: number;
      cup_gate_wins?: number;
      pending_settle_amount?: number;
      settled_amount?: number;
      currency?: string;
    };
  } | null>(null);
  const payouts = useArenaWinRewardPayoutsQuery(token, q, Boolean(isAdmin) && tab === "payouts");

  useEffect(() => {
    if (settingsQuery.data?.settings) setForm(settingsQuery.data.settings);
    if (settingsQuery.data?.chrome) setCopy(settingsQuery.data.chrome);
  }, [settingsQuery.data]);

  if (chromeQuery.isLoading || roleLoading) {
    return <p className="text-sm text-[var(--dama-muted)]"> </p>;
  }
  if (!chrome) {
    return (
      <p className="text-sm text-[var(--dama-danger)]" role="alert">
        {adminConsoleChromeUnavailable(chromeQuery.data, chromeQuery.error)}
      </p>
    );
  }
  if (!token || !isAdmin) {
    return <SignInLink />;
  }
  if (settingsQuery.isLoading) {
    return <p className="text-sm text-[var(--dama-muted)]"> </p>;
  }
  if (!form) {
    return <p className="text-sm text-[var(--dama-muted)]">{chrome.load_failed}</p>;
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "program", label: chrome.tab_program || "" },
    { id: "rates", label: chrome.tab_rates || "" },
    { id: "gates", label: chrome.tab_gates || "" },
    { id: "safety", label: chrome.tab_safety || "" },
    { id: "cups", label: chrome.tab_cups || "" },
    { id: "copy", label: chrome.tab_copy || "" },
    { id: "progress", label: chrome.tab_progress || "" },
    { id: "payouts", label: chrome.tab_payouts || "" },
  ];

  const setField = <K extends keyof ArenaWinRewardSettings>(
    key: K,
    value: ArenaWinRewardSettings[K],
  ) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{chrome.page_title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--dama-muted)]">{chrome.page_blurb}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Button
            key={t.id}
            type="button"
            size="sm"
            variant={tab === t.id ? "brand" : "outline"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {tab !== "copy" && tab !== "progress" && tab !== "payouts" ? (
        <div className="space-y-3 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] p-4">
          {tab === "program" ? (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setField("enabled", e.target.checked)}
                />
                {chrome.enabled_label}
              </label>
              {(chrome.link_prize_settle_href || "").trim() &&
              (chrome.link_prize_settle || "").trim() ? (
                <p className="text-sm">
                  <Link className="underline" href={(chrome.link_prize_settle_href || "").trim()}>
                    {chrome.link_prize_settle}
                  </Link>
                </p>
              ) : null}
              {(chrome.link_payouts_href || "").trim() && (chrome.link_payouts || "").trim() ? (
                <p className="text-sm">
                  <Link className="underline" href={(chrome.link_payouts_href || "").trim()}>
                    {chrome.link_payouts}
                  </Link>
                </p>
              ) : null}
            </>
          ) : null}
          {tab === "gates" ? (
            <>
              <Field label={chrome.account_unlock_label || ""}>
                <Input
                  value={String(form.account_unlock_wins)}
                  onChange={(e) => setField("account_unlock_wins", Number(e.target.value) || 0)}
                />
              </Field>
              <Field label={chrome.cup_gate_label || ""}>
                <Input
                  value={String(form.cup_gate_wins)}
                  onChange={(e) => setField("cup_gate_wins", Number(e.target.value) || 0)}
                />
              </Field>
              <Field label={chrome.count_mode_label || ""}>
                <select
                  className="h-10 w-full rounded-md border border-[var(--dama-border)] bg-transparent px-3 text-sm"
                  value={form.count_mode}
                  onChange={(e) => setField("count_mode", e.target.value)}
                >
                  <option value="all_after_gate">{chrome.count_mode_all}</option>
                  <option value="after_gate">{chrome.count_mode_after}</option>
                </select>
              </Field>
            </>
          ) : null}
          {tab === "rates" ? (
            <>
              <Field label={chrome.rate_usd_label || ""}>
                <Input
                  value={form.rate_usd}
                  onChange={(e) => setField("rate_usd", e.target.value)}
                />
              </Field>
              <Field label={chrome.rate_etb_label || ""}>
                <Input
                  value={form.rate_etb}
                  onChange={(e) => setField("rate_etb", e.target.value)}
                />
              </Field>
              <Field label={chrome.rate_paid_usd_label || ""}>
                <Input
                  value={form.rate_paid_usd}
                  onChange={(e) => setField("rate_paid_usd", e.target.value)}
                />
              </Field>
              <Field label={chrome.rate_paid_etb_label || ""}>
                <Input
                  value={form.rate_paid_etb}
                  onChange={(e) => setField("rate_paid_etb", e.target.value)}
                />
              </Field>
              <Field label={chrome.rate_funded_usd_label || ""}>
                <Input
                  value={form.rate_funded_usd}
                  onChange={(e) => setField("rate_funded_usd", e.target.value)}
                />
              </Field>
              <Field label={chrome.rate_funded_etb_label || ""}>
                <Input
                  value={form.rate_funded_etb}
                  onChange={(e) => setField("rate_funded_etb", e.target.value)}
                />
              </Field>
              <Field label={chrome.rate_showcase_usd_label || ""}>
                <Input
                  value={form.rate_showcase_usd}
                  onChange={(e) => setField("rate_showcase_usd", e.target.value)}
                />
              </Field>
              <Field label={chrome.rate_showcase_etb_label || ""}>
                <Input
                  value={form.rate_showcase_etb}
                  onChange={(e) => setField("rate_showcase_etb", e.target.value)}
                />
              </Field>
              <p className="text-xs text-[var(--dama-muted)]">{chrome.disable_rate_hint}</p>
              <Field label={chrome.threshold_usd_label || ""}>
                <Input
                  value={form.withdrawal_threshold_usd}
                  onChange={(e) => setField("withdrawal_threshold_usd", e.target.value)}
                />
              </Field>
              <Field label={chrome.threshold_etb_label || ""}>
                <Input
                  value={form.withdrawal_threshold_etb}
                  onChange={(e) => setField("withdrawal_threshold_etb", e.target.value)}
                />
              </Field>
            </>
          ) : null}
          {tab === "cups" ? (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.paid_enabled}
                  onChange={(e) => setField("paid_enabled", e.target.checked)}
                />
                {chrome.paid_label}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.funded_free_enabled}
                  onChange={(e) => setField("funded_free_enabled", e.target.checked)}
                />
                {chrome.funded_label}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.showcase_free_enabled}
                  onChange={(e) => setField("showcase_free_enabled", e.target.checked)}
                />
                {chrome.showcase_label}
              </label>
              <Field label={chrome.budget_paid_label || ""}>
                <Input
                  value={form.budget_paid}
                  onChange={(e) => setField("budget_paid", e.target.value)}
                />
              </Field>
              <Field label={chrome.budget_funded_label || ""}>
                <Input
                  value={form.budget_funded_free}
                  onChange={(e) => setField("budget_funded_free", e.target.value)}
                />
              </Field>
              <Field label={chrome.budget_showcase_label || ""}>
                <Input
                  value={form.budget_showcase_free}
                  onChange={(e) => setField("budget_showcase_free", e.target.value)}
                />
              </Field>
              <p className="text-xs text-[var(--dama-muted)]">{chrome.budget_hint}</p>
              <Field label={chrome.max_wins_paid_label || ""}>
                <Input
                  value={String(form.max_wins_paid)}
                  onChange={(e) => setField("max_wins_paid", Number(e.target.value) || 0)}
                />
              </Field>
              <Field label={chrome.max_wins_funded_label || ""}>
                <Input
                  value={String(form.max_wins_funded_free)}
                  onChange={(e) => setField("max_wins_funded_free", Number(e.target.value) || 0)}
                />
              </Field>
              <Field label={chrome.max_wins_showcase_label || ""}>
                <Input
                  value={String(form.max_wins_showcase_free)}
                  onChange={(e) => setField("max_wins_showcase_free", Number(e.target.value) || 0)}
                />
              </Field>
              <Field label={chrome.max_reward_paid_usd_label || ""}>
                <Input
                  value={form.max_reward_paid_usd}
                  onChange={(e) => setField("max_reward_paid_usd", e.target.value)}
                />
              </Field>
              <Field label={chrome.max_reward_paid_etb_label || ""}>
                <Input
                  value={form.max_reward_paid_etb}
                  onChange={(e) => setField("max_reward_paid_etb", e.target.value)}
                />
              </Field>
              <Field label={chrome.max_reward_funded_usd_label || ""}>
                <Input
                  value={form.max_reward_funded_usd}
                  onChange={(e) => setField("max_reward_funded_usd", e.target.value)}
                />
              </Field>
              <Field label={chrome.max_reward_funded_etb_label || ""}>
                <Input
                  value={form.max_reward_funded_etb}
                  onChange={(e) => setField("max_reward_funded_etb", e.target.value)}
                />
              </Field>
              <Field label={chrome.max_reward_showcase_usd_label || ""}>
                <Input
                  value={form.max_reward_showcase_usd}
                  onChange={(e) => setField("max_reward_showcase_usd", e.target.value)}
                />
              </Field>
              <Field label={chrome.max_reward_showcase_etb_label || ""}>
                <Input
                  value={form.max_reward_showcase_etb}
                  onChange={(e) => setField("max_reward_showcase_etb", e.target.value)}
                />
              </Field>
              <Field label={chrome.podium_label || ""}>
                <select
                  className="h-10 w-full rounded-md border border-[var(--dama-border)] bg-transparent px-3 text-sm"
                  value={form.podium_rule}
                  onChange={(e) => setField("podium_rule", e.target.value)}
                >
                  <option value="also">{chrome.podium_also}</option>
                  <option value="prize_only">{chrome.podium_prize_only}</option>
                  <option value="no_share">{chrome.podium_no_share}</option>
                </select>
              </Field>
              {(
                [
                  ["podium_paid", chrome.podium_paid_label],
                  ["podium_funded_free", chrome.podium_funded_label],
                  ["podium_showcase_free", chrome.podium_showcase_label],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label || ""}>
                  <select
                    className="h-10 w-full rounded-md border border-[var(--dama-border)] bg-transparent px-3 text-sm"
                    value={form[key]}
                    onChange={(e) => setField(key, e.target.value)}
                  >
                    <option value="also">{chrome.podium_also}</option>
                    <option value="prize_only">{chrome.podium_prize_only}</option>
                    <option value="no_share">{chrome.podium_no_share}</option>
                  </select>
                </Field>
              ))}
            </>
          ) : null}
          {tab === "safety" ? (
            <>
              <Field label={chrome.max_wins_label || ""}>
                <Input
                  value={String(form.max_paid_wins_per_player_cup)}
                  onChange={(e) =>
                    setField("max_paid_wins_per_player_cup", Number(e.target.value) || 0)
                  }
                />
              </Field>
              <Field label={chrome.max_reward_label || ""}>
                <Input
                  value={form.max_reward_per_player_cup}
                  onChange={(e) => setField("max_reward_per_player_cup", e.target.value)}
                />
              </Field>
              <Field label={chrome.max_reward_usd_label || ""}>
                <Input
                  value={form.max_reward_usd}
                  onChange={(e) => setField("max_reward_usd", e.target.value)}
                />
              </Field>
              <Field label={chrome.max_reward_etb_label || ""}>
                <Input
                  value={form.max_reward_etb}
                  onChange={(e) => setField("max_reward_etb", e.target.value)}
                />
              </Field>
              <Field label={chrome.same_opponent_label || ""}>
                <Input
                  value={String(form.same_opponent_paid_win_limit)}
                  onChange={(e) =>
                    setField("same_opponent_paid_win_limit", Number(e.target.value) || 0)
                  }
                />
              </Field>
              <Field label={chrome.min_moves_label || ""}>
                <Input
                  value={String(form.min_moves)}
                  onChange={(e) => setField("min_moves", Number(e.target.value) || 0)}
                />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.count_forfeit_wins}
                  onChange={(e) => setField("count_forfeit_wins", e.target.checked)}
                />
                {chrome.forfeit_label}
              </label>
            </>
          ) : null}
          <Button
            type="button"
            variant="brand"
            disabled={save.isPending}
            onClick={() => save.mutate(form)}
          >
            {save.isPending ? chrome.save_pending : chrome.save_action}
          </Button>
        </div>
      ) : null}

      {tab === "copy" ? (
        <div className="space-y-3 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] p-4">
          {Object.keys(copy)
            .filter((k) => k !== "source")
            .map((k) => (
              <Field key={k} label={(chrome[`copy_label_${k}`] || "").trim()}>
                <Input
                  value={copy[k] || ""}
                  onChange={(e) => setCopy((prev) => ({ ...prev, [k]: e.target.value }))}
                />
              </Field>
            ))}
          <Button
            type="button"
            variant="brand"
            disabled={saveChrome.isPending}
            onClick={() => saveChrome.mutate(copy)}
          >
            {chrome.copy_save_action}
          </Button>
        </div>
      ) : null}

      {tab === "progress" ? (
        <div className="space-y-3 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] p-4">
          <Field label={chrome.progress_user_label || ""}>
            <Input value={userId} onChange={(e) => setUserId(e.target.value)} />
          </Field>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              try {
                const { data } = await restClient.get("/console/arena-win-rewards/progress", {
                  headers: { Authorization: `Bearer ${token}` },
                  params: { user_id: userId },
                });
                setProgress(data);
              } catch {
                setProgress(null);
                const msg = (chrome.toast_failed || "").trim();
                if (msg) toast.error(msg);
              }
            }}
          >
            {chrome.progress_load_action}
          </Button>
          {progress?.summary ? (
            <div className="space-y-1 text-sm">
              <p>
                {chrome.progress_account_label} {progress.summary.account_wins ?? 0} /{" "}
                {progress.summary.account_unlock_wins ?? 0}
              </p>
              <p>
                {chrome.progress_cup_label} {(progress.summary.cup_title || "").trim()}{" "}
                {progress.summary.cup_wins ?? 0} / {progress.summary.cup_gate_wins ?? 0}
              </p>
              <p>
                {chrome.progress_pending_label}{" "}
                {Number(progress.summary.pending_settle_amount ?? 0).toFixed(2)}{" "}
                {(progress.summary.currency || "").trim()}
              </p>
              <p>
                {chrome.progress_settled_label}{" "}
                {Number(progress.summary.settled_amount ?? 0).toFixed(2)}{" "}
                {(progress.summary.currency || "").trim()}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "payouts" ? (
        <div className="space-y-3 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] p-4">
          <Field label={chrome.search_label || ""}>
            <Input
              value={q}
              placeholder={chrome.search_placeholder}
              onChange={(e) => setQ(e.target.value)}
            />
          </Field>
          <Button
            type="button"
            variant="brand"
            disabled={settle.isPending}
            onClick={() => settle.mutate()}
          >
            {settle.isPending ? chrome.settle_pending : chrome.settle_action}
          </Button>
          {payouts.isLoading ? (
            <p className="text-sm text-[var(--dama-muted)]"> </p>
          ) : payouts.isError ? (
            <p className="text-sm text-[var(--dama-danger)]">{chrome.load_failed}</p>
          ) : (payouts.data ?? []).length === 0 ? (
            <p className="text-sm text-[var(--dama-muted)]">{chrome.empty_label}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-[var(--dama-muted)]">
                    <th className="py-2">{chrome.col_user}</th>
                    <th>{chrome.col_cup}</th>
                    <th>{chrome.col_wins}</th>
                    <th>{chrome.col_amount}</th>
                    <th>{chrome.col_currency}</th>
                    <th>{chrome.col_status}</th>
                    <th>{chrome.col_skip_reason}</th>
                  </tr>
                </thead>
                <tbody>
                  {(payouts.data ?? []).map((row) => (
                    <tr key={row.id} className="border-t border-[var(--dama-border)]">
                      <td className="py-2">{row.user_id}</td>
                      <td>{row.entity_title}</td>
                      <td>{row.eligible_wins}</td>
                      <td>{row.amount}</td>
                      <td>{row.currency}</td>
                      <td>{rewardStatusLabel(chrome, row.status)}</td>
                      <td>{rewardSkipLabel(chrome, row.skip_reason)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
