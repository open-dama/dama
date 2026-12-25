"use client";

import { AdminFilterBar } from "@/components/admin/admin-filter-bar";
import { SignInLink } from "@/components/auth/SignInLink";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type OpsColumn, OpsDataTable } from "@/components/ui/ops-data-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArenaWinRewardsBodySkeleton,
  type ArenaWinRewardsBodyTab,
  ArenaWinRewardsPageSkeleton,
  FilterBarSkeleton,
  OpsDataTableSkeleton,
} from "@/components/ui/shimmer-skeletons";
import {
  useSaveArenaWinRewardChromeMutation,
  useSaveArenaWinRewardsMutation,
  useSettleArenaWinRewardsMutation,
} from "@/hooks/mutation/useSaveArenaWinRewardsMutation";
import { useAdminConsoleChromeQuery } from "@/hooks/query/useAdminConsoleChromeQuery";
import {
  type ArenaWinRewardPayoutRow,
  type ArenaWinRewardSettings,
  useArenaWinRewardPayoutsQuery,
  useArenaWinRewardsQuery,
} from "@/hooks/query/useArenaWinRewardsQuery";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useIsConsoleRole } from "@/hooks/useIsConsoleRole";
import { useResetSkipOnChange } from "@/hooks/useResetSkipOnChange";
import { useUrlSkip } from "@/hooks/useUrlSkip";
import { restClient } from "@/lib/api";
import { adminConsoleChromeUnavailable } from "@/lib/chrome-unavailable";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { parseSearchDebounceMs } from "@/lib/parse-search-debounce-ms";
import { sanitizeIntegerInput } from "@/lib/sanitize-integer-input";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import { isAdminConsoleChromeReady } from "@/types/admin-console-chrome";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type Tab = ArenaWinRewardsBodyTab;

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

function limitInputLocked(formBusy: boolean, enabled: boolean, unlimited: boolean) {
  return formBusy || !enabled || unlimited;
}

function SafetyLimitControls({
  id,
  enabled,
  unlimited,
  onLabel,
  unlimitedLabel,
  disabled,
  onEnabled,
  onUnlimited,
}: {
  id: string;
  enabled: boolean;
  unlimited: boolean;
  onLabel: string;
  unlimitedLabel: string;
  disabled?: boolean;
  onEnabled: (next: boolean) => void;
  onUnlimited: (next: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <CheckRow
        id={`${id}-on`}
        checked={enabled}
        label={onLabel}
        disabled={disabled}
        onCheckedChange={onEnabled}
      />
      <CheckRow
        id={`${id}-unlimited`}
        checked={unlimited}
        label={unlimitedLabel}
        disabled={disabled || !enabled}
        onCheckedChange={onUnlimited}
      />
    </div>
  );
}

function BudgetUsageLine({
  chrome,
  used,
  remaining,
  pending,
  settled,
  open,
}: {
  chrome: Record<string, string | undefined>;
  used?: string;
  remaining?: string;
  pending?: string;
  settled?: string;
  open: boolean;
}) {
  const usedLabel = (chrome.budget_used_label || "").trim();
  const remainingLabel = (chrome.budget_remaining_label || "").trim();
  const reservedLabel = (chrome.budget_reserved_label || "").trim();
  const releasedLabel = (chrome.budget_released_label || "").trim();
  if (!usedLabel || !remainingLabel || !reservedLabel || !releasedLabel) return null;
  const unlimited = (chrome.unlimited_label || "").trim();
  const remainingText = open ? unlimited : (remaining || "").trim() || "0.00";
  return (
    <p className="text-xs text-[var(--dama-muted)]">
      {usedLabel} {(used || "").trim() || "0.00"}
      {" · "}
      {reservedLabel} {(pending || "").trim() || "0.00"}
      {" · "}
      {releasedLabel} {(settled || "").trim() || "0.00"}
      {" · "}
      {remainingLabel} {remainingText}
    </p>
  );
}

function CheckRow({
  id,
  checked,
  label,
  disabled,
  onCheckedChange,
}: {
  id: string;
  checked: boolean;
  label: string;
  disabled?: boolean;
  onCheckedChange: (next: boolean) => void;
}) {
  const title = (label || "").trim();
  if (!title) return null;
  return (
    <div className="flex min-h-10 items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onCheckedChange(v === true)}
      />
      <label htmlFor={id} className="text-sm text-[var(--dama-muted)]">
        {title}
      </label>
    </div>
  );
}

function PodiumSelect({
  id,
  label,
  value,
  also,
  prizeOnly,
  noShare,
  disabled,
  onValueChange,
}: {
  id: string;
  label: string;
  value: string;
  also: string;
  prizeOnly: string;
  noShare: string;
  disabled?: boolean;
  onValueChange: (next: string) => void;
}) {
  if (!(label || "").trim()) return null;
  return (
    <Field id={id} label={label}>
      <Select value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(also || "").trim() ? <SelectItem value="also">{also}</SelectItem> : null}
          {(prizeOnly || "").trim() ? (
            <SelectItem value="prize_only">{prizeOnly}</SelectItem>
          ) : null}
          {(noShare || "").trim() ? <SelectItem value="no_share">{noShare}</SelectItem> : null}
        </SelectContent>
      </Select>
    </Field>
  );
}

export default function AdminArenaWinRewardsPage() {
  const token = useAuthStore((s) => s.token);
  const { isConsole: isAdmin, isLoading: roleLoading } = useIsConsoleRole();
  const chromeQuery = useAdminConsoleChromeQuery(true);
  const chrome = isAdminConsoleChromeReady(chromeQuery.data)
    ? chromeQuery.data.arena_win_rewards
    : undefined;
  const pageSize = parseListPageSize(chrome?.list_page_size);
  const searchDebounceMs = parseSearchDebounceMs(chrome?.search_debounce_ms);
  const settingsQuery = useArenaWinRewardsQuery(token, Boolean(isAdmin));
  const save = useSaveArenaWinRewardsMutation(token);
  const saveChrome = useSaveArenaWinRewardChromeMutation(token);
  const settle = useSettleArenaWinRewardsMutation(token);
  const [tab, setTab] = useState<Tab>("program");
  const [form, setForm] = useState<ArenaWinRewardSettings | null>(null);
  const [copy, setCopy] = useState<Record<string, string>>({});
  const [searchDraft, setSearchDraft] = useState("");
  const searchQ = useDebouncedValue(searchDraft.trim(), searchDebounceMs);
  const [statusFilter, setStatusFilter] = useState("");
  const [skip, setSkip] = useUrlSkip("skip");
  const [userId, setUserId] = useState("");
  const [progressLoading, setProgressLoading] = useState(false);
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

  useResetSkipOnChange(setSkip, [searchQ, statusFilter]);
  const payouts = useArenaWinRewardPayoutsQuery(
    token,
    Boolean(isAdmin) && tab === "payouts" && pageSize > 0,
    skip,
    pageSize,
    { q: searchQ, status: statusFilter },
  );

  useEffect(() => {
    if (settingsQuery.data?.settings) {
      const next = settingsQuery.data.settings;
      setForm({
        ...next,
        max_wins_paid_enabled: next.max_wins_paid_enabled !== false,
        max_wins_paid_unlimited: next.max_wins_paid_unlimited === true,
        max_wins_funded_enabled: next.max_wins_funded_enabled !== false,
        max_wins_funded_unlimited: next.max_wins_funded_unlimited === true,
        max_wins_showcase_enabled: next.max_wins_showcase_enabled !== false,
        max_wins_showcase_unlimited: next.max_wins_showcase_unlimited === true,
        max_reward_paid_usd_enabled: next.max_reward_paid_usd_enabled !== false,
        max_reward_paid_usd_unlimited: next.max_reward_paid_usd_unlimited === true,
        max_reward_paid_etb_enabled: next.max_reward_paid_etb_enabled !== false,
        max_reward_paid_etb_unlimited: next.max_reward_paid_etb_unlimited === true,
        max_reward_funded_usd_enabled: next.max_reward_funded_usd_enabled !== false,
        max_reward_funded_usd_unlimited: next.max_reward_funded_usd_unlimited === true,
        max_reward_funded_etb_enabled: next.max_reward_funded_etb_enabled !== false,
        max_reward_funded_etb_unlimited: next.max_reward_funded_etb_unlimited === true,
        max_reward_showcase_usd_enabled: next.max_reward_showcase_usd_enabled !== false,
        max_reward_showcase_usd_unlimited: next.max_reward_showcase_usd_unlimited === true,
        max_reward_showcase_etb_enabled: next.max_reward_showcase_etb_enabled !== false,
        max_reward_showcase_etb_unlimited: next.max_reward_showcase_etb_unlimited === true,
        budget_paid_enabled: next.budget_paid_enabled !== false,
        budget_paid_unlimited: next.budget_paid_unlimited === true,
        budget_funded_enabled: next.budget_funded_enabled !== false,
        budget_funded_unlimited: next.budget_funded_unlimited === true,
        budget_showcase_enabled: next.budget_showcase_enabled !== false,
        budget_showcase_unlimited: next.budget_showcase_unlimited === true,
        same_opponent_unlimited: next.same_opponent_unlimited === true,
        min_moves_unlimited: next.min_moves_unlimited === true,
        same_opponent_enabled:
          next.same_opponent_enabled !== false && Number(next.same_opponent_paid_win_limit) > 0
            ? true
            : next.same_opponent_enabled === true,
        min_moves_enabled:
          next.min_moves_enabled !== false && Number(next.min_moves) > 0
            ? true
            : next.min_moves_enabled === true,
      });
    }
    if (settingsQuery.data?.chrome) setCopy(settingsQuery.data.chrome);
  }, [settingsQuery.data]);

  const emptyValue = (chrome?.empty_value || "").trim();
  const payoutRows = payouts.data?.items ?? [];
  const columns = useMemo<OpsColumn<ArenaWinRewardPayoutRow>[]>(() => {
    if (!chrome) return [];
    const cols: OpsColumn<ArenaWinRewardPayoutRow>[] = [
      {
        id: "user",
        header: (chrome.col_user || "").trim(),
        cell: (row: ArenaWinRewardPayoutRow) => (
          <span className="text-sm">{(row.user_id || "").trim() || emptyValue}</span>
        ),
      },
      {
        id: "cup",
        header: (chrome.col_cup || "").trim(),
        cell: (row: ArenaWinRewardPayoutRow) => (
          <span className="text-sm">{(row.entity_title || "").trim() || emptyValue}</span>
        ),
      },
      {
        id: "wins",
        header: (chrome.col_wins || "").trim(),
        cell: (row: ArenaWinRewardPayoutRow) => (
          <span className="text-sm">{row.eligible_wins}</span>
        ),
      },
      {
        id: "amount",
        header: (chrome.col_amount || "").trim(),
        cell: (row: ArenaWinRewardPayoutRow) => (
          <span className="text-sm">
            {Number.isFinite(row.amount) ? row.amount.toFixed(2) : emptyValue}
          </span>
        ),
      },
      {
        id: "currency",
        header: (chrome.col_currency || "").trim(),
        cell: (row: ArenaWinRewardPayoutRow) => (
          <span className="text-sm">{(row.currency || "").trim() || emptyValue}</span>
        ),
      },
      {
        id: "status",
        header: (chrome.col_status || "").trim(),
        cell: (row: ArenaWinRewardPayoutRow) => (
          <span className="text-sm">{rewardStatusLabel(chrome, row.status) || emptyValue}</span>
        ),
      },
      {
        id: "skip_reason",
        header: (chrome.col_skip_reason || "").trim(),
        cell: (row: ArenaWinRewardPayoutRow) => (
          <span className="text-sm">{rewardSkipLabel(chrome, row.skip_reason) || emptyValue}</span>
        ),
      },
    ];
    return cols.filter((c) => Boolean(c.header));
  }, [chrome, emptyValue]);

  if (chromeQuery.isLoading) {
    return (
      <div className="space-y-6">
        <ArenaWinRewardsPageSkeleton tab={tab} />
      </div>
    );
  }
  if (!chrome) {
    return (
      <p className="p-6 text-sm text-[var(--dama-muted)]">
        {adminConsoleChromeUnavailable(chromeQuery.data, chromeQuery.error)}
      </p>
    );
  }
  if (roleLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{chrome.page_title}</h1>
          <p className="mt-1 text-sm text-[var(--dama-muted)]">{chrome.page_blurb}</p>
        </div>
        <ArenaWinRewardsBodySkeleton tab={tab} />
      </div>
    );
  }
  if (!token || !isAdmin) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{chrome.page_title}</h1>
          <p className="mt-1 text-sm text-[var(--dama-muted)]">{chrome.page_blurb}</p>
        </div>
        <p className="rounded-md border border-[var(--dama-border)] p-4 text-sm">
          <SignInLink className="text-[var(--dama-gold)] underline" />
        </p>
      </div>
    );
  }
  if (settingsQuery.isError || (settingsQuery.isFetched && !settingsQuery.data?.settings)) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{chrome.page_title}</h1>
          <p className="mt-1 text-sm text-[var(--dama-muted)]">{chrome.page_blurb}</p>
        </div>
        <p className="text-sm text-[var(--dama-danger)]">{chrome.load_failed}</p>
      </div>
    );
  }
  if (settingsQuery.isLoading || settingsQuery.isPending || !form) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{chrome.page_title}</h1>
          <p className="mt-1 text-sm text-[var(--dama-muted)]">{chrome.page_blurb}</p>
        </div>
        <ArenaWinRewardsBodySkeleton tab={tab} />
      </div>
    );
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

  const setIntField = (key: keyof ArenaWinRewardSettings, raw: string) => {
    const digits = sanitizeIntegerInput(raw);
    if (digits === "") return;
    setField(key, Number(digits) as ArenaWinRewardSettings[typeof key]);
  };

  const formBusy = save.isPending;
  const copyBusy = saveChrome.isPending;
  const savePending = (chrome.save_pending || "").trim();
  const copySavePending = (chrome.copy_save_pending || "").trim();
  const settlePending = (chrome.settle_pending || "").trim();
  const progressPending = (chrome.progress_load_pending || "").trim();
  const emptyLabel = (chrome.empty_label || "").trim();
  const softFetching = payouts.isFetching && !payouts.isLoading;
  const formCard =
    "space-y-4 rounded-xl border border-[var(--dama-border)] bg-[var(--dama-card)] p-5";
  const formGrid = "grid grid-cols-1 gap-4 md:grid-cols-2";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{chrome.page_title}</h1>
        <p className="mt-1 text-sm text-[var(--dama-muted)]">{chrome.page_blurb}</p>
      </div>
      <div
        role="tablist"
        aria-label={(chrome.page_title || "").trim() || undefined}
        className="flex max-w-full flex-wrap gap-1 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-surface)] p-1"
      >
        {tabs
          .filter((t) => Boolean(t.label.trim()))
          .map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                tab === t.id
                  ? "bg-[var(--dama-card)] text-[var(--dama-fg)] shadow-sm"
                  : "text-[var(--dama-muted)] hover:text-[var(--dama-fg)]",
              )}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
      </div>

      {tab !== "copy" && tab !== "progress" && tab !== "payouts" ? (
        <div className={formCard}>
          {tab === "program" ? (
            <div className={formGrid}>
              <CheckRow
                id="arena-win-enabled"
                checked={form.enabled}
                label={chrome.enabled_label || ""}
                disabled={formBusy}
                onCheckedChange={(next) => setField("enabled", next)}
              />
              <div className="space-y-2">
                {(chrome.link_prize_settle_href || "").trim() &&
                (chrome.link_prize_settle || "").trim() ? (
                  <p className="text-sm">
                    <Link
                      className="text-[var(--dama-gold)] underline"
                      href={(chrome.link_prize_settle_href || "").trim()}
                    >
                      {chrome.link_prize_settle}
                    </Link>
                  </p>
                ) : null}
                {(chrome.link_payouts_href || "").trim() && (chrome.link_payouts || "").trim() ? (
                  <p className="text-sm">
                    <Link
                      className="text-[var(--dama-gold)] underline"
                      href={(chrome.link_payouts_href || "").trim()}
                    >
                      {chrome.link_payouts}
                    </Link>
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
          {tab === "gates" ? (
            <div className={formGrid}>
              <Field id="arena-win-account-unlock" label={chrome.account_unlock_label || ""}>
                <Input
                  id="arena-win-account-unlock"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  disabled={formBusy}
                  value={String(form.account_unlock_wins)}
                  onChange={(e) => setIntField("account_unlock_wins", e.target.value)}
                />
              </Field>
              <Field id="arena-win-cup-gate" label={chrome.cup_gate_label || ""}>
                <Input
                  id="arena-win-cup-gate"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  disabled={formBusy}
                  value={String(form.cup_gate_wins)}
                  onChange={(e) => setIntField("cup_gate_wins", e.target.value)}
                />
              </Field>
              <Field id="arena-win-count-mode" label={chrome.count_mode_label || ""}>
                <Select
                  value={form.count_mode}
                  onValueChange={(v) => setField("count_mode", v)}
                  disabled={formBusy}
                >
                  <SelectTrigger id="arena-win-count-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(chrome.count_mode_all || "").trim() ? (
                      <SelectItem value="all_after_gate">{chrome.count_mode_all}</SelectItem>
                    ) : null}
                    {(chrome.count_mode_after || "").trim() ? (
                      <SelectItem value="after_gate">{chrome.count_mode_after}</SelectItem>
                    ) : null}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          ) : null}
          {tab === "rates" ? (
            <>
              <div className={formGrid}>
                {(
                  [
                    ["rate_usd", chrome.rate_usd_label, "arena-win-rate-usd"],
                    ["rate_etb", chrome.rate_etb_label, "arena-win-rate-etb"],
                    ["rate_paid_usd", chrome.rate_paid_usd_label, "arena-win-rate-paid-usd"],
                    ["rate_paid_etb", chrome.rate_paid_etb_label, "arena-win-rate-paid-etb"],
                    ["rate_funded_usd", chrome.rate_funded_usd_label, "arena-win-rate-funded-usd"],
                    ["rate_funded_etb", chrome.rate_funded_etb_label, "arena-win-rate-funded-etb"],
                    [
                      "rate_showcase_usd",
                      chrome.rate_showcase_usd_label,
                      "arena-win-rate-showcase-usd",
                    ],
                    [
                      "rate_showcase_etb",
                      chrome.rate_showcase_etb_label,
                      "arena-win-rate-showcase-etb",
                    ],
                    [
                      "withdrawal_threshold_usd",
                      chrome.threshold_usd_label,
                      "arena-win-threshold-usd",
                    ],
                    [
                      "withdrawal_threshold_etb",
                      chrome.threshold_etb_label,
                      "arena-win-threshold-etb",
                    ],
                  ] as const
                ).map(([key, label, id]) => (
                  <Field key={key} id={id} label={label || ""}>
                    <AmountInput
                      id={id}
                      value={form[key]}
                      disabled={formBusy}
                      onValueChange={(next) => setField(key, next)}
                    />
                  </Field>
                ))}
              </div>
              <p className="text-xs text-[var(--dama-muted)]">{chrome.disable_rate_hint}</p>
            </>
          ) : null}
          {tab === "cups" ? (
            <>
              <div className={formGrid}>
                <CheckRow
                  id="arena-win-paid"
                  checked={form.paid_enabled}
                  label={chrome.paid_label || ""}
                  disabled={formBusy}
                  onCheckedChange={(next) => setField("paid_enabled", next)}
                />
                <CheckRow
                  id="arena-win-funded"
                  checked={form.funded_free_enabled}
                  label={chrome.funded_label || ""}
                  disabled={formBusy}
                  onCheckedChange={(next) => setField("funded_free_enabled", next)}
                />
                <CheckRow
                  id="arena-win-showcase"
                  checked={form.showcase_free_enabled}
                  label={chrome.showcase_label || ""}
                  disabled={formBusy}
                  onCheckedChange={(next) => setField("showcase_free_enabled", next)}
                />
                <Field id="arena-win-budget-paid" label={chrome.budget_paid_label || ""}>
                  <AmountInput
                    id="arena-win-budget-paid"
                    value={form.budget_paid}
                    disabled={limitInputLocked(
                      formBusy,
                      form.budget_paid_enabled,
                      form.budget_paid_unlimited,
                    )}
                    onValueChange={(next) => setField("budget_paid", next)}
                  />
                  <SafetyLimitControls
                    id="arena-win-budget-paid"
                    enabled={form.budget_paid_enabled}
                    unlimited={form.budget_paid_unlimited}
                    onLabel={chrome.brake_on_label || ""}
                    unlimitedLabel={chrome.unlimited_label || ""}
                    disabled={formBusy}
                    onEnabled={(next) => setField("budget_paid_enabled", next)}
                    onUnlimited={(next) => setField("budget_paid_unlimited", next)}
                  />
                  <BudgetUsageLine
                    chrome={chrome}
                    used={form.budget_paid_used}
                    remaining={form.budget_paid_remaining}
                    pending={form.budget_paid_pending}
                    settled={form.budget_paid_settled}
                    open={!form.budget_paid_enabled || form.budget_paid_unlimited}
                  />
                </Field>
                <Field id="arena-win-budget-funded" label={chrome.budget_funded_label || ""}>
                  <AmountInput
                    id="arena-win-budget-funded"
                    value={form.budget_funded_free}
                    disabled={limitInputLocked(
                      formBusy,
                      form.budget_funded_enabled,
                      form.budget_funded_unlimited,
                    )}
                    onValueChange={(next) => setField("budget_funded_free", next)}
                  />
                  <SafetyLimitControls
                    id="arena-win-budget-funded"
                    enabled={form.budget_funded_enabled}
                    unlimited={form.budget_funded_unlimited}
                    onLabel={chrome.brake_on_label || ""}
                    unlimitedLabel={chrome.unlimited_label || ""}
                    disabled={formBusy}
                    onEnabled={(next) => setField("budget_funded_enabled", next)}
                    onUnlimited={(next) => setField("budget_funded_unlimited", next)}
                  />
                  <BudgetUsageLine
                    chrome={chrome}
                    used={form.budget_funded_used}
                    remaining={form.budget_funded_remaining}
                    pending={form.budget_funded_pending}
                    settled={form.budget_funded_settled}
                    open={!form.budget_funded_enabled || form.budget_funded_unlimited}
                  />
                </Field>
                <Field id="arena-win-budget-showcase" label={chrome.budget_showcase_label || ""}>
                  <AmountInput
                    id="arena-win-budget-showcase"
                    value={form.budget_showcase_free}
                    disabled={limitInputLocked(
                      formBusy,
                      form.budget_showcase_enabled,
                      form.budget_showcase_unlimited,
                    )}
                    onValueChange={(next) => setField("budget_showcase_free", next)}
                  />
                  <SafetyLimitControls
                    id="arena-win-budget-showcase"
                    enabled={form.budget_showcase_enabled}
                    unlimited={form.budget_showcase_unlimited}
                    onLabel={chrome.brake_on_label || ""}
                    unlimitedLabel={chrome.unlimited_label || ""}
                    disabled={formBusy}
                    onEnabled={(next) => setField("budget_showcase_enabled", next)}
                    onUnlimited={(next) => setField("budget_showcase_unlimited", next)}
                  />
                  <BudgetUsageLine
                    chrome={chrome}
                    used={form.budget_showcase_used}
                    remaining={form.budget_showcase_remaining}
                    pending={form.budget_showcase_pending}
                    settled={form.budget_showcase_settled}
                    open={!form.budget_showcase_enabled || form.budget_showcase_unlimited}
                  />
                </Field>
              </div>
              <p className="text-xs text-[var(--dama-muted)]">{chrome.budget_hint}</p>
              <div className={formGrid}>
                <Field id="arena-win-max-wins-paid" label={chrome.max_wins_paid_label || ""}>
                  <Input
                    id="arena-win-max-wins-paid"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    disabled={limitInputLocked(
                      formBusy,
                      form.max_wins_paid_enabled,
                      form.max_wins_paid_unlimited,
                    )}
                    placeholder={
                      form.max_wins_paid_unlimited ? chrome.unlimited_placeholder : undefined
                    }
                    value={String(form.max_wins_paid)}
                    onChange={(e) => setIntField("max_wins_paid", e.target.value)}
                  />
                  <SafetyLimitControls
                    id="arena-win-max-wins-paid"
                    enabled={form.max_wins_paid_enabled}
                    unlimited={form.max_wins_paid_unlimited}
                    onLabel={chrome.brake_on_label || ""}
                    unlimitedLabel={chrome.unlimited_label || ""}
                    disabled={formBusy}
                    onEnabled={(next) => setField("max_wins_paid_enabled", next)}
                    onUnlimited={(next) => setField("max_wins_paid_unlimited", next)}
                  />
                </Field>
                <Field id="arena-win-max-wins-funded" label={chrome.max_wins_funded_label || ""}>
                  <Input
                    id="arena-win-max-wins-funded"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    disabled={limitInputLocked(
                      formBusy,
                      form.max_wins_funded_enabled,
                      form.max_wins_funded_unlimited,
                    )}
                    placeholder={
                      form.max_wins_funded_unlimited ? chrome.unlimited_placeholder : undefined
                    }
                    value={String(form.max_wins_funded_free)}
                    onChange={(e) => setIntField("max_wins_funded_free", e.target.value)}
                  />
                  <SafetyLimitControls
                    id="arena-win-max-wins-funded"
                    enabled={form.max_wins_funded_enabled}
                    unlimited={form.max_wins_funded_unlimited}
                    onLabel={chrome.brake_on_label || ""}
                    unlimitedLabel={chrome.unlimited_label || ""}
                    disabled={formBusy}
                    onEnabled={(next) => setField("max_wins_funded_enabled", next)}
                    onUnlimited={(next) => setField("max_wins_funded_unlimited", next)}
                  />
                </Field>
                <Field
                  id="arena-win-max-wins-showcase"
                  label={chrome.max_wins_showcase_label || ""}
                >
                  <Input
                    id="arena-win-max-wins-showcase"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    disabled={limitInputLocked(
                      formBusy,
                      form.max_wins_showcase_enabled,
                      form.max_wins_showcase_unlimited,
                    )}
                    placeholder={
                      form.max_wins_showcase_unlimited ? chrome.unlimited_placeholder : undefined
                    }
                    value={String(form.max_wins_showcase_free)}
                    onChange={(e) => setIntField("max_wins_showcase_free", e.target.value)}
                  />
                  <SafetyLimitControls
                    id="arena-win-max-wins-showcase"
                    enabled={form.max_wins_showcase_enabled}
                    unlimited={form.max_wins_showcase_unlimited}
                    onLabel={chrome.brake_on_label || ""}
                    unlimitedLabel={chrome.unlimited_label || ""}
                    disabled={formBusy}
                    onEnabled={(next) => setField("max_wins_showcase_enabled", next)}
                    onUnlimited={(next) => setField("max_wins_showcase_unlimited", next)}
                  />
                </Field>
                {(
                  [
                    [
                      "max_reward_paid_usd",
                      chrome.max_reward_paid_usd_label,
                      "arena-win-max-paid-usd",
                    ],
                    [
                      "max_reward_paid_etb",
                      chrome.max_reward_paid_etb_label,
                      "arena-win-max-paid-etb",
                    ],
                    [
                      "max_reward_funded_usd",
                      chrome.max_reward_funded_usd_label,
                      "arena-win-max-funded-usd",
                    ],
                    [
                      "max_reward_funded_etb",
                      chrome.max_reward_funded_etb_label,
                      "arena-win-max-funded-etb",
                    ],
                    [
                      "max_reward_showcase_usd",
                      chrome.max_reward_showcase_usd_label,
                      "arena-win-max-showcase-usd",
                    ],
                    [
                      "max_reward_showcase_etb",
                      chrome.max_reward_showcase_etb_label,
                      "arena-win-max-showcase-etb",
                    ],
                  ] as const
                ).map(([key, label, id]) => {
                  const enabledKey = `${key}_enabled` as keyof ArenaWinRewardSettings;
                  const unlimitedKey = `${key}_unlimited` as keyof ArenaWinRewardSettings;
                  const enabled = form[enabledKey] === true;
                  const unlimited = form[unlimitedKey] === true;
                  return (
                    <Field key={key} id={id} label={label || ""}>
                      <AmountInput
                        id={id}
                        value={form[key]}
                        disabled={limitInputLocked(formBusy, enabled, unlimited)}
                        placeholder={unlimited ? chrome.unlimited_placeholder : undefined}
                        onValueChange={(next) => setField(key, next)}
                      />
                      <SafetyLimitControls
                        id={id}
                        enabled={enabled}
                        unlimited={unlimited}
                        onLabel={chrome.brake_on_label || ""}
                        unlimitedLabel={chrome.unlimited_label || ""}
                        disabled={formBusy}
                        onEnabled={(next) => setField(enabledKey, next as never)}
                        onUnlimited={(next) => setField(unlimitedKey, next as never)}
                      />
                    </Field>
                  );
                })}
                <PodiumSelect
                  id="arena-win-podium"
                  label={chrome.podium_label || ""}
                  value={form.podium_rule}
                  also={chrome.podium_also || ""}
                  prizeOnly={chrome.podium_prize_only || ""}
                  noShare={chrome.podium_no_share || ""}
                  disabled={formBusy}
                  onValueChange={(v) => setField("podium_rule", v)}
                />
                <PodiumSelect
                  id="arena-win-podium-paid"
                  label={chrome.podium_paid_label || ""}
                  value={form.podium_paid}
                  also={chrome.podium_also || ""}
                  prizeOnly={chrome.podium_prize_only || ""}
                  noShare={chrome.podium_no_share || ""}
                  disabled={formBusy}
                  onValueChange={(v) => setField("podium_paid", v)}
                />
                <PodiumSelect
                  id="arena-win-podium-funded"
                  label={chrome.podium_funded_label || ""}
                  value={form.podium_funded_free}
                  also={chrome.podium_also || ""}
                  prizeOnly={chrome.podium_prize_only || ""}
                  noShare={chrome.podium_no_share || ""}
                  disabled={formBusy}
                  onValueChange={(v) => setField("podium_funded_free", v)}
                />
                <PodiumSelect
                  id="arena-win-podium-showcase"
                  label={chrome.podium_showcase_label || ""}
                  value={form.podium_showcase_free}
                  also={chrome.podium_also || ""}
                  prizeOnly={chrome.podium_prize_only || ""}
                  noShare={chrome.podium_no_share || ""}
                  disabled={formBusy}
                  onValueChange={(v) => setField("podium_showcase_free", v)}
                />
              </div>
            </>
          ) : null}
          {tab === "safety" ? (
            <div className={formGrid}>
              <Field id="arena-win-same-opponent" label={chrome.same_opponent_label || ""}>
                <Input
                  id="arena-win-same-opponent"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  disabled={limitInputLocked(
                    formBusy,
                    form.same_opponent_enabled,
                    form.same_opponent_unlimited,
                  )}
                  placeholder={
                    form.same_opponent_unlimited ? chrome.unlimited_placeholder : undefined
                  }
                  value={String(form.same_opponent_paid_win_limit)}
                  onChange={(e) => setIntField("same_opponent_paid_win_limit", e.target.value)}
                />
                <SafetyLimitControls
                  id="arena-win-same-opponent"
                  enabled={form.same_opponent_enabled}
                  unlimited={form.same_opponent_unlimited}
                  onLabel={chrome.brake_on_label || ""}
                  unlimitedLabel={chrome.unlimited_label || ""}
                  disabled={formBusy}
                  onEnabled={(next) => setField("same_opponent_enabled", next)}
                  onUnlimited={(next) => setField("same_opponent_unlimited", next)}
                />
              </Field>
              <Field id="arena-win-min-moves" label={chrome.min_moves_label || ""}>
                <Input
                  id="arena-win-min-moves"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  disabled={limitInputLocked(
                    formBusy,
                    form.min_moves_enabled,
                    form.min_moves_unlimited,
                  )}
                  placeholder={form.min_moves_unlimited ? chrome.unlimited_placeholder : undefined}
                  value={String(form.min_moves)}
                  onChange={(e) => setIntField("min_moves", e.target.value)}
                />
                <SafetyLimitControls
                  id="arena-win-min-moves"
                  enabled={form.min_moves_enabled}
                  unlimited={form.min_moves_unlimited}
                  onLabel={chrome.brake_on_label || ""}
                  unlimitedLabel={chrome.unlimited_label || ""}
                  disabled={formBusy}
                  onEnabled={(next) => setField("min_moves_enabled", next)}
                  onUnlimited={(next) => setField("min_moves_unlimited", next)}
                />
              </Field>
              <CheckRow
                id="arena-win-forfeit"
                checked={form.count_forfeit_wins}
                label={chrome.forfeit_label || ""}
                disabled={formBusy}
                onCheckedChange={(next) => setField("count_forfeit_wins", next)}
              />
            </div>
          ) : null}
          <Button
            type="button"
            variant="gold"
            isLoading={formBusy}
            pendingLabel={savePending}
            disabled={formBusy}
            onClick={() => save.mutate(form)}
          >
            {chrome.save_action}
          </Button>
        </div>
      ) : null}

      {tab === "copy" ? (
        <div className={formCard}>
          <div className={formGrid}>
            {Object.keys(copy)
              .filter((k) => k !== "source")
              .map((k) => (
                <Field
                  key={k}
                  id={`arena-win-copy-${k}`}
                  label={(chrome[`copy_label_${k}`] || "").trim()}
                >
                  <Input
                    id={`arena-win-copy-${k}`}
                    value={copy[k] || ""}
                    disabled={copyBusy}
                    onChange={(e) => setCopy((prev) => ({ ...prev, [k]: e.target.value }))}
                  />
                </Field>
              ))}
          </div>
          <Button
            type="button"
            variant="gold"
            isLoading={copyBusy}
            pendingLabel={copySavePending}
            disabled={copyBusy}
            onClick={() => saveChrome.mutate(copy)}
          >
            {chrome.copy_save_action}
          </Button>
        </div>
      ) : null}

      {tab === "progress" ? (
        <div className={formCard}>
          <div className={formGrid}>
            <Field id="arena-win-progress-user" label={chrome.progress_user_label || ""}>
              <Input
                id="arena-win-progress-user"
                value={userId}
                disabled={progressLoading}
                onChange={(e) => setUserId(e.target.value)}
              />
            </Field>
            <div className="flex items-end">
              <Button
                type="button"
                variant="gold"
                isLoading={progressLoading}
                pendingLabel={progressPending}
                disabled={progressLoading}
                onClick={async () => {
                  setProgressLoading(true);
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
                  } finally {
                    setProgressLoading(false);
                  }
                }}
              >
                {chrome.progress_load_action}
              </Button>
            </div>
          </div>
          {progress?.summary ? (
            <div className={formGrid}>
              <p className="text-sm">
                {chrome.progress_account_label} {progress.summary.account_wins ?? 0} /{" "}
                {progress.summary.account_unlock_wins ?? 0}
              </p>
              <p className="text-sm">
                {chrome.progress_cup_label} {(progress.summary.cup_title || "").trim()}{" "}
                {progress.summary.cup_wins ?? 0} / {progress.summary.cup_gate_wins ?? 0}
              </p>
              <p className="text-sm">
                {chrome.progress_pending_label}{" "}
                {Number(progress.summary.pending_settle_amount ?? 0).toFixed(2)}{" "}
                {(progress.summary.currency || "").trim()}
              </p>
              <p className="text-sm">
                {chrome.progress_settled_label}{" "}
                {Number(progress.summary.settled_amount ?? 0).toFixed(2)}{" "}
                {(progress.summary.currency || "").trim()}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "payouts" ? (
        <div className="space-y-4">
          <Button
            type="button"
            variant="gold"
            isLoading={settle.isPending}
            pendingLabel={settlePending}
            disabled={settle.isPending}
            onClick={() => settle.mutate()}
          >
            {chrome.settle_action}
          </Button>
          {payouts.isLoading || (payouts.isPending && !payouts.data) ? (
            <>
              <FilterBarSkeleton count={2} />
              <OpsDataTableSkeleton columns={7} rows={6} />
            </>
          ) : payouts.isError ? (
            <p className="text-sm text-[var(--dama-danger)]">{chrome.load_failed}</p>
          ) : pageSize < 1 ? (
            <p className="text-sm text-[var(--dama-danger)]">{chrome.load_failed}</p>
          ) : (
            <>
              <AdminFilterBar
                filters={[
                  {
                    kind: "search",
                    id: "admin-arena-win-rewards-search",
                    label: (chrome.search_label || "").trim(),
                    value: searchDraft,
                    onChange: setSearchDraft,
                    placeholder: (chrome.search_placeholder || "").trim() || undefined,
                  },
                  {
                    kind: "select",
                    id: "admin-arena-win-rewards-status",
                    label: (chrome.col_status || "").trim(),
                    value: statusFilter,
                    onChange: setStatusFilter,
                    allLabel: (chrome.filter_all_label || "").trim() || undefined,
                    options: [
                      { value: "pending", label: (chrome.status_pending_label || "").trim() },
                      { value: "settled", label: (chrome.status_settled_label || "").trim() },
                      { value: "failed", label: (chrome.status_failed_label || "").trim() },
                      { value: "skipped", label: (chrome.status_skipped_label || "").trim() },
                    ].filter((o) => Boolean(o.label)),
                  },
                ]}
              />
              <OpsDataTable
                columns={columns}
                data={payoutRows}
                getRowId={(row) => row.id}
                isFetching={softFetching}
                meta={payouts.data?.meta}
                onPage={(next) => setSkip(next)}
                pageDisabled={softFetching || settle.isPending}
                pageInputId="admin-arena-win-rewards-skip"
                empty={
                  emptyLabel ? (
                    <p className="py-8 text-center text-sm text-[var(--dama-muted)]">
                      {emptyLabel}
                    </p>
                  ) : undefined
                }
              />
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
