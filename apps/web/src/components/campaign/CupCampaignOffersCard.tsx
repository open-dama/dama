"use client";

import { Button } from "@/components/ui/button";
import { CupCampaignOffersCardSkeleton } from "@/components/ui/shimmer-skeletons";
import { useClientNavFullQuery } from "@/hooks/query/useClientNavFullQuery";
import { authHeaders, restClient } from "@/lib/api";
import { parseListPageSize } from "@/lib/parse-list-page-size";
import { pickOpsPlayerNavLinks } from "@/lib/player-nav";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

type Chrome = Record<string, string | undefined>;

type Pass = {
  id: string;
  title?: string;
  status?: string;
  code?: string;
  sponsor_name?: string;
};

const REQUIRED = [
  "card_title",
  "card_blurb",
  "player_offers_title",
  "view_offers",
  "empty_player_passes",
  "meta_separator",
  "list_page_size",
] as const;

function chromeReady(chrome: Chrome | undefined): boolean {
  if (!chrome) return false;
  return REQUIRED.every((key) => (chrome[key] || "").trim() !== "");
}

export function CupCampaignOffersCard({ token }: { token?: string | null }) {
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
    enabled: Boolean(token),
    staleTime: 0,
    refetchOnMount: "always",
    queryFn: async () => {
      const { data } = await restClient.get<Chrome>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const pageSize = parseListPageSize((chromeQuery.data?.list_page_size || "").trim());
  const query = useQuery({
    queryKey: ["cup-campaign-passes", token ?? "", 0, pageSize, "active"],
    enabled: Boolean(token) && pageSize > 0,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 8000,
    queryFn: async () => {
      const { data } = await restClient.get<{ enabled?: boolean; chrome: Chrome; passes: Pass[] }>(
        "/me/cup-campaign-passes",
        {
          headers: authHeaders(token),
          params: { skip: 0, limit: pageSize, status: "active" },
        },
      );
      return data;
    },
  });

  const chrome = query.data?.chrome || chromeQuery.data;
  if (!token) return null;
  if (
    (chromeQuery.isLoading && !chromeQuery.data) ||
    (navQuery.isLoading && !navQuery.data) ||
    (pageSize > 0 && query.isLoading && !query.data) ||
    (pageSize < 1 && !chromeQuery.isFetched)
  ) {
    return <CupCampaignOffersCardSkeleton />;
  }
  if (pageSize < 1 || query.data?.enabled !== true || !chromeReady(chrome)) return null;
  const active = (query.data?.passes || []).filter((p) => p.status === "active");
  const destTitle = (chrome?.player_offers_title || "").trim();
  const destCta = (chrome?.view_offers || "").trim();

  return (
    <section className="space-y-3 rounded-xl border border-[var(--dama-border)] bg-[var(--dama-card)] p-4 shadow-[var(--dama-card-shadow)]">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{destTitle}</h2>
        <p className="mt-1 text-sm text-[var(--dama-muted)]">{(chrome?.card_blurb || "").trim()}</p>
      </div>
      {active.length === 0 ? (
        <p className="text-sm text-[var(--dama-muted)]">
          {(chrome?.empty_player_passes || "").trim()}
        </p>
      ) : (
        <ul className="space-y-2">
          {active.slice(0, 3).map((pass) => (
            <li
              key={pass.id}
              className="rounded-md border border-[var(--dama-border)] px-3 py-2 text-sm"
            >
              <p className="font-medium">{pass.title}</p>
              <p className="text-xs text-[var(--dama-muted)]">
                {(chrome?.meta_separator || "").trim()
                  ? [pass.sponsor_name, pass.code]
                      .filter(Boolean)
                      .join((chrome?.meta_separator || "").trim())
                  : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
      {destCta && offersHref ? (
        <Button asChild size="sm">
          <Link href={offersHref}>{destCta}</Link>
        </Button>
      ) : null}
    </section>
  );
}
