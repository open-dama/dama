"use client";

import { CupCampaignWorkspaceSkeleton } from "@/components/ui/shimmer-skeletons";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";

function CampaignInner() {
  const params = useSearchParams();
  const router = useRouter();
  const id = (params.get("id") || "").trim();
  const kindRaw = (params.get("kind") || "").trim();
  const tab = (params.get("cup_campaign_tab") || "").trim();
  useEffect(() => {
    const page =
      tab === "offers" || tab === "passes" || tab === "report"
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
  return <CupCampaignWorkspaceSkeleton />;
}

export default function EventsCampaignPage() {
  return (
    <Suspense fallback={<CupCampaignWorkspaceSkeleton />}>
      <CampaignInner />
    </Suspense>
  );
}
