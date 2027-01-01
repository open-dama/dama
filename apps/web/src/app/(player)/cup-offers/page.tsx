"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type OpsColumn, OpsDataTable } from "@/components/ui/ops-data-table";
import {
  CupOffersPageSkeleton,
  OpsDataTableSkeleton,
  ShimmerBlock,
} from "@/components/ui/shimmer-skeletons";
import type { SkipPaginationMeta } from "@/components/ui/skip-pagination";
import { useClientNavFullQuery } from "@/hooks/query/useClientNavFullQuery";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useResetSkipOnChange } from "@/hooks/useResetSkipOnChange";
import { useUrlSkip } from "@/hooks/useUrlSkip";
import { authHeaders, restClient } from "@/lib/api";
import { apiRestUrl } from "@/lib/env";
import { invalidateCupCampaign } from "@/lib/invalidate";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { pickOpsPlayerNavLinks } from "@/lib/player-nav";
import { useAuthStore } from "@/store/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Offer = {
  id: string;
  title: string;
  description?: string;
  offer_type?: string;
  points_cost?: number | null;
  milestone_wins?: number | null;
  claim_note?: string;
};

type Pass = {
  id: string;
  code: string;
  status: string;
  title?: string;
  offer_type?: string;
  sponsor_name?: string;
  expires_at?: string | null;
  claim_note?: string;
  entity_kind?: string;
  entity_id?: string;
  entity_title?: string;
};

type PlayerCup = {
  entity_kind: string;
  entity_id: string;
  entity_title?: string;
  sponsor_name?: string;
  enabled?: boolean;
  wins?: number;
};

type CupSummary = {
  enabled?: boolean;
  entity_kind?: string;
  entity_id?: string;
  entity_title?: string;
  wins?: number;
  balance?: number;
  offers?: Offer[];
  passes?: Pass[];
  campaign?: {
    points_enabled?: boolean;
    points_symbol?: string;
    points_name?: string;
    points_per_win?: number;
    sponsor_name?: string;
  };
  chrome?: Chrome;
};

const REQUIRED = [
  "card_title",
  "player_offers_title",
  "player_offers_blurb",
  "claim_action",
  "show_qr",
  "copy_code",
  "copied",
  "empty_offers",
  "empty_player_cups",
  "empty_player_passes",
  "empty_passes",
  "player_cups_title",
  "wallet_passes_title",
  "view_offers",
  "col_cup",
  "col_sponsor",
  "col_offer",
  "col_wins",
  "col_open",
  "pass_active",
  "pass_used",
  "pass_expired",
  "meta_separator",
] as const;

function chromeReady(chrome: Chrome | undefined): boolean {
  if (!chrome) return false;
  return REQUIRED.every((key) => (chrome[key] || "").trim() !== "");
}

function statusLabel(chrome: Chrome, status: string): string {
  if (status === "used") return (chrome.pass_used || "").trim();
  if (status === "expired") return (chrome.pass_expired || "").trim();
  if (status === "active") return (chrome.pass_active || "").trim();
  return "";
}

function PassQrImage({ src }: { src: string }) {
  const [ready, setReady] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const img = imgRef.current;
    setReady(Boolean(img?.complete && img.naturalWidth > 0));
  }, []);
  return (
    <span className="relative mx-auto block h-56 w-56">
      {!ready ? <ShimmerBlock className="absolute inset-0 rounded-md" /> : null}
      <img
        ref={imgRef}
        src={src}
        alt=""
        className={`h-56 w-56 ${ready ? "" : "opacity-0"}`}
        onLoad={() => setReady(true)}
        onError={() => setReady(true)}
      />
    </span>
  );
}

function CupOffersInner() {
  const token = useAuthStore((s) => s.token);
  const params = useSearchParams();
  const kind = (params.get("kind") || "").trim();
  const id = (params.get("id") || "").trim();
  const qc = useQueryClient();
  const [qrPass, setQrPass] = useState<Pass | null>(null);
  const [qrBlob, setQrBlob] = useState("");
  const [skip, setSkip] = useUrlSkip("cup_offers_skip");
  const [cupSkip, setCupSkip] = useUrlSkip("cup_offers_cups_skip");
  const [cupQ, setCupQ] = useState("");
  const [passQ, setPassQ] = useState("");
  const cupQDebounced = useDebouncedValue(cupQ);
  const passQDebounced = useDebouncedValue(passQ);
  useResetSkipOnChange(setSkip, [kind, id, passQDebounced]);
  useResetSkipOnChange(setCupSkip, [cupQDebounced]);
  const navQuery = useClientNavFullQuery(Boolean(token));
  const offersHref = navQuery.data
    ? (
        pickOpsPlayerNavLinks(navQuery.data).find(
          (link) => (link.route_key || "").trim() === "cup_offers",
        )?.href || ""
      ).trim()
    : "";

  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });

  const cupQuery = useQuery({
    queryKey: ["cup-campaign-cup", token ?? "", kind, id],
    enabled: Boolean(token) && Boolean(kind) && Boolean(id),
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<CupSummary>(`/cup-campaigns/${kind}/${id}`, {
        headers: authHeaders(token),
      });
      return data;
    },
  });

  const pageSize = parseListPageSize(
    (chromeQuery.data?.list_page_size || cupQuery.data?.chrome?.list_page_size || "").trim(),
  );
  const cupsQuery = useQuery({
    queryKey: ["cup-campaign-player-cups", token ?? "", cupSkip, pageSize, cupQDebounced],
    enabled: Boolean(token) && pageSize > 0 && !(kind && id),
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<{
        enabled?: boolean;
        chrome: Chrome;
        cups: PlayerCup[];
        meta?: SkipPaginationMeta;
      }>("/me/cup-campaign-cups", {
        headers: authHeaders(token),
        params: {
          skip: cupSkip,
          limit: pageSize,
          ...(cupQDebounced.trim() ? { q: cupQDebounced.trim() } : {}),
        },
      });
      return data;
    },
  });

  const passesQuery = useQuery({
    queryKey: ["cup-campaign-passes", token ?? "", skip, pageSize, kind, id, passQDebounced],
    enabled: Boolean(token) && pageSize > 0,
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const params: Record<string, string | number> = { skip, limit: pageSize, status: "all" };
      if (kind && id) {
        params.kind = kind;
        params.id = id;
      }
      if (passQDebounced.trim()) params.q = passQDebounced.trim();
      const { data } = await restClient.get<{
        enabled?: boolean;
        chrome: Chrome;
        passes: Pass[];
        meta?: SkipPaginationMeta;
      }>("/me/cup-campaign-passes", {
        headers: authHeaders(token),
        params,
      });
      return data;
    },
  });

  const claim = useMutation({
    mutationFn: async (offerId: string) => {
      const { data } = await restClient.post<{ pass: Pass }>(
        `/cup-campaigns/${kind}/${id}/claim`,
        { offer_id: offerId },
        { headers: authHeaders(token) },
      );
      return data.pass;
    },
    onSuccess: async (pass) => {
      await invalidateCupCampaign(qc);
      setQrPass(pass);
    },
    onError: (err: unknown) => {
      const chrome = chromeQuery.data;
      const key =
        err && typeof err === "object" && "errorKey" in err
          ? String((err as { errorKey?: string }).errorKey || "")
          : "";
      const msg = (key && chrome?.[key]) || "";
      if (msg) toast.error(msg);
    },
  });

  useEffect(() => {
    if (!qrPass || !token) {
      setQrBlob("");
      return;
    }
    let objectUrl = "";
    let cancelled = false;
    const timer = window.setInterval(() => {
      void passesQuery.refetch();
      void cupQuery.refetch();
      void restClient
        .get<{ pass?: Pass }>(`/cup-campaigns/passes/${encodeURIComponent(qrPass.code)}`, {
          headers: authHeaders(token),
        })
        .then(({ data }) => {
          if (data.pass) setQrPass(data.pass);
        })
        .catch(() => undefined);
    }, 4000);
    void (async () => {
      const res = await fetch(
        `${apiRestUrl().replace(/\/$/, "")}/cup-campaigns/passes/${encodeURIComponent(qrPass.code)}/qr.png`,
        { headers: token ? { Authorization: `Bearer ${token}` } : undefined },
      );
      if (!res.ok || cancelled) return;
      const blob = await res.blob();
      if (cancelled) return;
      objectUrl = URL.createObjectURL(blob);
      setQrBlob(objectUrl);
    })();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [qrPass, token, cupQuery.refetch, passesQuery.refetch]);

  const chrome =
    cupQuery.data?.chrome || cupsQuery.data?.chrome || passesQuery.data?.chrome || chromeQuery.data;
  const wins = typeof cupQuery.data?.wins === "number" ? cupQuery.data.wins : null;
  const balance = typeof cupQuery.data?.balance === "number" ? cupQuery.data.balance : null;
  const offers = cupQuery.data?.offers || [];
  const passes = passesQuery.data?.passes || [];
  const cups = cupsQuery.data?.cups || [];
  const showCupPicker = !(kind && id);
  const viewingCup = Boolean(kind && id);
  const cupTitle = (cupQuery.data?.entity_title || "").trim();
  const pageTitle = viewingCup ? cupTitle : (chrome?.player_offers_title || "").trim();

  if (!token) return null;
  if (
    (chromeQuery.isLoading && !chromeQuery.data) ||
    (navQuery.isLoading && !navQuery.data) ||
    (passesQuery.isLoading && !passesQuery.data) ||
    (kind && id && cupQuery.isLoading && !cupQuery.data) ||
    (showCupPicker && cupsQuery.isLoading && !cupsQuery.data) ||
    (pageSize < 1 && !chromeQuery.isFetched)
  ) {
    return <CupOffersPageSkeleton viewingCup={viewingCup} />;
  }
  if (pageSize < 1) {
    const msg = (chromeQuery.data?.chrome_unavailable || "").trim();
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }
  if (
    passesQuery.data &&
    passesQuery.data.enabled !== true &&
    !(kind && id && cupQuery.data?.enabled === true)
  ) {
    const msg = (chrome?.campaign_off || "").trim();
    return msg ? <p className="text-sm text-[var(--dama-muted)]">{msg}</p> : null;
  }
  if (passesQuery.isError || chromeQuery.isError || cupQuery.isError || cupsQuery.isError) {
    const msg = (chrome?.load_failed || "").trim();
    return msg ? <p className="text-sm text-[var(--dama-danger)]">{msg}</p> : null;
  }
  if (!chromeReady(chrome)) {
    return chromeQuery.isError || cupQuery.isError ? (
      <p className="text-sm text-[var(--dama-muted)]">
        {(chromeQuery.data?.chrome_unavailable || "").trim()}
      </p>
    ) : (
      <CupOffersPageSkeleton viewingCup={viewingCup} />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{pageTitle}</h1>
        <p className="mt-1 text-sm text-[var(--dama-muted)]">
          {(chrome?.player_offers_blurb || "").trim()}
        </p>
      </div>

      {kind && id && (chrome?.player_offers_title || "").trim() && offersHref ? (
        <Link className="text-sm text-[var(--dama-gold)] underline" href={offersHref}>
          {(chrome?.player_offers_title || "").trim()}
        </Link>
      ) : null}

      {showCupPicker ? (
        <section className="space-y-3">
          {(chrome?.player_cups_title || "").trim() ? (
            <h2 className="text-lg font-semibold">{(chrome?.player_cups_title || "").trim()}</h2>
          ) : null}
          {(chrome?.search_placeholder || "").trim() ? (
            <Field
              id="cup-offers-cups-search"
              label={(chrome?.search_placeholder || "").trim()}
              className="w-full max-w-md"
              description={(chrome?.search_blurb || "").trim() || undefined}
            >
              <Input
                id="cup-offers-cups-search"
                value={cupQ}
                onChange={(e) => setCupQ(e.target.value)}
                placeholder={(chrome?.search_placeholder || "").trim()}
                autoComplete="off"
              />
            </Field>
          ) : null}
          {cupsQuery.isLoading && !cupsQuery.data ? (
            <OpsDataTableSkeleton columns={4} rows={6} />
          ) : (
            <OpsDataTable
              columns={
                [
                  {
                    id: "cup",
                    header: (chrome?.col_cup || "").trim(),
                    cell: (row: PlayerCup) => (row.entity_title || "").trim(),
                  },
                  {
                    id: "sponsor",
                    header: (chrome?.col_sponsor || "").trim(),
                    cell: (row: PlayerCup) => row.sponsor_name || "",
                  },
                  {
                    id: "wins",
                    header: (chrome?.col_wins || "").trim(),
                    cell: (row: PlayerCup) =>
                      typeof row.wins === "number" ? String(row.wins) : "",
                  },
                  {
                    id: "open",
                    header: (chrome?.col_open || "").trim(),
                    cell: (row: PlayerCup) =>
                      offersHref ? (
                        <Link
                          className="text-[var(--dama-gold)] underline"
                          href={`${offersHref}?kind=${encodeURIComponent(row.entity_kind)}&id=${encodeURIComponent(row.entity_id)}`}
                        >
                          {(chrome?.view_offers || "").trim()}
                        </Link>
                      ) : (
                        ""
                      ),
                  },
                ] as OpsColumn<PlayerCup>[]
              }
              data={cups}
              getRowId={(row) => `${row.entity_kind}-${row.entity_id}`}
              isFetching={cupsQuery.isFetching && !cupsQuery.isLoading}
              meta={cupsQuery.data?.meta}
              onPage={setCupSkip}
              empty={(chrome?.empty_player_cups || "").trim()}
            />
          )}
        </section>
      ) : null}

      {kind && id && cupQuery.data && cupQuery.data.enabled !== true ? (
        <p className="text-sm text-[var(--dama-muted)]">{(chrome?.campaign_off || "").trim()}</p>
      ) : null}

      {kind && id && cupQuery.data?.enabled === true ? (
        <section className="space-y-3">
          {cupQuery.data.campaign?.points_enabled && balance != null ? (
            <p className="text-sm">
              {(chrome?.points_fmt || "")
                .replaceAll("{balance}", String(balance))
                .replaceAll("{symbol}", (cupQuery.data.campaign.points_symbol || "").trim())}
            </p>
          ) : null}
          {cupQuery.data.campaign?.points_enabled &&
          typeof cupQuery.data.campaign.points_per_win === "number" &&
          (chrome?.points_per_win_fmt || "").trim() ? (
            <p className="text-sm text-[var(--dama-muted)]">
              {(chrome?.points_per_win_fmt || "")
                .replaceAll("{points}", String(cupQuery.data.campaign.points_per_win))
                .replaceAll("{symbol}", (cupQuery.data.campaign.points_symbol || "").trim())}
            </p>
          ) : null}
          {(() => {
            if (wins == null) return null;
            const next = offers.find(
              (offer) => typeof offer.milestone_wins === "number" && offer.milestone_wins > wins,
            );
            if (next && (chrome?.progress_fmt || "").trim()) {
              return (
                <p className="text-sm text-[var(--dama-gold)]">
                  {(chrome?.progress_fmt || "")
                    .replaceAll("{done}", String(wins))
                    .replaceAll("{need}", String(next.milestone_wins))
                    .replaceAll("{offer}", next.title)}
                </p>
              );
            }
            if (cupQuery.data?.campaign?.points_enabled !== true || balance == null) return null;
            const almost = offers.find(
              (offer) =>
                typeof offer.points_cost === "number" &&
                offer.points_cost > balance &&
                (chrome?.almost_there_fmt || "").trim(),
            );
            if (almost?.points_cost) {
              return (
                <p className="text-sm text-[var(--dama-gold)]">
                  {(chrome?.almost_there_fmt || "")
                    .replaceAll("{left}", String(almost.points_cost - balance))
                    .replaceAll("{symbol}", (cupQuery.data?.campaign?.points_symbol || "").trim())
                    .replaceAll("{offer}", almost.title)}
                </p>
              );
            }
            return null;
          })()}
          {offers.length === 0 ? (
            <p className="text-sm text-[var(--dama-muted)]">
              {(chrome?.empty_offers || "").trim()}
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {offers.map((offer) => {
                const needWins =
                  typeof offer.milestone_wins === "number" ? offer.milestone_wins : null;
                const pointsOn = cupQuery.data?.campaign?.points_enabled === true;
                const needPoints =
                  pointsOn && typeof offer.points_cost === "number" ? offer.points_cost : null;
                const lockedWins =
                  needWins != null && needWins > 0 && (wins == null || wins < needWins);
                const lockedPoints =
                  needPoints != null && needPoints > 0 && (balance == null || balance < needPoints);
                const lockedPointsOff =
                  !pointsOn &&
                  typeof offer.points_cost === "number" &&
                  offer.points_cost > 0 &&
                  (needWins == null || needWins <= 0);
                const locked = lockedWins || lockedPoints || lockedPointsOff;
                return (
                  <article
                    key={offer.id}
                    className="space-y-2 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] p-4"
                  >
                    <p className="font-medium">{offer.title}</p>
                    {offer.description ? (
                      <p className="text-sm text-[var(--dama-muted)]">{offer.description}</p>
                    ) : null}
                    {(offer.claim_note || "").trim() ? (
                      <p className="text-sm text-[var(--dama-muted)]">{offer.claim_note}</p>
                    ) : null}
                    {needWins != null && needWins > 0 ? (
                      <p className="text-xs text-[var(--dama-muted)]">
                        {(chrome?.need_wins_fmt || "").replaceAll("{need}", String(needWins))}
                      </p>
                    ) : null}
                    {needWins != null && needWins > 0 && wins != null ? (
                      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--dama-border)]">
                        <div
                          className="h-full bg-[var(--dama-gold)]"
                          style={{ width: `${Math.min(100, (wins / needWins) * 100)}%` }}
                        />
                      </div>
                    ) : null}
                    {needPoints != null && needPoints > 0 ? (
                      <p className="text-xs text-[var(--dama-muted)]">
                        {(chrome?.need_points_fmt || "")
                          .replaceAll("{need}", String(needPoints))
                          .replaceAll(
                            "{symbol}",
                            (cupQuery.data?.campaign?.points_symbol || "").trim(),
                          )}
                      </p>
                    ) : null}
                    {needPoints != null && needPoints > 0 && balance != null ? (
                      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--dama-border)]">
                        <div
                          className="h-full bg-[var(--dama-gold)]"
                          style={{ width: `${Math.min(100, (balance / needPoints) * 100)}%` }}
                        />
                      </div>
                    ) : null}
                    <Button
                      size="sm"
                      disabled={locked || claim.isPending}
                      isLoading={
                        claim.isPending &&
                        claim.variables === offer.id &&
                        Boolean((chrome?.claim_pending || "").trim())
                      }
                      pendingLabel={(chrome?.claim_pending || "").trim() || undefined}
                      onClick={() => claim.mutate(offer.id)}
                    >
                      {(chrome?.claim_action || "").trim()}
                    </Button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{(chrome?.wallet_passes_title || "").trim()}</h2>
        {(chrome?.search_passes_placeholder || "").trim() ? (
          <Field
            id="cup-offers-passes-search"
            label={(chrome?.search_passes_placeholder || "").trim()}
            className="w-full max-w-md"
            description={(chrome?.search_passes_blurb || "").trim() || undefined}
          >
            <Input
              id="cup-offers-passes-search"
              value={passQ}
              onChange={(e) => setPassQ(e.target.value)}
              placeholder={(chrome?.search_passes_placeholder || "").trim()}
              autoComplete="off"
            />
          </Field>
        ) : null}
        <OpsDataTable
          columns={
            [
              ...(viewingCup
                ? []
                : [
                    {
                      id: "cup",
                      header: (chrome?.col_cup || "").trim(),
                      cell: (pass: Pass) => {
                        const title = (pass.entity_title || "").trim();
                        const passKind = (pass.entity_kind || "").trim();
                        const passId = (pass.entity_id || "").trim();
                        if (!title) return "";
                        if (!passKind || !passId || !offersHref) return title;
                        return (
                          <Link
                            className="text-[var(--dama-gold)] underline"
                            href={`${offersHref}?kind=${encodeURIComponent(passKind)}&id=${encodeURIComponent(passId)}`}
                          >
                            {title}
                          </Link>
                        );
                      },
                    },
                    {
                      id: "sponsor",
                      header: (chrome?.col_sponsor || "").trim(),
                      cell: (pass: Pass) => pass.sponsor_name || "",
                    },
                  ]),
              {
                id: "offer",
                header: (chrome?.col_offer || "").trim(),
                cell: (pass: Pass) => pass.title || "",
              },
              {
                id: "status",
                header: (chrome?.col_status || "").trim(),
                cell: (pass: Pass) => statusLabel(chrome || {}, pass.status),
              },
              {
                id: "code",
                header: (chrome?.col_code || "").trim(),
                cell: (pass: Pass) => pass.code,
              },
              {
                id: "actions",
                header: (chrome?.show_qr || "").trim(),
                cell: (pass: Pass) => (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setQrPass(pass)}>
                      {(chrome?.show_qr || "").trim()}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await navigator.clipboard.writeText(pass.code);
                        const msg = (chrome?.copied || "").trim();
                        if (msg) toast.success(msg);
                      }}
                    >
                      {(chrome?.copy_code || "").trim()}
                    </Button>
                  </div>
                ),
              },
            ] as OpsColumn<Pass>[]
          }
          data={passes}
          getRowId={(pass) => pass.id}
          isFetching={passesQuery.isFetching && !passesQuery.isLoading}
          meta={passesQuery.data?.meta}
          onPage={setSkip}
          empty={(viewingCup ? chrome?.empty_passes : chrome?.empty_player_passes) || ""}
        />
      </section>

      <Dialog open={Boolean(qrPass)} onOpenChange={(open) => (!open ? setQrPass(null) : undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{qrPass?.title}</DialogTitle>
          </DialogHeader>
          {qrPass ? (
            <div className="space-y-3">
              <p className="font-mono text-sm">{qrPass.code}</p>
              <p className="text-xs text-[var(--dama-muted)]">
                {statusLabel(chrome || {}, qrPass.status)}
              </p>
              {qrPass.status === "active" && qrBlob ? (
                <PassQrImage key={qrBlob} src={qrBlob} />
              ) : qrPass.status === "active" ? (
                <ShimmerBlock className="mx-auto h-56 w-56 rounded-md" />
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CupOffersFallback() {
  const search = typeof window !== "undefined" ? window.location.search : "";
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const viewingCup = Boolean((params.get("kind") || "").trim() && (params.get("id") || "").trim());
  return <CupOffersPageSkeleton viewingCup={viewingCup} />;
}

export default function CupOffersPage() {
  return (
    <Suspense fallback={<CupOffersFallback />}>
      <CupOffersInner />
    </Suspense>
  );
}
