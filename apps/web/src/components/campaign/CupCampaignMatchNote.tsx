"use client";

import { Button } from "@/components/ui/button";
import { useClientNavFullQuery } from "@/hooks/query/useClientNavFullQuery";
import { authHeaders, restClient } from "@/lib/api";
import { pickOpsPlayerNavLinks } from "@/lib/player-nav";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

type Chrome = Record<string, string | undefined>;

type Offer = {
  id: string;
  title: string;
  milestone_wins?: number | null;
  points_cost?: number | null;
};

type Summary = {
  enabled?: boolean;
  entity_kind?: string;
  entity_id?: string;
  campaign?: {
    sponsor_name?: string;
    sponsor_message?: string;
    post_game_note?: string;
    points_enabled?: boolean;
    points_symbol?: string;
    points_per_win?: number;
  };
  wins?: number;
  balance?: number;
  offers?: Offer[];
  chrome?: Chrome;
};

const REQUIRED = [
  "lobby_title",
  "view_offers",
  "view_passes",
  "progress_fmt",
  "progress_ready",
] as const;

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

export function CupCampaignMatchNote({
  token,
  gameId,
}: {
  token?: string | null;
  gameId?: string | null;
}) {
  const navQuery = useClientNavFullQuery(Boolean(token));
  const offersHref = navQuery.data
    ? (
        pickOpsPlayerNavLinks(navQuery.data).find(
          (link) => (link.route_key || "").trim() === "cup_offers",
        )?.href || ""
      ).trim()
    : "";
  const query = useQuery({
    queryKey: ["cup-campaign-game", token ?? "", gameId ?? ""],
    enabled: Boolean(token) && Boolean((gameId || "").trim()),
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 8000,
    queryFn: async () => {
      const { data } = await restClient.get<Summary>(
        `/me/cup-campaign-game/${encodeURIComponent((gameId || "").trim())}`,
        { headers: authHeaders(token) },
      );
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
  const kind = (data.entity_kind || "").trim();
  const id = (data.entity_id || "").trim();
  const href =
    offersHref && kind && id
      ? `${offersHref}?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`
      : offersHref;

  return (
    <section className="space-y-2 rounded-lg border border-[var(--dama-border)] bg-[var(--dama-card)] p-3">
      <p className="text-sm font-semibold">{(chrome?.lobby_title || "").trim()}</p>
      {(data.campaign?.sponsor_name || "").trim() ? (
        <p className="text-sm text-[var(--dama-text)]">{data.campaign?.sponsor_name}</p>
      ) : null}
      {(data.campaign?.post_game_note || "").trim() ? (
        <p className="text-xs text-[var(--dama-muted)]">{data.campaign?.post_game_note}</p>
      ) : null}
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
    </section>
  );
}
