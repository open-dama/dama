"use client";

import { CupCampaignSocialEarn } from "@/components/campaign/CupCampaignSocialEarn";
import { Button } from "@/components/ui/button";
import { useClientNavFullQuery } from "@/hooks/query/useClientNavFullQuery";
import { authHeaders, restClient } from "@/lib/api";
import { rememberCupInviteRef } from "@/lib/cup-invite-ref";
import { pickOpsPlayerNavLinks } from "@/lib/player-nav";
import { useAuthStore } from "@/store/auth";
import { ShimmerBlock } from "@/components/ui/shimmer-skeletons";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Offer = {
  id: string;
  title: string;
  milestone_wins?: number | null;
  points_cost?: number | null;
};

type Summary = {
  enabled?: boolean;
  campaign?: {
    sponsor_name?: string;
    sponsor_logo_url?: string;
    sponsor_message?: string;
    post_game_note?: string;
    points_enabled?: boolean;
    points_name?: string;
    points_symbol?: string;
    points_per_win?: number;
  };
  wins?: number;
  balance?: number;
  offers?: Offer[];
  social?: {
    id: string;
    platform_key: string;
    name: string;
    url: string;
    points: number;
    claimed?: boolean;
  }[];
  chrome?: Chrome;
};

const REQUIRED = [
  "lobby_title",
  "view_offers",
  "view_passes",
  "progress_fmt",
  "progress_ready",
] as const;

function CampaignSponsorLogo({ src }: { src: string }) {
  const [ready, setReady] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const img = imgRef.current;
    setReady(Boolean(img?.complete && img.naturalWidth > 0));
  }, []);
  return (
    <span className="relative block h-10 w-10 shrink-0">
      {!ready ? <ShimmerBlock className="absolute inset-0 rounded-md" /> : null}
      <img
        ref={imgRef}
        src={src}
        alt=""
        className={`h-10 w-10 rounded-md object-cover ${ready ? "" : "opacity-0"}`}
        onLoad={() => setReady(true)}
        onError={() => setReady(true)}
      />
    </span>
  );
}

function chromeReady(chrome: Chrome | undefined): boolean {
  if (!chrome) return false;
  return REQUIRED.every((key) => (chrome[key] || "").trim() !== "");
}

function fmt(template: string | undefined, pairs: Record<string, string>): string {
  let out = (template || "").trim();
  for (const [k, v] of Object.entries(pairs)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out.trim();
}

export function CupCampaignLobbyStrip({
  token,
  entityKind,
  entityId,
  shareUrl,
}: {
  token?: string | null;
  entityKind: "tournament" | "event";
  entityId?: string | null;
  shareUrl?: string | null;
}) {
  const meId = useAuthStore((s) => s.user?.id);
  const navQuery = useClientNavFullQuery(Boolean(token));
  const offersHref = navQuery.data
    ? (
        pickOpsPlayerNavLinks(navQuery.data).find(
          (link) => (link.route_key || "").trim() === "cup_offers",
        )?.href || ""
      ).trim()
    : "";
  useEffect(() => {
    rememberCupInviteRef(new URLSearchParams(window.location.search).get("ref"));
  }, []);
  const query = useQuery({
    queryKey: ["cup-campaign-lobby", token ?? "", entityKind, entityId ?? ""],
    enabled: Boolean(token) && Boolean((entityId || "").trim()),
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 8000,
    queryFn: async () => {
      const { data } = await restClient.get<Summary>(`/cup-campaigns/${entityKind}/${entityId}`, {
        headers: authHeaders(token),
      });
      return data;
    },
  });

  const data = query.data;
  const chrome = data?.chrome;
  if (
    !token ||
    (query.isLoading && !data) ||
    !data ||
    data.enabled !== true ||
    !chromeReady(chrome)
  ) {
    return null;
  }

  if (typeof data.wins !== "number") return null;
  const wins = data.wins;
  const balance = typeof data.balance === "number" ? data.balance : null;
  const next = (data.offers || []).find(
    (offer) => typeof offer.milestone_wins === "number" && offer.milestone_wins > wins,
  );
  const almost =
    data.campaign?.points_enabled !== true || balance == null
      ? undefined
      : (data.offers || []).find(
          (offer) => typeof offer.points_cost === "number" && offer.points_cost > balance,
        );
  const ready = (data.offers || []).some(
    (offer) =>
      typeof offer.milestone_wins === "number" &&
      offer.milestone_wins > 0 &&
      wins >= offer.milestone_wins,
  );
  const progress =
    next && typeof next.milestone_wins === "number" && next.milestone_wins > 0
      ? fmt(chrome?.progress_fmt, {
          done: String(wins),
          need: String(next.milestone_wins),
          offer: next.title,
        })
      : ready
        ? (chrome?.progress_ready || "").trim()
        : "";
  const href = offersHref
    ? `${offersHref}?kind=${encodeURIComponent(entityKind)}&id=${encodeURIComponent(entityId || "")}`
    : "";
  const baseShare = (shareUrl || "").trim();
  const inviteHref =
    meId && baseShare
      ? `${baseShare}${baseShare.includes("?") ? "&" : "?"}ref=${encodeURIComponent(meId)}`
      : "";

  return (
    <section className="space-y-2 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] p-3">
      <div className="flex items-start gap-3">
        {(data.campaign?.sponsor_logo_url || "").trim() ? (
          <CampaignSponsorLogo
            key={(data.campaign?.sponsor_logo_url || "").trim()}
            src={(data.campaign?.sponsor_logo_url || "").trim()}
          />
        ) : null}
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold">{(chrome?.lobby_title || "").trim()}</p>
          {(data.campaign?.sponsor_name || "").trim() ? (
            <p className="text-sm text-[var(--dama-text)]">{data.campaign?.sponsor_name}</p>
          ) : null}
          {(data.campaign?.sponsor_message || "").trim() ? (
            <p className="text-xs text-[var(--dama-muted)]">{data.campaign?.sponsor_message}</p>
          ) : null}
          {(data.campaign?.post_game_note || "").trim() ? (
            <p className="text-xs text-[var(--dama-muted)]">{data.campaign?.post_game_note}</p>
          ) : null}
        </div>
      </div>
      {progress ? <p className="text-sm text-[var(--dama-gold)]">{progress}</p> : null}
      {almost?.points_cost && balance != null && (chrome?.almost_there_fmt || "").trim() ? (
        <p className="text-sm text-[var(--dama-gold)]">
          {fmt(chrome?.almost_there_fmt, {
            left: String(almost.points_cost - balance),
            symbol: (data.campaign?.points_symbol || "").trim(),
            offer: almost.title,
          })}
        </p>
      ) : null}
      {data.campaign?.points_enabled &&
      typeof data.campaign.points_per_win === "number" &&
      (chrome?.points_per_win_fmt || "").trim() ? (
        <p className="text-sm text-[var(--dama-muted)]">
          {fmt(chrome?.points_per_win_fmt, {
            points: String(data.campaign.points_per_win),
            symbol: (data.campaign.points_symbol || "").trim(),
          })}
        </p>
      ) : null}
      {ready && (chrome?.post_game_unlocked || "").trim() ? (
        <p className="text-sm text-[var(--dama-gold)]">
          {(chrome?.post_game_unlocked || "").trim()}
        </p>
      ) : null}
      {data.campaign?.points_enabled && balance != null ? (
        <p className="text-sm">
          {fmt(chrome?.points_fmt, {
            balance: String(balance),
            symbol: (data.campaign.points_symbol || "").trim(),
          })}
        </p>
      ) : null}
      {offersHref ? (
        <div className="flex flex-wrap gap-2">
          {href ? (
            <Button asChild size="sm">
              <Link href={href}>{(chrome?.view_offers || "").trim()}</Link>
            </Button>
          ) : null}
          <Button asChild size="sm" variant="outline">
            <Link href={offersHref}>{(chrome?.view_passes || "").trim()}</Link>
          </Button>
        </div>
      ) : null}
      <CupCampaignSocialEarn
        token={token}
        entityKind={entityKind}
        entityId={entityId || ""}
        chrome={chrome}
        links={data.social}
      />
      {inviteHref && (chrome?.invite_title || "").trim() ? (
        <div className="space-y-1">
          <p className="text-xs text-[var(--dama-muted)]">{chrome?.invite_blurb}</p>
          {(chrome?.invite_copy || "").trim() ? (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(inviteHref);
                const msg = (chrome?.copied || "").trim();
                if (msg) toast.success(msg);
              }}
            >
              {(chrome?.invite_copy || "").trim()}
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
