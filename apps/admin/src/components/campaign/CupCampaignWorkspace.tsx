"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { KpiCard } from "@/components/ui/kpi-card";
import { authHeaders, restClient } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Campaign = {
  enabled?: boolean;
  sponsor_name?: string;
  sponsor_logo_url?: string;
  sponsor_user_id?: string;
  sponsor_message?: string;
  post_game_note?: string;
  points_enabled?: boolean;
  points_name?: string;
  points_symbol?: string;
  points_per_win?: number;
  points_for_finish?: number;
  points_for_invite?: number;
  min_moves?: number | null;
  daily_win_cap?: number | null;
  same_opponent_cap?: number | null;
  daily_points_cap?: number | null;
  lifetime_points_cap?: number | null;
  welcome_back_enabled?: boolean;
  welcome_back_idle_days?: number | null;
  welcome_back_multiplier?: number | null;
  claim_cap_per_player?: number | null;
};

type Offer = {
  id?: string;
  title: string;
  description?: string;
  offer_type: string;
  percent_off?: number | null;
  amount_off?: number | null;
  min_spend?: number | null;
  points_cost?: number | null;
  milestone_wins?: number | null;
  expiry_days?: number | null;
  total_cap?: number | null;
  one_per_player?: boolean;
  claim_note?: string;
  active?: boolean;
};

type Pass = {
  id: string;
  code: string;
  status: string;
  title?: string;
  user_id?: string;
};

type ManagePayload = {
  chrome?: Chrome;
  campaign?: Campaign | null;
  offers?: Offer[];
  passes?: Pass[];
  insights?: Record<string, number>;
  flash?: {
    id: string;
    title: string;
    multiplier: number;
    starts_at?: string | null;
    ends_at?: string | null;
    weekdays?: number[];
    active?: boolean;
  }[];
  members?: {
    user_id: string;
    username?: string;
    wins?: number;
    invites?: number;
    points_balance?: number;
  }[];
  invites?: {
    inviter_id: string;
    inviter_username?: string;
    invitee_id: string;
    invitee_username?: string;
  }[];
  ledger?: {
    user_id: string;
    username?: string;
    source?: string;
    source_id?: string;
    points?: number;
  }[];
  platform_enabled?: boolean;
};

const REQUIRED = [
  "setup_title",
  "save_action",
  "redeem_title",
  "redeem_lookup",
  "redeem_confirm",
  "sponsor_name_label",
  "offer_title_label",
  "kpi_joined",
  "kpi_leads",
  "kpi_customers",
  "tab_setup",
  "tab_offers",
  "tab_passes",
  "tab_report",
  "meta_separator",
] as const;

function chromeReady(chrome: Chrome | undefined): boolean {
  if (!chrome) return false;
  return REQUIRED.every((key) => (chrome[key] || "").trim() !== "");
}

function numOrNull(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function pointsRate(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function joinMeta(chrome: Chrome | undefined, parts: Array<string | undefined>): string {
  const clean = parts.map((part) => (part || "").trim()).filter(Boolean);
  const sep = label(chrome, "meta_separator");
  if (!sep) return "";
  return clean.join(sep);
}

function passStatusLabel(chrome: Chrome | undefined, status: string | undefined): string {
  const raw = (status || "").trim();
  if (raw === "used") return label(chrome, "pass_used");
  if (raw === "expired") return label(chrome, "pass_expired");
  if (raw === "active") return label(chrome, "pass_active");
  return "";
}

function toLocalInput(iso?: string | null): string {
  const raw = (iso || "").trim();
  if (!raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

export function CupCampaignWorkspace({
  token,
  entityKind,
  entityId,
}: {
  token?: string | null;
  entityKind: "tournament" | "event";
  entityId: string;
}) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["cup-campaign-manage", token ?? "", entityKind, entityId],
    enabled: Boolean(token) && Boolean(entityId),
    queryFn: async () => {
      const { data } = await restClient.get<ManagePayload>(
        `/cup-campaigns/${entityKind}/${entityId}/manage`,
        { headers: authHeaders(token) },
      );
      return data;
    },
  });

  const chrome = query.data?.chrome;
  const campaign = query.data?.campaign;
  const [draft, setDraft] = useState<Campaign>({});
  const [offer, setOffer] = useState<Offer>({
    title: "",
    offer_type: "",
    one_per_player: true,
    active: true,
  });
  const [tab, setTab] = useState("setup");
  const [code, setCode] = useState("");
  const [lookup, setLookup] = useState<Pass | null>(null);
  const [flashId, setFlashId] = useState("");
  const [flashTitle, setFlashTitle] = useState("");
  const [flashMult, setFlashMult] = useState("");
  const [flashStart, setFlashStart] = useState("");
  const [flashEnd, setFlashEnd] = useState("");
  const [flashDays, setFlashDays] = useState<number[]>([]);
  const [flashActive, setFlashActive] = useState(true);
  const [reverseReason, setReverseReason] = useState("");
  const [adjustUser, setAdjustUser] = useState("");
  const [adjustDelta, setAdjustDelta] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const form = useMemo(() => ({ ...(campaign || {}), ...draft }), [campaign, draft]);
  const quote = useQuery({
    queryKey: [
      "cup-campaign-prize-quote",
      token ?? "",
      entityKind,
      entityId,
      form.sponsor_user_id ?? "",
      Boolean(form.enabled),
    ],
    enabled:
      Boolean(token) &&
      entityKind === "tournament" &&
      Boolean(form.enabled) &&
      Boolean((form.sponsor_user_id || "").trim()),
    queryFn: async () => {
      const { data } = await restClient.get<{
        enabled?: boolean;
        prize?: number;
        commission_percent?: number;
        commission?: number;
        you_pay?: number;
        players_receive?: number;
        chrome?: Chrome;
      }>("/cup-campaigns/prize-quote", {
        headers: authHeaders(token),
        params: {
          kind: "tournament",
          id: entityId,
          sponsor: (form.sponsor_user_id || "").trim(),
          enabled: "true",
        },
      });
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      await restClient.put(
        `/cup-campaigns/${entityKind}/${entityId}/manage`,
        {
          enabled: Boolean(form.enabled),
          sponsor_name: form.sponsor_name || "",
          sponsor_logo_url: form.sponsor_logo_url || "",
          sponsor_user_id: form.sponsor_user_id || "",
          sponsor_message: form.sponsor_message || "",
          post_game_note: form.post_game_note || "",
          points_enabled: Boolean(form.points_enabled),
          points_name: form.points_name || "",
          points_symbol: form.points_symbol || "",
          points_per_win: pointsRate(form.points_per_win),
          points_for_finish: pointsRate(form.points_for_finish),
          points_for_invite: pointsRate(form.points_for_invite),
          min_moves: form.min_moves ?? null,
          daily_win_cap: form.daily_win_cap ?? null,
          same_opponent_cap: form.same_opponent_cap ?? null,
          daily_points_cap: form.daily_points_cap ?? null,
          lifetime_points_cap: form.lifetime_points_cap ?? null,
          welcome_back_enabled: Boolean(form.welcome_back_enabled),
          welcome_back_idle_days: form.welcome_back_idle_days ?? null,
          welcome_back_multiplier: form.welcome_back_multiplier ?? null,
          claim_cap_per_player: form.claim_cap_per_player ?? null,
        },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async () => {
      setDraft({});
      await qc.invalidateQueries({ queryKey: ["cup-campaign-manage"] });
      const msg = label(chrome, "saved");
      if (msg) toast.success(msg);
    },
    onError: () => {
      const msg = label(chrome, "save_failed");
      if (msg) toast.error(msg);
    },
  });

  const saveOffer = useMutation({
    mutationFn: async () => {
      await restClient.post(
        `/cup-campaigns/${entityKind}/${entityId}/offers`,
        {
          ...offer,
          one_per_player: offer.one_per_player === true,
          active: offer.active === true,
        },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async () => {
      setOffer({ title: "", offer_type: "", one_per_player: true, active: true });
      await qc.invalidateQueries({ queryKey: ["cup-campaign-manage"] });
    },
    onError: () => {
      const msg = label(chrome, "err_offer_invalid");
      if (msg) toast.error(msg);
    },
  });

  const saveFlash = useMutation({
    mutationFn: async () => {
      await restClient.post(
        `/cup-campaigns/${entityKind}/${entityId}/flash`,
        {
          ...(flashId ? { id: flashId } : {}),
          title: flashTitle,
          multiplier: Number(flashMult),
          active: flashActive,
          weekdays: flashDays,
          starts_at: flashStart.trim() ? new Date(flashStart).toISOString() : null,
          ends_at: flashEnd.trim() ? new Date(flashEnd).toISOString() : null,
        },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async () => {
      setFlashId("");
      setFlashTitle("");
      setFlashMult("");
      setFlashStart("");
      setFlashEnd("");
      setFlashDays([]);
      setFlashActive(true);
      await qc.invalidateQueries({ queryKey: ["cup-campaign-manage"] });
    },
    onError: () => {
      const msg = label(chrome, "save_failed");
      if (msg) toast.error(msg);
    },
  });

  const adjust = useMutation({
    mutationFn: async () => {
      await restClient.post(
        `/cup-campaigns/${entityKind}/${entityId}/adjust`,
        { user_id: adjustUser, delta: Number(adjustDelta), reason: adjustReason },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async () => {
      setAdjustUser("");
      setAdjustDelta("");
      setAdjustReason("");
      await qc.invalidateQueries({ queryKey: ["cup-campaign-manage"] });
    },
    onError: () => {
      const msg = label(chrome, "save_failed");
      if (msg) toast.error(msg);
    },
  });

  if (!chromeReady(chrome) || query.data?.platform_enabled !== true) return null;
  const insights = query.data?.insights || {};
  const kpi = (key: string) => (typeof insights[key] === "number" ? String(insights[key]) : "");
  const showSetup = tab === "setup";
  const showOffers = tab === "offers";
  const showPasses = tab === "passes";
  const showReport = tab === "report";

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {kpi("joined") && label(chrome, "kpi_joined") ? (
          <KpiCard label={label(chrome, "kpi_joined")} value={kpi("joined")} />
        ) : null}
        {kpi("played") && label(chrome, "kpi_played") ? (
          <KpiCard label={label(chrome, "kpi_played")} value={kpi("played")} />
        ) : null}
        {kpi("games") && label(chrome, "kpi_games") ? (
          <KpiCard label={label(chrome, "kpi_games")} value={kpi("games")} />
        ) : null}
        {kpi("leads") && label(chrome, "kpi_leads") ? (
          <KpiCard label={label(chrome, "kpi_leads")} value={kpi("leads")} />
        ) : null}
        {kpi("unlocked") && label(chrome, "kpi_unlocked") ? (
          <KpiCard label={label(chrome, "kpi_unlocked")} value={kpi("unlocked")} />
        ) : null}
        {kpi("redeemed") && label(chrome, "kpi_redeemed") ? (
          <KpiCard label={label(chrome, "kpi_redeemed")} value={kpi("redeemed")} />
        ) : null}
        {kpi("customers") && label(chrome, "kpi_customers") ? (
          <KpiCard label={label(chrome, "kpi_customers")} value={kpi("customers")} />
        ) : null}
        {kpi("remaining") && label(chrome, "kpi_remaining") ? (
          <KpiCard label={label(chrome, "kpi_remaining")} value={kpi("remaining")} />
        ) : null}
        {kpi("active_passes") && label(chrome, "kpi_active_passes") ? (
          <KpiCard label={label(chrome, "kpi_active_passes")} value={kpi("active_passes")} />
        ) : null}
        {kpi("campaign_players") && label(chrome, "kpi_campaign_players") ? (
          <KpiCard label={label(chrome, "kpi_campaign_players")} value={kpi("campaign_players")} />
        ) : null}
      </div>
      {
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["setup", "tab_setup"],
              ["offers", "tab_offers"],
              ["passes", "tab_passes"],
              ["report", "tab_report"],
            ] as const
          ).map(([id, key]) => (
            <Button
              key={id}
              size="sm"
              variant={tab === id ? "default" : "outline"}
              onClick={() => setTab(id)}
            >
              {label(chrome, key)}
            </Button>
          ))}
        </div>
      }

      {showSetup ? (
        <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
          <h2 className="text-lg font-semibold">{label(chrome, "setup_title")}</h2>
          <label htmlFor="camp-enabled" className="flex items-center gap-2 text-sm">
            <Checkbox
              id="camp-enabled"
              checked={Boolean(form.enabled)}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, enabled: v === true }))}
            />
            {label(chrome, "setup_enabled")}
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <Field id="camp-sponsor" label={label(chrome, "sponsor_name_label")}>
              <Input
                id="camp-sponsor"
                value={form.sponsor_name || ""}
                onChange={(e) => setDraft((d) => ({ ...d, sponsor_name: e.target.value }))}
              />
            </Field>
            <Field id="camp-logo" label={label(chrome, "sponsor_logo_label")}>
              <Input
                id="camp-logo"
                value={form.sponsor_logo_url || ""}
                onChange={(e) => setDraft((d) => ({ ...d, sponsor_logo_url: e.target.value }))}
              />
            </Field>
            <Field id="camp-sponsor-user" label={label(chrome, "sponsor_user_label")}>
              <Input
                id="camp-sponsor-user"
                value={form.sponsor_user_id || ""}
                onChange={(e) => setDraft((d) => ({ ...d, sponsor_user_id: e.target.value }))}
              />
            </Field>
            <Field id="camp-message" label={label(chrome, "sponsor_message_label")}>
              <Input
                id="camp-message"
                value={form.sponsor_message || ""}
                onChange={(e) => setDraft((d) => ({ ...d, sponsor_message: e.target.value }))}
              />
            </Field>
            <Field id="camp-note" label={label(chrome, "post_game_note_label")}>
              <Input
                id="camp-note"
                value={form.post_game_note || ""}
                onChange={(e) => setDraft((d) => ({ ...d, post_game_note: e.target.value }))}
              />
            </Field>
          </div>
          <label htmlFor="camp-points" className="flex items-center gap-2 text-sm">
            <Checkbox
              id="camp-points"
              checked={Boolean(form.points_enabled)}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, points_enabled: v === true }))}
            />
            {label(chrome, "points_enabled_label")}
          </label>
          <div className="grid gap-3 md:grid-cols-3">
            <Field id="camp-points-name" label={label(chrome, "points_name_label")}>
              <Input
                id="camp-points-name"
                value={form.points_name || ""}
                onChange={(e) => setDraft((d) => ({ ...d, points_name: e.target.value }))}
              />
            </Field>
            <Field id="camp-points-symbol" label={label(chrome, "points_symbol_label")}>
              <Input
                id="camp-points-symbol"
                value={form.points_symbol || ""}
                onChange={(e) => setDraft((d) => ({ ...d, points_symbol: e.target.value }))}
              />
            </Field>
            <Field id="camp-points-win" label={label(chrome, "points_per_win_label")}>
              <Input
                id="camp-points-win"
                value={typeof form.points_per_win === "number" ? String(form.points_per_win) : ""}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    points_per_win: numOrNull(e.target.value) ?? undefined,
                  }))
                }
              />
            </Field>
            <Field id="camp-points-finish" label={label(chrome, "points_for_finish_label")}>
              <Input
                id="camp-points-finish"
                value={
                  typeof form.points_for_finish === "number" ? String(form.points_for_finish) : ""
                }
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    points_for_finish: numOrNull(e.target.value) ?? undefined,
                  }))
                }
              />
            </Field>
            <Field id="camp-points-invite" label={label(chrome, "points_for_invite_label")}>
              <Input
                id="camp-points-invite"
                value={
                  typeof form.points_for_invite === "number" ? String(form.points_for_invite) : ""
                }
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    points_for_invite: numOrNull(e.target.value) ?? undefined,
                  }))
                }
              />
            </Field>
            <Field id="camp-min-moves" label={label(chrome, "min_moves_label")}>
              <Input
                id="camp-min-moves"
                value={form.min_moves == null ? "" : String(form.min_moves)}
                onChange={(e) => setDraft((d) => ({ ...d, min_moves: numOrNull(e.target.value) }))}
              />
            </Field>
            <Field id="camp-daily-win" label={label(chrome, "daily_win_cap_label")}>
              <Input
                id="camp-daily-win"
                value={form.daily_win_cap == null ? "" : String(form.daily_win_cap)}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, daily_win_cap: numOrNull(e.target.value) }))
                }
              />
            </Field>
            <Field id="camp-same-opp" label={label(chrome, "same_opponent_cap_label")}>
              <Input
                id="camp-same-opp"
                value={form.same_opponent_cap == null ? "" : String(form.same_opponent_cap)}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, same_opponent_cap: numOrNull(e.target.value) }))
                }
              />
            </Field>
            <Field id="camp-daily-pts" label={label(chrome, "daily_points_cap_label")}>
              <Input
                id="camp-daily-pts"
                value={form.daily_points_cap == null ? "" : String(form.daily_points_cap)}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, daily_points_cap: numOrNull(e.target.value) }))
                }
              />
            </Field>
            <Field id="camp-life-pts" label={label(chrome, "lifetime_points_cap_label")}>
              <Input
                id="camp-life-pts"
                value={form.lifetime_points_cap == null ? "" : String(form.lifetime_points_cap)}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, lifetime_points_cap: numOrNull(e.target.value) }))
                }
              />
            </Field>
            <Field id="camp-claim-cap" label={label(chrome, "claim_cap_label")}>
              <Input
                id="camp-claim-cap"
                value={form.claim_cap_per_player == null ? "" : String(form.claim_cap_per_player)}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, claim_cap_per_player: numOrNull(e.target.value) }))
                }
              />
            </Field>
          </div>
          <label htmlFor="camp-welcome" className="flex items-center gap-2 text-sm">
            <Checkbox
              id="camp-welcome"
              checked={Boolean(form.welcome_back_enabled)}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, welcome_back_enabled: v === true }))}
            />
            {label(chrome, "welcome_back_label")}
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <Field id="camp-wb-days" label={label(chrome, "welcome_back_idle_label")}>
              <Input
                id="camp-wb-days"
                value={
                  form.welcome_back_idle_days == null ? "" : String(form.welcome_back_idle_days)
                }
                onChange={(e) =>
                  setDraft((d) => ({ ...d, welcome_back_idle_days: numOrNull(e.target.value) }))
                }
              />
            </Field>
            <Field id="camp-wb-mult" label={label(chrome, "welcome_back_multiplier_label")}>
              <Input
                id="camp-wb-mult"
                value={
                  form.welcome_back_multiplier == null ? "" : String(form.welcome_back_multiplier)
                }
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    welcome_back_multiplier: e.target.value.trim() ? Number(e.target.value) : null,
                  }))
                }
              />
            </Field>
          </div>
          {quote.data?.enabled === true &&
          label(quote.data.chrome, "prize_quote_prize") &&
          label(quote.data.chrome, "prize_quote_commission_fmt") &&
          label(quote.data.chrome, "prize_quote_pay") &&
          label(quote.data.chrome, "prize_quote_players") ? (
            <div className="space-y-1 text-xs text-[var(--dama-muted)]">
              <p>
                {joinMeta(quote.data.chrome, [
                  label(quote.data.chrome, "prize_quote_prize"),
                  String(quote.data.prize ?? ""),
                ])}
              </p>
              <p>
                {joinMeta(quote.data.chrome, [
                  label(quote.data.chrome, "prize_quote_commission_fmt").replaceAll(
                    "{percent}",
                    String(quote.data.commission_percent ?? ""),
                  ),
                  String(quote.data.commission ?? ""),
                ])}
              </p>
              <p>
                {joinMeta(quote.data.chrome, [
                  label(quote.data.chrome, "prize_quote_pay"),
                  String(quote.data.you_pay ?? ""),
                ])}
              </p>
              <p>
                {joinMeta(quote.data.chrome, [
                  label(quote.data.chrome, "prize_quote_players"),
                  String(quote.data.players_receive ?? ""),
                ])}
              </p>
            </div>
          ) : null}
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {label(chrome, "save_action")}
          </Button>
        </section>
      ) : null}

      {showOffers ? (
        <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
          <h2 className="text-lg font-semibold">{label(chrome, "offers_title")}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Field id="offer-title" label={label(chrome, "offer_title_label")}>
              <Input
                id="offer-title"
                value={offer.title}
                onChange={(e) => setOffer((o) => ({ ...o, title: e.target.value }))}
              />
            </Field>
            {label(chrome, "offer_description_label") ? (
              <Field id="offer-description" label={label(chrome, "offer_description_label")}>
                <Input
                  id="offer-description"
                  value={offer.description || ""}
                  onChange={(e) => setOffer((o) => ({ ...o, description: e.target.value }))}
                />
              </Field>
            ) : null}
            <Field id="offer-type" label={label(chrome, "offer_type_label")}>
              <select
                id="offer-type"
                className="h-10 w-full rounded-md border border-[var(--dama-border)] bg-transparent px-3 text-sm"
                value={offer.offer_type}
                onChange={(e) => setOffer((o) => ({ ...o, offer_type: e.target.value }))}
              >
                <option value="">{label(chrome, "offer_type_label")}</option>
                <option value="percent_off">{label(chrome, "offer_type_percent")}</option>
                <option value="fixed_off">{label(chrome, "offer_type_fixed")}</option>
                <option value="free_item">{label(chrome, "offer_type_free")}</option>
                <option value="perk">{label(chrome, "offer_type_perk")}</option>
              </select>
            </Field>
            <Field id="offer-wins" label={label(chrome, "offer_milestone_label")}>
              <Input
                id="offer-wins"
                value={offer.milestone_wins == null ? "" : String(offer.milestone_wins)}
                onChange={(e) =>
                  setOffer((o) => ({ ...o, milestone_wins: numOrNull(e.target.value) }))
                }
              />
            </Field>
            <Field id="offer-cost" label={label(chrome, "offer_points_cost_label")}>
              <Input
                id="offer-cost"
                value={offer.points_cost == null ? "" : String(offer.points_cost)}
                onChange={(e) =>
                  setOffer((o) => ({ ...o, points_cost: numOrNull(e.target.value) }))
                }
              />
            </Field>
            <Field id="offer-pct" label={label(chrome, "offer_percent_label")}>
              <Input
                id="offer-pct"
                value={offer.percent_off == null ? "" : String(offer.percent_off)}
                onChange={(e) =>
                  setOffer((o) => ({ ...o, percent_off: numOrNull(e.target.value) }))
                }
              />
            </Field>
            <Field id="offer-amt" label={label(chrome, "offer_amount_label")}>
              <Input
                id="offer-amt"
                value={offer.amount_off == null ? "" : String(offer.amount_off)}
                onChange={(e) => setOffer((o) => ({ ...o, amount_off: numOrNull(e.target.value) }))}
              />
            </Field>
            <Field id="offer-min" label={label(chrome, "offer_min_spend_label")}>
              <Input
                id="offer-min"
                value={offer.min_spend == null ? "" : String(offer.min_spend)}
                onChange={(e) => setOffer((o) => ({ ...o, min_spend: numOrNull(e.target.value) }))}
              />
            </Field>
            <Field id="offer-exp" label={label(chrome, "offer_expiry_label")}>
              <Input
                id="offer-exp"
                value={offer.expiry_days == null ? "" : String(offer.expiry_days)}
                onChange={(e) =>
                  setOffer((o) => ({ ...o, expiry_days: numOrNull(e.target.value) }))
                }
              />
            </Field>
            <Field id="offer-cap" label={label(chrome, "offer_cap_label")}>
              <Input
                id="offer-cap"
                value={offer.total_cap == null ? "" : String(offer.total_cap)}
                onChange={(e) => setOffer((o) => ({ ...o, total_cap: numOrNull(e.target.value) }))}
              />
            </Field>
            <Field id="offer-note" label={label(chrome, "offer_note_label")}>
              <Input
                id="offer-note"
                value={offer.claim_note || ""}
                onChange={(e) => setOffer((o) => ({ ...o, claim_note: e.target.value }))}
              />
            </Field>
          </div>
          <label htmlFor="offer-once" className="flex items-center gap-2 text-sm">
            <Checkbox
              id="offer-once"
              checked={offer.one_per_player === true}
              onCheckedChange={(v) => setOffer((o) => ({ ...o, one_per_player: v === true }))}
            />
            {label(chrome, "offer_once_label")}
          </label>
          {label(chrome, "offer_active_label") ? (
            <label htmlFor="offer-active" className="flex items-center gap-2 text-sm">
              <Checkbox
                id="offer-active"
                checked={offer.active === true}
                onCheckedChange={(v) => setOffer((o) => ({ ...o, active: v === true }))}
              />
              {label(chrome, "offer_active_label")}
            </label>
          ) : null}
          <Button
            onClick={() => saveOffer.mutate()}
            disabled={saveOffer.isPending || !offer.offer_type.trim()}
          >
            {label(chrome, "save_action")}
          </Button>
          <ul className="space-y-2">
            {(query.data?.offers || []).map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="w-full rounded-md border border-[var(--dama-border)] px-3 py-2 text-left text-sm"
                  onClick={() =>
                    setOffer({
                      id: row.id,
                      title: row.title,
                      description: row.description,
                      offer_type: row.offer_type,
                      percent_off: row.percent_off,
                      amount_off: row.amount_off,
                      min_spend: row.min_spend,
                      points_cost: row.points_cost,
                      milestone_wins: row.milestone_wins,
                      expiry_days: row.expiry_days,
                      total_cap: row.total_cap,
                      one_per_player: row.one_per_player === true,
                      claim_note: row.claim_note,
                      active: row.active === true,
                    })
                  }
                >
                  {joinMeta(chrome, [
                    row.title,
                    row.active === true && label(chrome, "offer_active_label")
                      ? label(chrome, "offer_active_label")
                      : "",
                  ])}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {showSetup ? (
        <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
          <h2 className="text-lg font-semibold">{label(chrome, "flash_title")}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Field id="flash-title" label={label(chrome, "flash_name_label")}>
              <Input
                id="flash-title"
                value={flashTitle}
                onChange={(e) => setFlashTitle(e.target.value)}
              />
            </Field>
            <Field id="flash-mult" label={label(chrome, "flash_multiplier_label")}>
              <Input
                id="flash-mult"
                value={flashMult}
                onChange={(e) => setFlashMult(e.target.value)}
              />
            </Field>
            {label(chrome, "flash_start_label") ? (
              <Field id="flash-start" label={label(chrome, "flash_start_label")}>
                <Input
                  id="flash-start"
                  type="datetime-local"
                  value={flashStart}
                  onChange={(e) => setFlashStart(e.target.value)}
                />
              </Field>
            ) : null}
            {label(chrome, "flash_end_label") ? (
              <Field id="flash-end" label={label(chrome, "flash_end_label")}>
                <Input
                  id="flash-end"
                  type="datetime-local"
                  value={flashEnd}
                  onChange={(e) => setFlashEnd(e.target.value)}
                />
              </Field>
            ) : null}
          </div>
          {label(chrome, "flash_weekdays_label") ? (
            <div className="space-y-2">
              <p className="text-sm">{label(chrome, "flash_weekdays_label")}</p>
              <div className="flex flex-wrap gap-2">
                {[
                  ["flash_day_sun", 0],
                  ["flash_day_mon", 1],
                  ["flash_day_tue", 2],
                  ["flash_day_wed", 3],
                  ["flash_day_thu", 4],
                  ["flash_day_fri", 5],
                  ["flash_day_sat", 6],
                ].map(([key, day]) => (
                  <label
                    key={String(day)}
                    htmlFor={`flash-day-${day}`}
                    className="flex items-center gap-1 text-xs"
                  >
                    <Checkbox
                      id={`flash-day-${day}`}
                      checked={flashDays.includes(Number(day))}
                      onCheckedChange={(v) =>
                        setFlashDays((cur) =>
                          v === true ? [...cur, Number(day)] : cur.filter((d) => d !== Number(day)),
                        )
                      }
                    />
                    {label(chrome, String(key))}
                  </label>
                ))}
              </div>
            </div>
          ) : null}
          {label(chrome, "flash_active_label") ? (
            <label htmlFor="flash-active" className="flex items-center gap-2 text-sm">
              <Checkbox
                id="flash-active"
                checked={flashActive}
                onCheckedChange={(v) => setFlashActive(v === true)}
              />
              {label(chrome, "flash_active_label")}
            </label>
          ) : null}
          <Button onClick={() => saveFlash.mutate()} disabled={saveFlash.isPending}>
            {label(chrome, "save_action")}
          </Button>
          <ul className="space-y-2">
            {(query.data?.flash || []).map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="w-full rounded-md border border-[var(--dama-border)] px-3 py-2 text-left text-sm"
                  onClick={() => {
                    setFlashId(row.id);
                    setFlashTitle(row.title);
                    setFlashMult(String(row.multiplier));
                    setFlashStart(toLocalInput(row.starts_at));
                    setFlashEnd(toLocalInput(row.ends_at));
                    setFlashDays(Array.isArray(row.weekdays) ? row.weekdays : []);
                    setFlashActive(row.active === true);
                  }}
                >
                  {joinMeta(chrome, [
                    row.title,
                    String(row.multiplier),
                    row.active === true && label(chrome, "flash_active_label")
                      ? label(chrome, "flash_active_label")
                      : "",
                  ])}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {showPasses || showReport ? (
        <>
          {showPasses ? (
            <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
              <h2 className="text-lg font-semibold">{label(chrome, "adjust_action")}</h2>
              <div className="grid gap-3 md:grid-cols-3">
                <Field id="adj-user" label={label(chrome, "adjust_user_label")}>
                  <Input
                    id="adj-user"
                    value={adjustUser}
                    onChange={(e) => setAdjustUser(e.target.value)}
                  />
                </Field>
                <Field id="adj-delta" label={label(chrome, "adjust_delta_label")}>
                  <Input
                    id="adj-delta"
                    value={adjustDelta}
                    onChange={(e) => setAdjustDelta(e.target.value)}
                  />
                </Field>
                <Field id="adj-reason" label={label(chrome, "adjust_reason_label")}>
                  <Input
                    id="adj-reason"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                  />
                </Field>
              </div>
              <Button onClick={() => adjust.mutate()} disabled={adjust.isPending}>
                {label(chrome, "adjust_action")}
              </Button>
            </section>
          ) : null}

          {showPasses ? (
            <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
              <h2 className="text-lg font-semibold">{label(chrome, "redeem_title")}</h2>
              <div className="flex flex-wrap gap-2">
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={label(chrome, "redeem_code_label")}
                />
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      const { data } = await restClient.get<{ pass: Pass }>(
                        "/cup-campaigns/passes/lookup",
                        {
                          headers: authHeaders(token),
                          params: { code },
                        },
                      );
                      setLookup(data.pass);
                    } catch {
                      const msg = label(chrome, "redeem_missing");
                      if (msg) toast.error(msg);
                    }
                  }}
                >
                  {label(chrome, "redeem_lookup")}
                </Button>
                <Button
                  disabled={
                    !lookup ||
                    (lookup.code || "").trim() !== code.trim() ||
                    (lookup.status || "").trim() !== "active"
                  }
                  onClick={async () => {
                    if (
                      !lookup ||
                      (lookup.code || "").trim() !== code.trim() ||
                      (lookup.status || "").trim() !== "active"
                    ) {
                      const msg = label(chrome, "redeem_missing");
                      if (msg) toast.error(msg);
                      return;
                    }
                    try {
                      await restClient.post(
                        "/cup-campaigns/passes/redeem",
                        { code },
                        { headers: authHeaders(token) },
                      );
                      const msg = label(chrome, "redeem_ok");
                      if (msg) toast.success(msg);
                      setLookup(null);
                      await qc.invalidateQueries({ queryKey: ["cup-campaign-manage"] });
                    } catch {
                      const msg = label(chrome, "redeem_used");
                      if (msg) toast.error(msg);
                    }
                  }}
                >
                  {label(chrome, "redeem_confirm")}
                </Button>
                {label(chrome, "expire_action") ? (
                  <Button
                    variant="outline"
                    onClick={async () => {
                      try {
                        await restClient.post(
                          "/cup-campaigns/passes/expire",
                          { code },
                          { headers: authHeaders(token) },
                        );
                        const msg = label(chrome, "expire_ok");
                        if (msg) toast.success(msg);
                        await qc.invalidateQueries({ queryKey: ["cup-campaign-manage"] });
                      } catch {
                        const msg = label(chrome, "redeem_used");
                        if (msg) toast.error(msg);
                      }
                    }}
                  >
                    {label(chrome, "expire_action")}
                  </Button>
                ) : null}
              </div>
              {label(chrome, "reverse_action") ? (
                <div className="flex flex-wrap gap-2">
                  <Input
                    value={reverseReason}
                    onChange={(e) => setReverseReason(e.target.value)}
                    placeholder={label(chrome, "reverse_reason_label")}
                  />
                  <Button
                    variant="outline"
                    disabled={!reverseReason.trim()}
                    onClick={async () => {
                      if (!reverseReason.trim()) return;
                      try {
                        await restClient.post(
                          "/cup-campaigns/passes/reverse",
                          { code, reason: reverseReason },
                          { headers: authHeaders(token) },
                        );
                        const msg = label(chrome, "reverse_ok");
                        if (msg) toast.success(msg);
                        setReverseReason("");
                        await qc.invalidateQueries({ queryKey: ["cup-campaign-manage"] });
                      } catch {
                        const msg = label(chrome, "save_failed");
                        if (msg) toast.error(msg);
                      }
                    }}
                  >
                    {label(chrome, "reverse_action")}
                  </Button>
                </div>
              ) : null}
              {lookup ? (
                <p className="text-sm">
                  {joinMeta(chrome, [
                    lookup.title,
                    passStatusLabel(chrome, lookup.status),
                    lookup.code,
                  ])}
                </p>
              ) : null}
              <ul className="space-y-2">
                {(query.data?.passes || []).map((pass) => (
                  <li
                    key={pass.id}
                    className="rounded-md border border-[var(--dama-border)] px-3 py-2 text-sm"
                  >
                    {joinMeta(chrome, [
                      pass.title,
                      passStatusLabel(chrome, pass.status),
                      pass.code,
                    ])}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {label(chrome, "members_title") ? (
            <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
              <h2 className="text-lg font-semibold">{label(chrome, "members_title")}</h2>
              <ul className="space-y-2">
                {(query.data?.members || []).map((row) => (
                  <li
                    key={row.user_id}
                    className="rounded-md border border-[var(--dama-border)] px-3 py-2 text-sm"
                  >
                    {joinMeta(chrome, [
                      row.username,
                      typeof row.wins === "number" && label(chrome, "member_wins_label")
                        ? joinMeta(chrome, [label(chrome, "member_wins_label"), String(row.wins)])
                        : "",
                      typeof row.points_balance === "number" && label(chrome, "member_points_label")
                        ? joinMeta(chrome, [
                            label(chrome, "member_points_label"),
                            String(row.points_balance),
                          ])
                        : "",
                    ])}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {label(chrome, "invites_title") ? (
            <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
              <h2 className="text-lg font-semibold">{label(chrome, "invites_title")}</h2>
              <ul className="space-y-2">
                {(query.data?.invites || []).map((row) => (
                  <li
                    key={`${row.inviter_id}-${row.invitee_id}`}
                    className="rounded-md border border-[var(--dama-border)] px-3 py-2 text-sm"
                  >
                    {joinMeta(chrome, [row.inviter_username, row.invitee_username])}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {label(chrome, "ledger_title") ? (
            <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
              <h2 className="text-lg font-semibold">{label(chrome, "ledger_title")}</h2>
              <ul className="space-y-2">
                {(query.data?.ledger || []).map((row, idx) => (
                  <li
                    key={`${row.user_id}-${row.source || ""}-${idx}`}
                    className="rounded-md border border-[var(--dama-border)] px-3 py-2 text-sm"
                  >
                    {joinMeta(chrome, [
                      row.username,
                      row.source && label(chrome, "ledger_source_label")
                        ? joinMeta(chrome, [label(chrome, "ledger_source_label"), row.source])
                        : "",
                      typeof row.points === "number" && label(chrome, "ledger_points_label")
                        ? joinMeta(chrome, [
                            label(chrome, "ledger_points_label"),
                            String(row.points),
                          ])
                        : "",
                      row.source === "adjust" ? row.source_id : "",
                    ])}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
