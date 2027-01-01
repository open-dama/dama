"use client";

import { CupCampaignOpsPage } from "@/components/campaign/CupCampaignOpsPage";
import { CupCampaignOpsRouteFallback } from "@/components/ui/shimmer-skeletons";
import { Suspense } from "react";

export default function CupCampaignOverviewPage() {
  return (
    <Suspense fallback={<CupCampaignOpsRouteFallback page="overview" />}>
      <CupCampaignOpsPage page="overview" />
    </Suspense>
  );
}
