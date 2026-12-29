"use client";

import { Button } from "@/components/ui/button";
import { authHeaders, restClient } from "@/lib/api";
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
  "view_offers",
  "view_passes",
  "empty_passes",
  "meta_separator",
] as const;

function chromeReady(chrome: Chrome | undefined): boolean {
  if (!chrome) return false;
  return REQUIRED.every((key) => (chrome[key] || "").trim() !== "");
}

export function CupCampaignOffersCard({ token }: { token?: string | null }) {
  const query = useQuery({
    queryKey: ["cup-campaign-passes", token ?? ""],
    enabled: Boolean(token),
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 8000,
    queryFn: async () => {
      const { data } = await restClient.get<{ enabled?: boolean; chrome: Chrome; passes: Pass[] }>(
        "/me/cup-campaign-passes",
        { headers: authHeaders(token) },
      );
      return data;
    },
  });

  const chrome = query.data?.chrome;
  const passes = query.data?.passes || [];
  if (!token || query.isLoading || query.data?.enabled !== true || !chromeReady(chrome))
    return null;
  const active = passes.filter((p) => p.status === "active");

  return (
    <section className="space-y-3 rounded-xl border border-[var(--dama-border)] bg-[var(--dama-card)] p-4 shadow-[var(--dama-card-shadow)]">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">
          {(chrome?.card_title || "").trim()}
        </h2>
        <p className="mt-1 text-sm text-[var(--dama-muted)]">{(chrome?.card_blurb || "").trim()}</p>
      </div>
      {active.length === 0 ? (
        <p className="text-sm text-[var(--dama-muted)]">{(chrome?.empty_passes || "").trim()}</p>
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
      <Button asChild size="sm">
        <Link href="/cup-offers">{(chrome?.view_passes || "").trim()}</Link>
      </Button>
    </section>
  );
}
