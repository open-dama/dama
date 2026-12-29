"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { authHeaders, restClient } from "@/lib/api";
import { apiRestUrl } from "@/lib/env";
import { useAuthStore } from "@/store/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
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
};

type CupSummary = {
  enabled?: boolean;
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
  "claim_action",
  "show_qr",
  "copy_code",
  "copied",
  "empty_offers",
  "empty_passes",
  "wallet_passes_title",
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

function CupOffersInner() {
  const token = useAuthStore((s) => s.token);
  const params = useSearchParams();
  const kind = (params.get("kind") || "").trim();
  const id = (params.get("id") || "").trim();
  const qc = useQueryClient();
  const [qrPass, setQrPass] = useState<Pass | null>(null);
  const [qrBlob, setQrBlob] = useState("");

  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });

  const cupQuery = useQuery({
    queryKey: ["cup-campaign-cup", token ?? "", kind, id],
    enabled: Boolean(token) && Boolean(kind) && Boolean(id),
    queryFn: async () => {
      const { data } = await restClient.get<CupSummary>(`/cup-campaigns/${kind}/${id}`, {
        headers: authHeaders(token),
      });
      return data;
    },
  });

  const passesQuery = useQuery({
    queryKey: ["cup-campaign-passes", token ?? ""],
    enabled: Boolean(token),
    queryFn: async () => {
      const { data } = await restClient.get<{ enabled?: boolean; chrome: Chrome; passes: Pass[] }>(
        "/me/cup-campaign-passes",
        { headers: authHeaders(token) },
      );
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
      await qc.invalidateQueries({ queryKey: ["cup-campaign-cup"] });
      await qc.invalidateQueries({ queryKey: ["cup-campaign-passes"] });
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

  const chrome = cupQuery.data?.chrome || passesQuery.data?.chrome || chromeQuery.data;
  const wins = typeof cupQuery.data?.wins === "number" ? cupQuery.data.wins : null;
  const balance = typeof cupQuery.data?.balance === "number" ? cupQuery.data.balance : null;
  const offers = cupQuery.data?.offers || [];
  const passes = useMemo(() => {
    if (kind && id) return cupQuery.data?.passes || [];
    return passesQuery.data?.passes || [];
  }, [kind, id, cupQuery.data?.passes, passesQuery.data?.passes]);

  if (!token) return null;
  if (
    passesQuery.data &&
    passesQuery.data.enabled !== true &&
    !(kind && id && cupQuery.data?.enabled === true)
  ) {
    return null;
  }
  if (!chromeReady(chrome)) {
    return chromeQuery.isError || cupQuery.isError ? (
      <p className="text-sm text-[var(--dama-muted)]">
        {(chromeQuery.data?.unavailable || "").trim()}
      </p>
    ) : null;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          {(chrome?.card_title || "").trim()}
        </h1>
        <p className="mt-1 text-sm text-[var(--dama-muted)]">
          {(chrome?.wallet_passes_blurb || "").trim()}
        </p>
      </div>

      {kind && id && cupQuery.data?.enabled === true ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{(chrome?.view_offers || "").trim()}</h2>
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
        {passes.length === 0 ? (
          <p className="text-sm text-[var(--dama-muted)]">{(chrome?.empty_passes || "").trim()}</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {passes.map((pass) => (
              <article
                key={pass.id}
                className="space-y-2 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] p-4"
              >
                <p className="font-medium">{pass.title}</p>
                <p className="text-xs text-[var(--dama-muted)]">
                  {(chrome?.meta_separator || "").trim()
                    ? [pass.sponsor_name, statusLabel(chrome || {}, pass.status)]
                        .filter(Boolean)
                        .join((chrome?.meta_separator || "").trim())
                    : ""}
                </p>
                {(chrome?.expires_fmt || "").trim() || (chrome?.no_expiry || "").trim() ? (
                  <p className="text-xs text-[var(--dama-muted)]">
                    {pass.expires_at
                      ? (chrome?.expires_fmt || "").replaceAll(
                          "{date}",
                          pass.expires_at.slice(0, 10),
                        )
                      : (chrome?.no_expiry || "").trim()}
                  </p>
                ) : null}
                {(pass.claim_note || "").trim() ? (
                  <p className="text-sm text-[var(--dama-muted)]">{pass.claim_note}</p>
                ) : null}
                <p className="font-mono text-sm">{pass.code}</p>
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
              </article>
            ))}
          </div>
        )}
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
                <img alt="" className="mx-auto h-56 w-56" src={qrBlob} />
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CupOffersPage() {
  return (
    <Suspense fallback={null}>
      <CupOffersInner />
    </Suspense>
  );
}
