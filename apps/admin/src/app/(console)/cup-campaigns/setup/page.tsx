"use client";

import { CupCampaignOpsPage } from "@/components/campaign/CupCampaignOpsPage";
import { CupCampaignOpsRouteFallback } from "@/components/ui/shimmer-skeletons";
import { Suspense } from "react";

export default function CupCampaignSetupPage() {
  return (
    <Suspense fallback={<CupCampaignOpsRouteFallback page="setup" />}>
      <CupCampaignOpsPage page="setup" />
    </Suspense>
  );
}
