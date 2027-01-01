"use client";

import { CupCampaignOpsPage } from "@/components/campaign/CupCampaignOpsPage";
import { CupCampaignOpsRouteFallback } from "@/components/ui/shimmer-skeletons";
import { Suspense } from "react";

export default function EventsCampaignOffersPage() {
  return (
    <Suspense fallback={<CupCampaignOpsRouteFallback page="offers" />}>
      <CupCampaignOpsPage page="offers" />
    </Suspense>
  );
}
