"use client";

import { CupCampaignWorkspace } from "@/components/campaign/CupCampaignWorkspace";
import { CupCampaignWorkspaceSkeleton } from "@/components/ui/shimmer-skeletons";
import { useClientNavFullQuery } from "@/hooks/query/useClientNavFullQuery";
import { restClient } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function CampaignInner() {
  const token = useAuthStore((s) => s.token);
  const params = useSearchParams();
  const id = (params.get("id") || "").trim();
  const kindRaw = (params.get("kind") || "").trim();
  const kind = kindRaw === "tournament" || kindRaw === "event" ? kindRaw : null;
  const chromeQuery = useQuery({
    queryKey: ["cup-campaign-chrome"],
    queryFn: async () => {
      const { data } = await restClient.get<Record<string, string>>("/public/cup-campaign-chrome");
      return data;
    },
  });
  const navQuery = useClientNavFullQuery(Boolean(token));
  const chrome = chromeQuery.data;
  const campaignsHref = (
    (navQuery.data?.events ?? []).find(
      (link) => (link.route_key || "").trim() === "events_campaigns",
    )?.href || ""
  ).trim();
  const redeemHref = (
    (navQuery.data?.events ?? []).find((link) => (link.route_key || "").trim() === "events_redeem")
      ?.href || ""
  ).trim();
  const backLabel = (chrome?.campaigns_nav || chrome?.host_campaigns_title || "").trim();
  if (!token || !id || !kind) {
    const msg = (chrome?.unavailable || "").trim();
    return msg ? (
      <p className="text-sm text-[var(--dama-muted)]">{msg}</p>
    ) : (
      <CupCampaignWorkspaceSkeleton />
    );
  }
  return (
    <div className="space-y-4">
      {backLabel && campaignsHref ? (
        <Link className="text-sm text-[var(--dama-gold)] underline" href={campaignsHref}>
          {backLabel}
        </Link>
      ) : null}
      <CupCampaignWorkspace token={token} entityKind={kind} entityId={id} redeemHref={redeemHref} />
    </div>
  );
}

export default function EventsCampaignPage() {
  return (
    <Suspense fallback={<CupCampaignWorkspaceSkeleton />}>
      <CampaignInner />
    </Suspense>
  );
}
