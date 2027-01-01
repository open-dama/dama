"use client";

import { CupCampaignAdjustUserField } from "@/components/campaign/CupCampaignAdjustUserField";
import { CupCampaignCloseoutCard } from "@/components/campaign/CupCampaignCloseoutCard";
import { CupCampaignExpiryField } from "@/components/campaign/CupCampaignExpiryField";
import {
  CampaignDecimalInput,
  CampaignIntegerInput,
} from "@/components/campaign/CupCampaignNumberInputs";
import { CupCampaignPagedTables } from "@/components/campaign/CupCampaignPagedTables";
import { CupCampaignSocialSetup } from "@/components/campaign/CupCampaignSocialSetup";
import { CupCampaignSponsorPayerField } from "@/components/campaign/CupCampaignSponsorPayerField";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DateTimeField } from "@/components/ui/date-time-field";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { KpiCard } from "@/components/ui/kpi-card";
import { MediaDropzone } from "@/components/ui/media-dropzone";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CupCampaignPrizeQuoteSkeleton,
  CupCampaignWorkspaceSkeleton,
  ShimmerBlock,
} from "@/components/ui/shimmer-skeletons";
import { Textarea } from "@/components/ui/textarea";
import { useMediaUploadChromeQuery } from "@/hooks/query/useMediaUploadChromeQuery";
import { authHeaders, restClient } from "@/lib/api";
import { apiRestUrl } from "@/lib/env";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { isMediaUploadChromeReady } from "@/types/media-upload-chrome";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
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
  expiry_minutes?: number | null;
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
  social?: {
    id?: string;
    platform_key: string;
    name: string;
    url: string;
    points?: number | null;
    active?: boolean;
  }[];
  ledger?: {
    user_id: string;
    username?: string;
    source?: string;
    source_id?: string;
    points?: number;
  }[];
  platform_enabled?: boolean;
  entity_kind?: string;
  entity_id?: string;
  entity_title?: string;
  can_set_sponsor_payer?: boolean;
  sponsor_user_name?: string;
};

function expiryMinutesFromOffer(offer: Offer): number | null {
  if (typeof offer.expiry_minutes === "number" && offer.expiry_minutes > 0) {
    return offer.expiry_minutes;
  }
  if (typeof offer.expiry_days === "number" && offer.expiry_days > 0) {
    return offer.expiry_days * 1440;
  }
  return null;
}

const REQUIRED = [
  "setup_title",
  "save_action",
  "redeem_title",
  "redeem_lookup",
  "redeem_confirm",
  "redeem_verify",
  "redeem_scan",
  "redeem_closeout_title",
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

function pointsRate(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function joinMeta(chrome: Chrome | undefined, parts: Array<string | undefined>): string {
  const clean = parts.map((part) => (part || "").trim()).filter(Boolean);
  const sep = label(chrome, "meta_separator");
  if (!sep) return "";
  return clean.join(sep);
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

function blurb(chrome: Chrome | undefined, key: string): string | undefined {
  return label(chrome, key) || undefined;
}

function campaignChromeError(err: unknown, chrome: Chrome | undefined): string {
  if (err && typeof err === "object" && "errorKey" in err) {
    const key = String((err as { errorKey?: string }).errorKey || "").trim();
    if (key) return label(chrome, key);
  }
  if (err instanceof Error) {
    const key = err.message.trim();
    if (key) return label(chrome, key);
  }
  return "";
}

export type CupCampaignOpsPageId = "overview" | "setup" | "social" | "offers" | "passes" | "report";

export function CupCampaignWorkspace({
  token,
  entityKind,
  entityId,
  redeemHref,
  page,
}: {
  token?: string | null;
  entityKind: "tournament" | "event";
  entityId: string;
  redeemHref?: string;
  page?: CupCampaignOpsPageId;
}) {
  const qc = useQueryClient();
  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const mediaUploadChromeQuery = useMediaUploadChromeQuery(Boolean(token));
  const dropzoneChrome = isMediaUploadChromeReady(mediaUploadChromeQuery.data)
    ? mediaUploadChromeQuery.data
    : undefined;
  const query = useQuery({
    queryKey: ["cup-campaign-manage", token ?? "", entityKind, entityId],
    enabled: Boolean(token) && Boolean(entityId),
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<ManagePayload>(
        `/cup-campaigns/${entityKind}/${entityId}/manage`,
        { headers: authHeaders(token) },
      );
      return data;
    },
  });

  const chrome = query.data?.chrome || chromeQuery.data;
  const campaign = query.data?.campaign;
  const [draft, setDraft] = useState<Campaign>({});
  const [offer, setOffer] = useState<Offer>({
    title: "",
    offer_type: "",
    one_per_player: true,
    active: true,
  });
  // Remounts the offer type Select so a reset form shows its placeholder again.
  const [offerFormKey, setOfferFormKey] = useState(0);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabRaw = (searchParams.get("cup_campaign_tab") || "").trim();
  const tab =
    page === "overview" ||
    page === "setup" ||
    page === "social" ||
    page === "offers" ||
    page === "passes" ||
    page === "report"
      ? page
      : tabRaw === "social" || tabRaw === "offers" || tabRaw === "passes" || tabRaw === "report"
        ? tabRaw
        : "setup";
  const setTab = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "setup") params.delete("cup_campaign_tab");
    else params.set("cup_campaign_tab", next);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  const [code, setCode] = useState("");
  const [flashId, setFlashId] = useState("");
  const [flashTitle, setFlashTitle] = useState("");
  const [flashMult, setFlashMult] = useState("");
  const [flashStart, setFlashStart] = useState("");
  const [flashEnd, setFlashEnd] = useState("");
  const [flashDays, setFlashDays] = useState<number[]>([]);
  const [flashActive, setFlashActive] = useState(true);
  const [reverseReason, setReverseReason] = useState("");
  const [expirePending, setExpirePending] = useState(false);
  const [reversePending, setReversePending] = useState(false);
  const [adjustUser, setAdjustUser] = useState("");
  const [adjustUserName, setAdjustUserName] = useState("");
  const [adjustDelta, setAdjustDelta] = useState<number | null>(null);
  const [adjustReason, setAdjustReason] = useState("");
  const [sponsorUserName, setSponsorUserName] = useState("");
  const [pendingOfferId, setPendingOfferId] = useState("");
  const [pendingFlashId, setPendingFlashId] = useState("");
  const [templatesSeededFor, setTemplatesSeededFor] = useState("");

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
    staleTime: 0,
    refetchOnMount: "always",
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
      await invalidateCupCampaign(qc);
      const msg = label(chrome, "saved");
      if (msg) toast.success(msg);
    },
    onError: (err) => {
      const msg = campaignChromeError(err, chrome);
      if (msg) toast.error(msg);
    },
  });

  const saveOffer = useMutation({
    mutationFn: async () => {
      await restClient.post(
        `/cup-campaigns/${entityKind}/${entityId}/offers`,
        {
          ...offer,
          expiry_minutes: offer.expiry_minutes ?? null,
          one_per_player: offer.one_per_player === true,
          active: offer.active === true,
        },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async () => {
      setOffer({ title: "", offer_type: "", one_per_player: true, active: true });
      setOfferFormKey((k) => k + 1);
      await invalidateCupCampaign(qc);
    },
    onError: (err) => {
      const msg = campaignChromeError(err, chrome);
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
      await invalidateCupCampaign(qc);
    },
    onError: (err) => {
      const msg = campaignChromeError(err, chrome);
      if (msg) toast.error(msg);
    },
  });

  const adjust = useMutation({
    mutationFn: async () => {
      await restClient.post(
        `/cup-campaigns/${entityKind}/${entityId}/adjust`,
        { user_id: adjustUser, delta: adjustDelta, reason: adjustReason },
        { headers: authHeaders(token) },
      );
    },
    onSuccess: async () => {
      setAdjustUser("");
      setAdjustUserName("");
      setAdjustDelta(null);
      setAdjustReason("");
      await invalidateCupCampaign(qc);
    },
    onError: (err) => {
      const msg = campaignChromeError(err, chrome);
      if (msg) toast.error(msg);
    },
  });

  const uploadLogo = useMutation({
    mutationFn: async (file: File) => {
      if (!token) throw new Error("");
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(
        `${apiRestUrl()}/cup-campaigns/${entityKind}/${entityId}/sponsor-logo`,
        { method: "POST", headers: { Authorization: `Bearer ${token}` }, body },
      );
      const json = (await res.json()) as { campaign?: Campaign; error_key?: string };
      if (!res.ok) throw new Error(json.error_key || "");
      return json.campaign;
    },
    onSuccess: async (camp) => {
      setDraft((d) => ({ ...d, sponsor_logo_url: camp?.sponsor_logo_url || "" }));
      await invalidateCupCampaign(qc);
      const msg = label(chrome, "saved");
      if (msg) toast.success(msg);
    },
    onError: (err) => {
      const msg = campaignChromeError(err, chrome);
      if (msg) toast.error(msg);
    },
  });

  const clearLogo = useMutation({
    mutationFn: async () => {
      await restClient.delete(`/cup-campaigns/${entityKind}/${entityId}/sponsor-logo`, {
        headers: authHeaders(token),
      });
    },
    onSuccess: async () => {
      setDraft((d) => ({ ...d, sponsor_logo_url: "" }));
      await invalidateCupCampaign(qc);
    },
    onError: (err) => {
      const msg = campaignChromeError(err, chrome);
      if (msg) toast.error(msg);
    },
  });

  const deleteOffer = useMutation({
    mutationFn: async (offerId: string) => {
      await restClient.delete(`/cup-campaigns/${entityKind}/${entityId}/offers/${offerId}`, {
        headers: authHeaders(token),
      });
    },
    onSuccess: async () => {
      setPendingOfferId("");
      setOffer({ title: "", offer_type: "", one_per_player: true, active: true });
      setOfferFormKey((k) => k + 1);
      await invalidateCupCampaign(qc);
    },
    onError: (err) => {
      const msg = campaignChromeError(err, chrome);
      if (msg) toast.error(msg);
    },
  });

  const deleteFlash = useMutation({
    mutationFn: async (flashIdToDelete: string) => {
      await restClient.delete(`/cup-campaigns/${entityKind}/${entityId}/flash/${flashIdToDelete}`, {
        headers: authHeaders(token),
      });
    },
    onSuccess: async () => {
      setPendingFlashId("");
      setFlashId("");
      setFlashTitle("");
      setFlashMult("");
      setFlashStart("");
      setFlashEnd("");
      setFlashDays([]);
      setFlashActive(true);
      await invalidateCupCampaign(qc);
    },
    onError: (err) => {
      const msg = campaignChromeError(err, chrome);
      if (msg) toast.error(msg);
    },
  });

  useEffect(() => {
    const name = (query.data?.sponsor_user_name || "").trim();
    if (name) setSponsorUserName(name);
  }, [query.data?.sponsor_user_name]);

  useEffect(() => {
    const seedKey = `${entityKind}:${entityId}`;
    if (!campaign || !chrome || templatesSeededFor === seedKey) return;
    const msgTpl = label(chrome, "sponsor_message_template");
    const noteTpl = label(chrome, "post_game_note_template");
    setDraft((d) => {
      let next = d;
      if (!(campaign.sponsor_message || "").trim() && d.sponsor_message === undefined && msgTpl) {
        next = { ...next, sponsor_message: msgTpl };
      }
      if (!(campaign.post_game_note || "").trim() && d.post_game_note === undefined && noteTpl) {
        next = { ...next, post_game_note: noteTpl };
      }
      return next;
    });
    setTemplatesSeededFor(seedKey);
  }, [campaign, chrome, entityId, entityKind, templatesSeededFor]);

  if (query.isError || chromeQuery.isError) {
    const msg = label(chrome, "load_failed");
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }
  if (!query.data || !chrome) {
    return <CupCampaignWorkspaceSkeleton page={page} />;
  }
  if (!chromeReady(chrome) || query.data?.platform_enabled !== true) {
    const msg =
      query.data?.platform_enabled !== true
        ? label(chrome, "campaign_off")
        : label(chrome, "unavailable");
    return msg ? <p className="text-sm text-[var(--dama-muted)]">{msg}</p> : null;
  }
  const insights = query.data?.insights || {};
  const kpi = (key: string) => (typeof insights[key] === "number" ? String(insights[key]) : "");
  const showOverview = tab === "overview" || !page;
  const showSetup = tab === "setup";
  const showSocial = tab === "social";
  const showOffers = tab === "offers";
  const showPasses = tab === "passes";
  const showReport = tab === "report";
  const showKpis = showOverview;
  const showLegacyTabs = !page;

  const cupTitle = (query.data?.entity_title || "").trim();
  const overviewTitle = label(chrome, "overview_title") || label(chrome, "list_nav");
  return (
    <div className="space-y-6">
      {page === "overview" && overviewTitle ? (
        <h1 className="text-xl font-semibold tracking-tight">{overviewTitle}</h1>
      ) : null}
      {cupTitle ? <h2 className="text-lg font-semibold tracking-tight">{cupTitle}</h2> : null}
      {showKpis ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {kpi("joined") !== "" && label(chrome, "kpi_joined") ? (
            <KpiCard label={label(chrome, "kpi_joined")} value={kpi("joined")} />
          ) : null}
          {kpi("played") !== "" && label(chrome, "kpi_played") ? (
            <KpiCard label={label(chrome, "kpi_played")} value={kpi("played")} />
          ) : null}
          {kpi("games") !== "" && label(chrome, "kpi_games") ? (
            <KpiCard label={label(chrome, "kpi_games")} value={kpi("games")} />
          ) : null}
          {kpi("leads") !== "" && label(chrome, "kpi_leads") ? (
            <KpiCard label={label(chrome, "kpi_leads")} value={kpi("leads")} />
          ) : null}
          {kpi("unlocked") !== "" && label(chrome, "kpi_unlocked") ? (
            <KpiCard label={label(chrome, "kpi_unlocked")} value={kpi("unlocked")} />
          ) : null}
          {kpi("redeemed") !== "" && label(chrome, "kpi_redeemed") ? (
            <KpiCard label={label(chrome, "kpi_redeemed")} value={kpi("redeemed")} />
          ) : null}
          {kpi("customers") !== "" && label(chrome, "kpi_customers") ? (
            <KpiCard label={label(chrome, "kpi_customers")} value={kpi("customers")} />
          ) : null}
          {kpi("remaining") !== "" && label(chrome, "kpi_remaining") ? (
            <KpiCard label={label(chrome, "kpi_remaining")} value={kpi("remaining")} />
          ) : null}
          {!page && kpi("active_passes") !== "" && label(chrome, "kpi_active_passes") ? (
            <KpiCard label={label(chrome, "kpi_active_passes")} value={kpi("active_passes")} />
          ) : null}
          {!page && kpi("campaign_players") !== "" && label(chrome, "kpi_campaign_players") ? (
            <KpiCard
              label={label(chrome, "kpi_campaign_players")}
              value={kpi("campaign_players")}
            />
          ) : null}
        </div>
      ) : null}
      {showLegacyTabs ? (
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["setup", "tab_setup"],
              ["social", "tab_social"],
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
      ) : null}

      {showSetup ? (
        <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
          <h2 className="text-lg font-semibold">{label(chrome, "setup_title")}</h2>
          {label(chrome, "setup_offers_blurb") ? (
            <p className="text-sm text-[var(--dama-muted)]">
              {label(chrome, "setup_offers_blurb")}
            </p>
          ) : null}
          <label htmlFor="camp-enabled" className="flex items-center gap-2 text-sm">
            <Checkbox
              id="camp-enabled"
              checked={Boolean(form.enabled)}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, enabled: v === true }))}
            />
            {label(chrome, "setup_enabled")}
          </label>
          {blurb(chrome, "setup_enabled_blurb") ? (
            <p className="text-xs text-[var(--dama-muted)]">
              {blurb(chrome, "setup_enabled_blurb")}
            </p>
          ) : null}
          <div className="grid gap-3 md:grid-cols-2">
            <Field
              id="camp-sponsor"
              label={label(chrome, "sponsor_name_label")}
              description={blurb(chrome, "sponsor_name_blurb")}
              descriptionWrap
            >
              <Input
                id="camp-sponsor"
                placeholder={label(chrome, "sponsor_name_placeholder")}
                autoComplete="off"
                value={form.sponsor_name || ""}
                onChange={(e) => setDraft((d) => ({ ...d, sponsor_name: e.target.value }))}
              />
            </Field>
            {label(chrome, "sponsor_logo_label") && dropzoneChrome ? (
              <div className="space-y-1.5">
                <MediaDropzone
                  id="camp-logo"
                  label={label(chrome, "sponsor_logo_label")}
                  chrome={dropzoneChrome}
                  busy={uploadLogo.isPending || clearLogo.isPending}
                  previewUrl={(form.sponsor_logo_url || "").trim() || undefined}
                  onFile={async (file) => {
                    await uploadLogo.mutateAsync(file);
                  }}
                  onClear={() => clearLogo.mutate()}
                />
                {blurb(chrome, "sponsor_logo_blurb") ? (
                  <p className="text-xs text-[var(--dama-muted)]">
                    {blurb(chrome, "sponsor_logo_blurb")}
                  </p>
                ) : null}
              </div>
            ) : label(chrome, "sponsor_logo_label") &&
              mediaUploadChromeQuery.isLoading &&
              !mediaUploadChromeQuery.data ? (
              <div className="space-y-2" aria-hidden>
                <ShimmerBlock className="h-4 w-28" />
                <ShimmerBlock className="h-[9.5rem] w-full rounded-xl" />
              </div>
            ) : (mediaUploadChromeQuery.data?.media_upload_unavailable || "").trim() ? (
              <p className="text-sm text-[var(--dama-danger)]" role="alert">
                {(mediaUploadChromeQuery.data?.media_upload_unavailable || "").trim()}
              </p>
            ) : null}
            {entityKind === "tournament" && query.data?.can_set_sponsor_payer !== false ? (
              <CupCampaignSponsorPayerField
                token={token}
                chrome={chrome}
                userId={form.sponsor_user_id || ""}
                userName={sponsorUserName}
                onChange={({ userId, userName }) => {
                  setSponsorUserName(userName);
                  setDraft((d) => ({ ...d, sponsor_user_id: userId }));
                }}
              />
            ) : null}
            <Field
              id="camp-message"
              label={label(chrome, "sponsor_message_label")}
              description={blurb(chrome, "sponsor_message_blurb")}
              descriptionWrap
              className="md:col-span-2"
            >
              <Textarea
                id="camp-message"
                rows={3}
                placeholder={label(chrome, "sponsor_message_placeholder")}
                value={form.sponsor_message || ""}
                onChange={(e) => setDraft((d) => ({ ...d, sponsor_message: e.target.value }))}
              />
            </Field>
            <Field
              id="camp-note"
              label={label(chrome, "post_game_note_label")}
              description={blurb(chrome, "post_game_note_blurb")}
              descriptionWrap
              className="md:col-span-2"
            >
              <Textarea
                id="camp-note"
                rows={3}
                placeholder={label(chrome, "post_game_note_placeholder")}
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
          {blurb(chrome, "points_enabled_blurb") ? (
            <p className="text-xs text-[var(--dama-muted)]">
              {blurb(chrome, "points_enabled_blurb")}
            </p>
          ) : null}
          <div className="grid gap-3 md:grid-cols-3">
            <Field
              id="camp-points-name"
              label={label(chrome, "points_name_label")}
              description={blurb(chrome, "points_name_blurb")}
              descriptionWrap
            >
              <Input
                id="camp-points-name"
                placeholder={label(chrome, "points_name_placeholder")}
                autoComplete="off"
                value={form.points_name || ""}
                onChange={(e) => setDraft((d) => ({ ...d, points_name: e.target.value }))}
              />
            </Field>
            <Field
              id="camp-points-symbol"
              label={label(chrome, "points_symbol_label")}
              description={label(chrome, "points_symbol_blurb") || undefined}
              descriptionWrap
            >
              <Input
                id="camp-points-symbol"
                placeholder={label(chrome, "points_symbol_placeholder")}
                autoComplete="off"
                value={form.points_symbol || ""}
                onChange={(e) => setDraft((d) => ({ ...d, points_symbol: e.target.value }))}
              />
            </Field>
            <Field
              id="camp-points-win"
              label={label(chrome, "points_per_win_label")}
              description={label(chrome, "points_per_win_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-points-win"
                placeholder={label(chrome, "points_per_win_placeholder")}
                value={form.points_per_win}
                onValueChange={(next) =>
                  setDraft((d) => ({ ...d, points_per_win: next ?? undefined }))
                }
              />
            </Field>
            <Field
              id="camp-points-finish"
              label={label(chrome, "points_for_finish_label")}
              description={label(chrome, "points_for_finish_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-points-finish"
                placeholder={label(chrome, "points_for_finish_placeholder")}
                value={form.points_for_finish}
                onValueChange={(next) =>
                  setDraft((d) => ({ ...d, points_for_finish: next ?? undefined }))
                }
              />
            </Field>
            <Field
              id="camp-points-invite"
              label={label(chrome, "points_for_invite_label")}
              description={label(chrome, "points_for_invite_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-points-invite"
                placeholder={label(chrome, "points_for_invite_placeholder")}
                value={form.points_for_invite}
                onValueChange={(next) =>
                  setDraft((d) => ({ ...d, points_for_invite: next ?? undefined }))
                }
              />
            </Field>
            <Field
              id="camp-min-moves"
              label={label(chrome, "min_moves_label")}
              description={label(chrome, "min_moves_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-min-moves"
                placeholder={label(chrome, "min_moves_placeholder")}
                value={form.min_moves}
                onValueChange={(next) => setDraft((d) => ({ ...d, min_moves: next }))}
              />
            </Field>
            <Field
              id="camp-daily-win"
              label={label(chrome, "daily_win_cap_label")}
              description={label(chrome, "daily_win_cap_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-daily-win"
                placeholder={label(chrome, "daily_win_cap_placeholder")}
                value={form.daily_win_cap}
                onValueChange={(next) => setDraft((d) => ({ ...d, daily_win_cap: next }))}
              />
            </Field>
            <Field
              id="camp-same-opp"
              label={label(chrome, "same_opponent_cap_label")}
              description={label(chrome, "same_opponent_cap_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-same-opp"
                placeholder={label(chrome, "same_opponent_cap_placeholder")}
                value={form.same_opponent_cap}
                onValueChange={(next) => setDraft((d) => ({ ...d, same_opponent_cap: next }))}
              />
            </Field>
            {label(chrome, "same_opponent_protect_blurb") ? (
              <p className="text-xs text-[var(--dama-muted)]">
                {label(chrome, "same_opponent_protect_blurb")}
              </p>
            ) : null}
            <Field
              id="camp-daily-pts"
              label={label(chrome, "daily_points_cap_label")}
              description={label(chrome, "daily_points_cap_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-daily-pts"
                placeholder={label(chrome, "daily_points_cap_placeholder")}
                value={form.daily_points_cap}
                onValueChange={(next) => setDraft((d) => ({ ...d, daily_points_cap: next }))}
              />
            </Field>
            <Field
              id="camp-life-pts"
              label={label(chrome, "lifetime_points_cap_label")}
              description={label(chrome, "lifetime_points_cap_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-life-pts"
                placeholder={label(chrome, "lifetime_points_cap_placeholder")}
                value={form.lifetime_points_cap}
                onValueChange={(next) => setDraft((d) => ({ ...d, lifetime_points_cap: next }))}
              />
            </Field>
            <Field
              id="camp-claim-cap"
              label={label(chrome, "claim_cap_label")}
              description={label(chrome, "claim_cap_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-claim-cap"
                placeholder={label(chrome, "claim_cap_placeholder")}
                value={form.claim_cap_per_player}
                onValueChange={(next) => setDraft((d) => ({ ...d, claim_cap_per_player: next }))}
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
          {blurb(chrome, "welcome_back_blurb") ? (
            <p className="text-xs text-[var(--dama-muted)]">
              {blurb(chrome, "welcome_back_blurb")}
            </p>
          ) : null}
          <div className="grid gap-3 md:grid-cols-2">
            <Field
              id="camp-wb-days"
              label={label(chrome, "welcome_back_idle_label")}
              description={label(chrome, "welcome_back_idle_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="camp-wb-days"
                placeholder={label(chrome, "welcome_back_idle_placeholder")}
                value={form.welcome_back_idle_days}
                onValueChange={(next) => setDraft((d) => ({ ...d, welcome_back_idle_days: next }))}
              />
            </Field>
            <Field
              id="camp-wb-mult"
              label={label(chrome, "welcome_back_multiplier_label")}
              description={label(chrome, "welcome_back_multiplier_blurb") || undefined}
              descriptionWrap
            >
              <CampaignDecimalInput
                chrome={chrome}
                id="camp-wb-mult"
                placeholder={label(chrome, "welcome_back_multiplier_placeholder")}
                value={form.welcome_back_multiplier}
                onValueChange={(next) => setDraft((d) => ({ ...d, welcome_back_multiplier: next }))}
              />
            </Field>
          </div>
          {quote.isLoading && !quote.data ? (
            <CupCampaignPrizeQuoteSkeleton />
          ) : quote.data?.enabled === true &&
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
          <Button
            onClick={() => save.mutate()}
            disabled={save.isPending}
            isLoading={save.isPending && Boolean(label(chrome, "save_pending"))}
            pendingLabel={label(chrome, "save_pending") || undefined}
          >
            {label(chrome, "save_action")}
          </Button>
        </section>
      ) : null}

      {showSocial ? (
        <CupCampaignSocialSetup
          token={token}
          entityKind={entityKind}
          entityId={entityId}
          chrome={chrome}
          seedSocial={query.data?.social}
        />
      ) : null}

      {showOffers ? (
        <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
          <h2 className="text-lg font-semibold">{label(chrome, "offers_title")}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Field
              id="offer-title"
              label={label(chrome, "offer_title_label")}
              description={label(chrome, "offer_title_blurb") || undefined}
              descriptionWrap
            >
              <Input
                id="offer-title"
                placeholder={label(chrome, "offer_title_placeholder")}
                autoComplete="off"
                value={offer.title}
                onChange={(e) => setOffer((o) => ({ ...o, title: e.target.value }))}
              />
            </Field>
            {label(chrome, "offer_description_label") ? (
              <Field
                id="offer-description"
                label={label(chrome, "offer_description_label")}
                className="md:col-span-2"
                description={label(chrome, "offer_description_blurb") || undefined}
                descriptionWrap
              >
                <Textarea
                  id="offer-description"
                  rows={3}
                  placeholder={label(chrome, "offer_description_placeholder")}
                  value={offer.description || ""}
                  onChange={(e) => setOffer((o) => ({ ...o, description: e.target.value }))}
                />
              </Field>
            ) : null}
            <Field
              id="offer-type"
              label={label(chrome, "offer_type_label")}
              description={label(chrome, "offer_type_blurb") || undefined}
              descriptionWrap
            >
              <Select
                key={offerFormKey}
                value={offer.offer_type}
                onValueChange={(next) => setOffer((o) => ({ ...o, offer_type: next }))}
              >
                <SelectTrigger id="offer-type">
                  <SelectValue placeholder={label(chrome, "offer_type_placeholder")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent_off">{label(chrome, "offer_type_percent")}</SelectItem>
                  <SelectItem value="fixed_off">{label(chrome, "offer_type_fixed")}</SelectItem>
                  <SelectItem value="free_item">{label(chrome, "offer_type_free")}</SelectItem>
                  <SelectItem value="perk">{label(chrome, "offer_type_perk")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field
              id="offer-wins"
              label={label(chrome, "offer_milestone_label")}
              description={label(chrome, "offer_milestone_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="offer-wins"
                placeholder={label(chrome, "offer_milestone_placeholder")}
                value={offer.milestone_wins}
                onValueChange={(next) => setOffer((o) => ({ ...o, milestone_wins: next }))}
              />
            </Field>
            <Field
              id="offer-cost"
              label={label(chrome, "offer_points_cost_label")}
              description={label(chrome, "offer_points_cost_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="offer-cost"
                placeholder={label(chrome, "offer_points_cost_placeholder")}
                value={offer.points_cost}
                onValueChange={(next) => setOffer((o) => ({ ...o, points_cost: next }))}
              />
            </Field>
            <Field
              id="offer-pct"
              label={label(chrome, "offer_percent_label")}
              description={label(chrome, "offer_percent_blurb") || undefined}
              descriptionWrap
            >
              <CampaignDecimalInput
                chrome={chrome}
                id="offer-pct"
                placeholder={label(chrome, "offer_percent_placeholder")}
                value={offer.percent_off}
                onValueChange={(next) => setOffer((o) => ({ ...o, percent_off: next }))}
              />
            </Field>
            <Field
              id="offer-amt"
              label={label(chrome, "offer_amount_label")}
              description={label(chrome, "offer_amount_blurb") || undefined}
              descriptionWrap
            >
              <CampaignDecimalInput
                chrome={chrome}
                id="offer-amt"
                placeholder={label(chrome, "offer_amount_placeholder")}
                value={offer.amount_off}
                onValueChange={(next) => setOffer((o) => ({ ...o, amount_off: next }))}
              />
            </Field>
            <Field
              id="offer-min"
              label={label(chrome, "offer_min_spend_label")}
              description={label(chrome, "offer_min_spend_blurb") || undefined}
              descriptionWrap
            >
              <CampaignDecimalInput
                chrome={chrome}
                id="offer-min"
                placeholder={label(chrome, "offer_min_spend_placeholder")}
                value={offer.min_spend}
                onValueChange={(next) => setOffer((o) => ({ ...o, min_spend: next }))}
              />
            </Field>
            <CupCampaignExpiryField
              key={`${offerFormKey}-${offer.id || "new"}`}
              chrome={chrome}
              minutes={offer.expiry_minutes}
              onMinutesChange={(next) =>
                setOffer((o) => ({
                  ...o,
                  expiry_minutes: next,
                  expiry_days: next != null && next % 1440 === 0 ? next / 1440 : null,
                }))
              }
            />
            <Field
              id="offer-cap"
              label={label(chrome, "offer_cap_label")}
              description={label(chrome, "offer_cap_blurb") || undefined}
              descriptionWrap
            >
              <CampaignIntegerInput
                chrome={chrome}
                id="offer-cap"
                placeholder={label(chrome, "offer_cap_placeholder")}
                value={offer.total_cap}
                onValueChange={(next) => setOffer((o) => ({ ...o, total_cap: next }))}
              />
            </Field>
            <Field
              id="offer-note"
              label={label(chrome, "offer_note_label")}
              className="md:col-span-2"
              description={label(chrome, "offer_note_blurb") || undefined}
              descriptionWrap
            >
              <Textarea
                id="offer-note"
                rows={3}
                placeholder={label(chrome, "offer_note_placeholder")}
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
          {blurb(chrome, "offer_once_blurb") ? (
            <p className="text-xs text-[var(--dama-muted)]">{blurb(chrome, "offer_once_blurb")}</p>
          ) : null}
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
          {label(chrome, "offer_active_label") && blurb(chrome, "offer_active_blurb") ? (
            <p className="text-xs text-[var(--dama-muted)]">
              {blurb(chrome, "offer_active_blurb")}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => saveOffer.mutate()}
              disabled={saveOffer.isPending || !offer.offer_type.trim()}
              isLoading={saveOffer.isPending && Boolean(label(chrome, "save_pending"))}
              pendingLabel={label(chrome, "save_pending") || undefined}
            >
              {label(chrome, "save_action")}
            </Button>
            {offer.id && label(chrome, "cancel_action") ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOffer({ title: "", offer_type: "", one_per_player: true, active: true });
                  setOfferFormKey((k) => k + 1);
                }}
              >
                {label(chrome, "cancel_action")}
              </Button>
            ) : null}
          </div>
          <ul className="space-y-2">
            {(query.data?.offers || []).map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--dama-border)] px-3 py-2"
              >
                <p className="min-w-0 flex-1 text-sm">
                  {joinMeta(chrome, [
                    row.title,
                    row.active === true && label(chrome, "offer_active_label")
                      ? label(chrome, "offer_active_label")
                      : "",
                  ])}
                </p>
                {label(chrome, "edit_action") ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setOfferFormKey((k) => k + 1);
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
                        expiry_minutes: expiryMinutesFromOffer(row),
                        total_cap: row.total_cap,
                        one_per_player: row.one_per_player === true,
                        claim_note: row.claim_note,
                        active: row.active === true,
                      });
                    }}
                  >
                    {label(chrome, "edit_action")}
                  </Button>
                ) : null}
                {label(chrome, "delete_action") && row.id ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPendingOfferId(row.id || "")}
                  >
                    {label(chrome, "delete_action")}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {showSetup ? (
        <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
          <h2 className="text-lg font-semibold">{label(chrome, "flash_title")}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Field
              id="flash-title"
              label={label(chrome, "flash_name_label")}
              description={label(chrome, "flash_name_blurb") || undefined}
              descriptionWrap
            >
              <Input
                id="flash-title"
                placeholder={label(chrome, "flash_name_placeholder")}
                autoComplete="off"
                value={flashTitle}
                onChange={(e) => setFlashTitle(e.target.value)}
              />
            </Field>
            <Field
              id="flash-mult"
              label={label(chrome, "flash_multiplier_label")}
              description={label(chrome, "flash_multiplier_blurb") || undefined}
              descriptionWrap
            >
              <CampaignDecimalInput
                chrome={chrome}
                id="flash-mult"
                min={1}
                placeholder={label(chrome, "flash_multiplier_placeholder")}
                value={flashMult.trim() ? Number(flashMult) : null}
                onValueChange={(next) => setFlashMult(next == null ? "" : String(next))}
              />
            </Field>
            {label(chrome, "flash_start_label") ? (
              <Field
                id="flash-start"
                label={label(chrome, "flash_start_label")}
                description={label(chrome, "flash_start_blurb") || undefined}
                descriptionWrap
              >
                <div className="flex items-center gap-2">
                  <DateTimeField
                    id="flash-start"
                    className="mt-0 min-w-0 flex-1"
                    placeholder={label(chrome, "flash_start_placeholder")}
                    value={flashStart}
                    onChange={setFlashStart}
                  />
                  {flashStart ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="shrink-0"
                      aria-label={label(chrome, "flash_clear_action")}
                      title={label(chrome, "flash_clear_action")}
                      onClick={() => setFlashStart("")}
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </Button>
                  ) : null}
                </div>
              </Field>
            ) : null}
            {label(chrome, "flash_end_label") ? (
              <Field
                id="flash-end"
                label={label(chrome, "flash_end_label")}
                description={label(chrome, "flash_end_blurb") || undefined}
                descriptionWrap
              >
                <div className="flex items-center gap-2">
                  <DateTimeField
                    id="flash-end"
                    className="mt-0 min-w-0 flex-1"
                    placeholder={label(chrome, "flash_end_placeholder")}
                    value={flashEnd}
                    onChange={setFlashEnd}
                  />
                  {flashEnd ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="shrink-0"
                      aria-label={label(chrome, "flash_clear_action")}
                      title={label(chrome, "flash_clear_action")}
                      onClick={() => setFlashEnd("")}
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </Button>
                  ) : null}
                </div>
              </Field>
            ) : null}
          </div>
          {label(chrome, "flash_weekdays_label") ? (
            <div className="space-y-2">
              <p className="text-sm font-medium">{label(chrome, "flash_weekdays_label")}</p>
              {blurb(chrome, "flash_weekdays_blurb") ? (
                <p className="text-xs text-[var(--dama-muted)]">
                  {blurb(chrome, "flash_weekdays_blurb")}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {[
                  ["flash_day_sun", 0],
                  ["flash_day_mon", 1],
                  ["flash_day_tue", 2],
                  ["flash_day_wed", 3],
                  ["flash_day_thu", 4],
                  ["flash_day_fri", 5],
                  ["flash_day_sat", 6],
                ].map(([key, day]) => {
                  const selected = flashDays.includes(Number(day));
                  const dayLabel = label(chrome, String(key));
                  if (!dayLabel) return null;
                  return (
                    <Button
                      key={String(day)}
                      type="button"
                      size="sm"
                      variant={selected ? "default" : "outline"}
                      aria-pressed={selected}
                      onClick={() =>
                        setFlashDays((cur) =>
                          cur.includes(Number(day))
                            ? cur.filter((d) => d !== Number(day))
                            : [...cur, Number(day)],
                        )
                      }
                    >
                      {dayLabel}
                    </Button>
                  );
                })}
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
          {label(chrome, "flash_active_label") && blurb(chrome, "flash_active_blurb") ? (
            <p className="text-xs text-[var(--dama-muted)]">
              {blurb(chrome, "flash_active_blurb")}
            </p>
          ) : null}
          <Button
            onClick={() => saveFlash.mutate()}
            disabled={saveFlash.isPending}
            isLoading={saveFlash.isPending && Boolean(label(chrome, "save_pending"))}
            pendingLabel={label(chrome, "save_pending") || undefined}
          >
            {label(chrome, "save_action")}
          </Button>
          <ul className="space-y-2">
            {(query.data?.flash || []).map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--dama-border)] px-3 py-2"
              >
                <p className="min-w-0 flex-1 text-sm">
                  {joinMeta(chrome, [
                    row.title,
                    String(row.multiplier),
                    row.active === true && label(chrome, "flash_active_label")
                      ? label(chrome, "flash_active_label")
                      : "",
                  ])}
                </p>
                {label(chrome, "edit_action") ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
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
                    {label(chrome, "edit_action")}
                  </Button>
                ) : null}
                {label(chrome, "delete_action") ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPendingFlashId(row.id)}
                  >
                    {label(chrome, "delete_action")}
                  </Button>
                ) : null}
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
                <CupCampaignAdjustUserField
                  chrome={chrome}
                  members={query.data?.members}
                  userId={adjustUser}
                  userName={adjustUserName}
                  onChange={({ userId, userName }) => {
                    setAdjustUser(userId);
                    setAdjustUserName(userName);
                  }}
                />
                <Field
                  id="adj-delta"
                  label={label(chrome, "adjust_delta_label")}
                  description={label(chrome, "adjust_delta_blurb") || undefined}
                  descriptionWrap
                >
                  <CampaignIntegerInput
                    chrome={chrome}
                    id="adj-delta"
                    allowNegative
                    placeholder={label(chrome, "adjust_delta_placeholder")}
                    value={adjustDelta}
                    onValueChange={setAdjustDelta}
                  />
                </Field>
                <Field
                  id="adj-reason"
                  label={label(chrome, "adjust_reason_label")}
                  className="md:col-span-3"
                  description={label(chrome, "adjust_reason_blurb") || undefined}
                  descriptionWrap
                >
                  <Textarea
                    id="adj-reason"
                    rows={3}
                    placeholder={label(chrome, "adjust_reason_placeholder")}
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                  />
                </Field>
              </div>
              <Button
                onClick={() => adjust.mutate()}
                disabled={adjust.isPending}
                isLoading={adjust.isPending && Boolean(label(chrome, "adjust_pending"))}
                pendingLabel={label(chrome, "adjust_pending") || undefined}
              >
                {label(chrome, "adjust_action")}
              </Button>
            </section>
          ) : null}

          {showPasses ? (
            <section className="space-y-3 rounded-lg border border-[var(--dama-border)] p-4">
              {label(chrome, "redeem_nav") && (redeemHref || "").trim() ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={(redeemHref || "").trim()}>{label(chrome, "redeem_nav")}</Link>
                </Button>
              ) : null}
              {token ? (
                <CupCampaignCloseoutCard
                  token={token}
                  chrome={chrome}
                  titleKey="redeem_title"
                  showBlurb={false}
                  onCodeChange={setCode}
                  onRedeemed={async () => {
                    await invalidateCupCampaign(qc);
                  }}
                />
              ) : null}
              <div className="flex flex-wrap gap-2">
                {label(chrome, "expire_action") ? (
                  <Button
                    variant="outline"
                    disabled={expirePending}
                    isLoading={expirePending && Boolean(label(chrome, "expire_pending"))}
                    pendingLabel={label(chrome, "expire_pending") || undefined}
                    onClick={async () => {
                      if (expirePending) return;
                      setExpirePending(true);
                      try {
                        await restClient.post(
                          "/cup-campaigns/passes/expire",
                          { code },
                          { headers: authHeaders(token) },
                        );
                        const msg = label(chrome, "expire_ok");
                        if (msg) toast.success(msg);
                        await invalidateCupCampaign(qc);
                      } catch (err) {
                        const msg = campaignChromeError(err, chrome);
                        if (msg) toast.error(msg);
                      } finally {
                        setExpirePending(false);
                      }
                    }}
                  >
                    {label(chrome, "expire_action")}
                  </Button>
                ) : null}
              </div>
              {label(chrome, "reverse_action") ? (
                <div className="flex flex-wrap gap-2">
                  <Field
                    id="reverse-reason"
                    label={label(chrome, "reverse_reason_label")}
                    className="w-full"
                    description={label(chrome, "reverse_reason_blurb") || undefined}
                    descriptionWrap
                  >
                    <Textarea
                      id="reverse-reason"
                      rows={3}
                      placeholder={label(chrome, "reverse_reason_placeholder")}
                      value={reverseReason}
                      onChange={(e) => setReverseReason(e.target.value)}
                    />
                  </Field>
                  <Button
                    variant="outline"
                    disabled={!reverseReason.trim() || reversePending}
                    isLoading={reversePending && Boolean(label(chrome, "reverse_pending"))}
                    pendingLabel={label(chrome, "reverse_pending") || undefined}
                    onClick={async () => {
                      if (!reverseReason.trim() || reversePending) return;
                      setReversePending(true);
                      try {
                        await restClient.post(
                          "/cup-campaigns/passes/reverse",
                          { code, reason: reverseReason },
                          { headers: authHeaders(token) },
                        );
                        const msg = label(chrome, "reverse_ok");
                        if (msg) toast.success(msg);
                        setReverseReason("");
                        await invalidateCupCampaign(qc);
                      } catch (err) {
                        const msg = campaignChromeError(err, chrome);
                        if (msg) toast.error(msg);
                      } finally {
                        setReversePending(false);
                      }
                    }}
                  >
                    {label(chrome, "reverse_action")}
                  </Button>
                </div>
              ) : null}
              <CupCampaignPagedTables
                token={token}
                chrome={chrome}
                entityKind={entityKind}
                entityId={entityId}
                mode="passes"
              />
            </section>
          ) : null}
          {showReport ? (
            <CupCampaignPagedTables
              token={token}
              chrome={chrome}
              entityKind={entityKind}
              entityId={entityId}
              mode="report"
            />
          ) : null}
        </>
      ) : null}
      <ConfirmDialog
        open={Boolean(pendingOfferId)}
        onOpenChange={(open) => {
          if (!open) setPendingOfferId("");
        }}
        title={label(chrome, "delete_action")}
        description={label(chrome, "offer_delete_confirm")}
        cancelLabel={label(chrome, "cancel_action")}
        confirmLabel={label(chrome, "delete_action")}
        pendingLabel={label(chrome, "delete_pending") || undefined}
        isPending={deleteOffer.isPending}
        destructive
        onConfirm={() => {
          if (pendingOfferId) deleteOffer.mutate(pendingOfferId);
        }}
      />
      <ConfirmDialog
        open={Boolean(pendingFlashId)}
        onOpenChange={(open) => {
          if (!open) setPendingFlashId("");
        }}
        title={label(chrome, "delete_action")}
        description={label(chrome, "flash_delete_confirm")}
        cancelLabel={label(chrome, "cancel_action")}
        confirmLabel={label(chrome, "delete_action")}
        pendingLabel={label(chrome, "delete_pending") || undefined}
        isPending={deleteFlash.isPending}
        destructive
        onConfirm={() => {
          if (pendingFlashId) deleteFlash.mutate(pendingFlashId);
        }}
      />
    </div>
  );
}
