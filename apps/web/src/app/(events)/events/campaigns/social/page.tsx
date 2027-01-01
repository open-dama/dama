"use client";

import { CupCampaignOpsPage } from "@/components/campaign/CupCampaignOpsPage";
import { CupCampaignOpsRouteFallback } from "@/components/ui/shimmer-skeletons";
import { Suspense } from "react";

export default function EventsCampaignSocialPage() {
  return (
    <Suspense fallback={<CupCampaignOpsRouteFallback page="social" />}>
      <CupCampaignOpsPage page="social" />
    </Suspense>
  );
}
