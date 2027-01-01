"use client";

import {
  CupCampaignWorkspaceSkeleton,
  CupCampaignsListPageSkeleton,
} from "@/components/ui/shimmer-skeletons";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

function CampaignInner() {
  const params = useSearchParams();
  const router = useRouter();
  const id = (params.get("id") || "").trim();
  const kindRaw = (params.get("kind") || "").trim();
  const tab = (params.get("cup_campaign_tab") || "").trim();
  useEffect(() => {
    const page =
      tab === "social" || tab === "offers" || tab === "passes" || tab === "report"
        ? tab
        : id && kindRaw
          ? "setup"
          : "list";
    const qs =
      id && (kindRaw === "event" || kindRaw === "tournament")
        ? `?kind=${encodeURIComponent(kindRaw)}&id=${encodeURIComponent(id)}`
        : "";
    router.replace(page === "list" ? "/events/campaigns" : `/events/campaigns/${page}${qs}`);
  }, [id, kindRaw, router, tab]);
  if (id && (kindRaw === "event" || kindRaw === "tournament")) {
    return <CupCampaignWorkspaceSkeleton />;
  }
  return <CupCampaignsListPageSkeleton />;
}

function CampaignRedirectFallback() {
  const search = typeof window !== "undefined" ? window.location.search : "";
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const id = (params.get("id") || "").trim();
  const kindRaw = (params.get("kind") || "").trim();
  if (id && (kindRaw === "event" || kindRaw === "tournament")) {
    return <CupCampaignWorkspaceSkeleton />;
  }
  return <CupCampaignsListPageSkeleton />;
}

export default function EventsCampaignPage() {
  return (
    <Suspense fallback={<CampaignRedirectFallback />}>
      <CampaignInner />
    </Suspense>
  );
}
