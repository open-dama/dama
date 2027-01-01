"use client";

import { CupCampaignOpsPage } from "@/components/campaign/CupCampaignOpsPage";
import { CupCampaignOpsRouteFallback } from "@/components/ui/shimmer-skeletons";
import { Suspense } from "react";

export default function EventsCampaignPassesPage() {
  return (
    <Suspense fallback={<CupCampaignOpsRouteFallback page="passes" />}>
      <CupCampaignOpsPage page="passes" />
    </Suspense>
  );
}
