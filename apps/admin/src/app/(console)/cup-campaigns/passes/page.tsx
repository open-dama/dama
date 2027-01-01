"use client";

import { CupCampaignOpsPage } from "@/components/campaign/CupCampaignOpsPage";
import { CupCampaignOpsRouteFallback } from "@/components/ui/shimmer-skeletons";
import { Suspense } from "react";

export default function CupCampaignPassesPage() {
  return (
    <Suspense fallback={<CupCampaignOpsRouteFallback page="passes" />}>
      <CupCampaignOpsPage page="passes" />
    </Suspense>
  );
}
